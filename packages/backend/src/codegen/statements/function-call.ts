import type {
  IrExpression,
  IrSourceLocation,
  IrStatement,
} from "@mc-compiler/ir";
import type { CodegenContext, VarKind } from "../context.js";
import { toLoc } from "../loc.js";
import { tryFold, reportNoStringStorage } from "../expression.js";
import { materializeScore, freshTemp } from "./score.js";
import { resolveStaticValue } from "./static-value.js";

export interface CallReturn {
  kind: VarKind;
  slot: string;
}

export function lowerFunctionCall(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "FunctionCall" }>,
  out: string[],
): void {
  emitUserCall(ctx, stmt.callee, stmt.args, out, stmt, toLoc(stmt));
}

export function emitUserCall(
  ctx: CodegenContext,
  callee: string,
  args: readonly IrExpression[],
  out: string[],
  callNode?: object,
  callLoc?: IrSourceLocation,
): CallReturn | undefined {
  const fn = ctx.getUserFunction(callee);
  if (fn === undefined) {
    ctx.warn(`Call to undefined function: ${callee}`, callLoc);
    return undefined;
  }

  const { params, functionId, returnKind, recursive } = fn;
  if (args.length !== params.length) {
    ctx.warn(
      `Function ${callee} expects ${params.length} argument(s) but received ${args.length}`,
      callLoc,
    );
  }

  const scope = ctx.currentScope();
  const needFrame =
    recursive === true && scope !== undefined && scope.recursive;

  const saveVars = needFrame ? computeSaveSet(ctx, scope!, callNode) : [];

  const bound = bindArguments(ctx, params, args, out);

  if (saveVars.length > 0) {
    emitPushFrame(ctx, saveVars, out, callLoc);
  }

  for (const b of bound) {
    if (b === undefined) continue;
    applyBinding(ctx, b, out);
  }

  out.push(`function ${functionId}`);

  let result: CallReturn | undefined;
  if (returnKind === "number") {
    const tmp = freshTemp(ctx);
    out.push(
      ctx.profile.operationNumberVar(
        tmp,
        ctx.names.objective,
        "=",
        ctx.returnScore,
        ctx.names.objective,
      ),
    );
    result = { kind: "number", slot: tmp };
  } else if (returnKind === "string") {
    const tmp = `__rettmp_${ctx.freshId("r")}`;
    const cmd = ctx.profile.copyStorage(
      ctx.names.storage,
      tmp,
      ctx.returnStorage,
    );
    if (cmd !== undefined) out.push(cmd);
    result = { kind: "string", slot: tmp };
  }

  if (saveVars.length > 0) {
    emitPopFrame(ctx, saveVars, out);
  }

  return result;
}

interface Binding {
  param: string;
  kind: VarKind;
  source: string;
  isLiteralCmd: boolean;
}

function bindArguments(
  ctx: CodegenContext,
  params: readonly string[],
  args: readonly IrExpression[],
  out: string[],
): (Binding | undefined)[] {
  const n = Math.min(args.length, params.length);
  const result: (Binding | undefined)[] = [];
  for (let i = 0; i < n; i++) {
    result.push(bindOne(ctx, params[i]!, args[i]!, out));
  }
  return result;
}

function bindOne(
  ctx: CodegenContext,
  param: string,
  arg: IrExpression,
  out: string[],
): Binding | undefined {
  const setup: string[] = [];
  const src = materializeScore(ctx, arg, setup);
  if (src !== undefined) {
    out.push(...setup);
    return { param, kind: "number", source: src, isLiteralCmd: false };
  }

  const folded = tryFold(arg, ctx);
  if (
    typeof folded === "string" ||
    typeof folded === "boolean" ||
    folded === null
  ) {
    const cmd = ctx.profile.setStringVar(ctx.names.storage, param, folded);
    if (cmd === undefined) {
      reportNoStringStorage(ctx, param, "argument", toLoc(arg));
      return undefined;
    }
    return { param, kind: "string", source: cmd, isLiteralCmd: true };
  }

  if (arg.kind === "Identifier" && ctx.varKind(arg.name) === "string") {
    return { param, kind: "string", source: arg.name, isLiteralCmd: false };
  }

  ctx.warn(`Function argument ${param} type is not supported yet`, toLoc(arg));
  return undefined;
}

function applyBinding(ctx: CodegenContext, b: Binding, out: string[]): void {
  if (b.kind === "number") {
    ctx.declareVar(b.param, "number");
    if (b.source !== b.param) {
      out.push(
        ctx.profile.operationNumberVar(
          b.param,
          ctx.names.objective,
          "=",
          b.source,
          ctx.names.objective,
        ),
      );
    }
    return;
  }
  ctx.declareVar(b.param, "string");
  if (b.isLiteralCmd) {
    out.push(b.source);
    return;
  }
  if (b.source !== b.param) {
    const cmd = ctx.profile.copyStorage(ctx.names.storage, b.param, b.source);
    if (cmd !== undefined) out.push(cmd);
  }
}

function computeSaveSet(
  ctx: CodegenContext,
  scope: { order: string[]; locals: Map<string, VarKind> },
  callNode: object | undefined,
): { name: string; kind: VarKind }[] {
  const live =
    callNode !== undefined ? ctx.liveAcross?.get(callNode) : undefined;
  const out: { name: string; kind: VarKind }[] = [];
  for (const name of scope.order) {
    const kind = scope.locals.get(name);
    if (kind === undefined || kind === "unknown") continue;
    if (live !== undefined && !live.has(name)) continue;
    out.push({ name, kind });
  }
  return out;
}

function emitPushFrame(
  ctx: CodegenContext,
  saveVars: { name: string; kind: VarKind }[],
  out: string[],
  callLoc: IrSourceLocation | undefined,
): void {
  const storage = ctx.names.storage;
  const list = ctx.stackPath(ctx.currentScope()!.name);
  const push = ctx.profile.pushStackFrame(storage, list);
  if (push === undefined) {
    ctx.error("Recursion requires data storage, but the target version does not support it", callLoc);
    return;
  }
  out.push(push);
  for (const v of saveVars) {
    if (v.kind === "number") {
      const cmd = ctx.profile.saveScoreToStackFrame(
        storage,
        list,
        v.name,
        v.name,
        ctx.names.objective,
      );
      if (cmd !== undefined) out.push(cmd);
    } else {
      const cmd = ctx.profile.saveStorageToStackFrame(
        storage,
        list,
        v.name,
        v.name,
      );
      if (cmd !== undefined) out.push(cmd);
    }
  }
}

function emitPopFrame(
  ctx: CodegenContext,
  saveVars: { name: string; kind: VarKind }[],
  out: string[],
): void {
  const storage = ctx.names.storage;
  const list = ctx.stackPath(ctx.currentScope()!.name);
  for (const v of saveVars) {
    if (v.kind === "number") {
      const cmd = ctx.profile.restoreScoreFromStackFrame(
        v.name,
        ctx.names.objective,
        storage,
        list,
        v.name,
      );
      if (cmd !== undefined) out.push(cmd);
    } else {
      const cmd = ctx.profile.restoreStorageFromStackFrame(
        storage,
        v.name,
        list,
        v.name,
      );
      if (cmd !== undefined) out.push(cmd);
    }
  }
  const pop = ctx.profile.popStackFrame(storage, list);
  if (pop !== undefined) out.push(pop);
}
