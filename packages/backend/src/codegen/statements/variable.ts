import type { IrExpression, IrStatement } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { toLoc } from "../loc.js";
import { tryFold, constVarKind, initVarCommands } from "../expression.js";
import { materializeScore } from "./score.js";
import { emitUserCall } from "./function-call.js";
import { lowerInstanceDecl } from "./instance-decl.js";
import { lowerMethodCall } from "./method-call.js";
import { resolveField } from "./class-member.js";

export function lowerVariable(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "VariableDeclaration" }>,
  out: string[],
): void {
  const { name, init } = stmt;
  if (init === undefined) {
    ctx.declareVar(name, "unknown");
    ctx.warn(`Variable ${name} has no initial value; initialization skipped`, toLoc(stmt));
    return;
  }

  if (
    init.kind === "Object" ||
    init.kind === "Array" ||
    init.kind === "Closure"
  ) {
    ctx.defineStaticValue(name, init);
    return;
  }
  if (init.kind === "New") {
    lowerInstanceDecl(ctx, name, init, out);
    return;
  }
  if (init.kind === "MethodCall") {
    const ret = lowerMethodCall(ctx, init, out);
    if (ret === undefined) {
      ctx.declareVar(name, "unknown");
      ctx.warn(`Variable ${name} method call has no return value`, toLoc(stmt));
      return;
    }
    if (ret.kind === "number") {
      ctx.declareVar(name, "number");
      out.push(
        ctx.profile.operationNumberVar(
          name,
          ctx.names.objective,
          "=",
          ret.slot,
          ctx.names.objective,
        ),
      );
    } else {
      ctx.declareVar(name, "string");
      const cmd = ctx.profile.copyStorage(ctx.names.storage, name, ret.slot);
      if (cmd !== undefined) out.push(cmd);
    }
    return;
  }
  if (init.kind === "Member") {
    const resolved = resolveField(ctx, init);
    if (resolved !== undefined) {
      if (resolved.kind === "number") {
        ctx.declareVar(name, "number");
        out.push(
          ctx.profile.operationNumberVar(
            name,
            ctx.names.objective,
            "=",
            resolved.varName,
            ctx.names.objective,
          ),
        );
      } else {
        ctx.declareVar(name, "string");
        const cmd = ctx.profile.copyStorage(
          ctx.names.storage,
          name,
          resolved.varName,
        );
        if (cmd !== undefined) out.push(cmd);
      }
      return;
    }
  }
  const value = tryFold(init, ctx);
  if (value === undefined) {
    if (lowerNumericInit(ctx, name, init, out)) {
      return;
    }
    if (lowerStringCallInit(ctx, name, init, out)) {
      return;
    }
    ctx.declareVar(name, "unknown");
    ctx.warn(`Variable ${name} initial value is not a constant; runtime evaluation is not supported yet`, toLoc(stmt));
    return;
  }
  if (stmt.declKind === "const") {
    ctx.defineConst(name, value);
    return;
  }
  ctx.declareVar(name, constVarKind(value));
  if (typeof value === "number") {
    ctx.load.push(...initVarCommands(ctx, name, value));
  } else {
    (isTopLevelBuffer(ctx, out) ? ctx.load : out).push(
      ...initVarCommands(ctx, name, value),
    );
  }
}

function lowerNumericInit(
  ctx: CodegenContext,
  name: string,
  init: IrExpression,
  out: string[],
): boolean {
  const expr = unwrapIntCast(init);
  const setup: string[] = [];
  const src = materializeScore(ctx, expr, setup);
  if (src === undefined) return false;
  ctx.declareVar(name, "number");
  const obj = ctx.names.objective;
  out.push(...setup);
  out.push(ctx.profile.operationNumberVar(name, obj, "=", src, obj));
  return true;
}

function lowerStringCallInit(
  ctx: CodegenContext,
  name: string,
  init: IrExpression,
  out: string[],
): boolean {
  if (init.kind !== "FunctionCallExpr") return false;
  const ret = emitUserCall(ctx, init.callee, init.args, out, init);
  if (ret === undefined || ret.kind !== "string") return false;
  ctx.declareVar(name, "string");
  const cmd = ctx.profile.copyStorage(ctx.names.storage, name, ret.slot);
  if (cmd !== undefined) out.push(cmd);
  return true;
}

function unwrapIntCast(expr: IrExpression): IrExpression {
  if (
    expr.kind === "Call" &&
    expr.callee.kind === "Member" &&
    expr.callee.object.kind === "Identifier" &&
    expr.callee.object.name === "Math" &&
    expr.callee.property.kind === "StringLiteral" &&
    (expr.callee.property.value === "floor" ||
      expr.callee.property.value === "trunc") &&
    expr.args.length === 1
  ) {
    return expr.args[0]!;
  }
  return expr;
}

function isTopLevelBuffer(ctx: CodegenContext, out: string[]): boolean {
  return out === ctx.load || out === ctx.tick;
}
