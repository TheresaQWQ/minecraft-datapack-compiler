import type { IrExpression, IrStatement } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { tryFold } from "../expression.js";
import { toLoc } from "../loc.js";
import { translateCondition, type LowerStatementsFn } from "./condition.js";

const MAX_UNROLL = 256;

export function lowerBreak(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Break" }>,
  out: string[],
): void {
  const loop = ctx.currentLoop();
  if (loop === undefined) {
    ctx.warn("break is not inside a loop; ignored", toLoc(stmt));
    return;
  }
  out.push(ctx.profile.setNumberVar(loop.flag, ctx.names.objective, 1));
  ctx.needsObjective = true;
}

export function lowerContinue(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Continue" }>,
  out: string[],
): void {
  const loop = ctx.currentLoop();
  if (loop === undefined) {
    ctx.warn("continue is not inside a loop; ignored", toLoc(stmt));
    return;
  }
  out.push(ctx.profile.setNumberVar(loop.flag, ctx.names.objective, 2));
  ctx.needsObjective = true;
}

export function lowerWhile(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "While" }>,
  out: string[],
  lowerStatements: LowerStatementsFn,
): void {
  const folded = tryFold(stmt.test, ctx);
  if (folded !== undefined && !folded) return;

  const id = ctx.freshId("while");
  const flag = `#${id}_ctl`;
  const fnId = `${ctx.names.namespace}:${id}`;
  const hasBC = containsBreakContinue(stmt.body);

  const cond = translateCondition(ctx, stmt.test);
  if (cond === undefined && !(folded === true)) {
    ctx.warn("while condition only supports numeric comparison or string equality yet; loop skipped", toLoc(stmt));
    return;
  }

  const bodyBuf: string[] = [];
  if (hasBC) {
    bodyBuf.push(ctx.profile.setNumberVar(flag, ctx.names.objective, 0));
    ctx.needsObjective = true;
  }

  ctx.enterLoop(flag);
  lowerLoopBody(ctx, stmt.body, bodyBuf, flag, lowerStatements);
  ctx.exitLoop();

  emitRecurse(ctx, stmt.test, folded === true, hasBC, flag, fnId, bodyBuf);

  ctx.addFunctionRaw(id, bodyBuf);

  emitEnter(ctx, stmt.test, folded === true, fnId, out);
}

export function lowerFor(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "For" }>,
  out: string[],
  lowerStatements: LowerStatementsFn,
): void {
  if (tryUnrollFor(ctx, stmt, out, lowerStatements)) return;

  if (stmt.init !== undefined) {
    lowerStatements(ctx, [stmt.init], out);
  }

  const id = ctx.freshId("for");
  const flag = `#${id}_ctl`;
  const fnId = `${ctx.names.namespace}:${id}`;
  const hasBC = containsBreakContinue(stmt.body);

  const test = stmt.test;
  const cond = test !== undefined ? translateCondition(ctx, test) : undefined;
  if (test !== undefined && cond === undefined) {
    ctx.warn("for condition only supports numeric comparison or string equality yet; loop skipped", toLoc(stmt));
    return;
  }

  const bodyBuf: string[] = [];
  if (hasBC) {
    bodyBuf.push(ctx.profile.setNumberVar(flag, ctx.names.objective, 0));
    ctx.needsObjective = true;
  }

  ctx.enterLoop(flag);
  lowerLoopBody(ctx, stmt.body, bodyBuf, flag, lowerStatements);
  ctx.exitLoop();

  if (stmt.update !== undefined) {
    const updBuf: string[] = [];
    lowerStatements(
      ctx,
      [{ kind: "ExpressionStatement", expression: stmt.update }],
      updBuf,
    );
    if (hasBC) {
      for (const c of updBuf) {
        bodyBuf.push(
          ctx.profile.executeRun(
            `unless score ${flag} ${ctx.names.objective} matches 1`,
            c,
          ),
        );
      }
    } else {
      bodyBuf.push(...updBuf);
    }
  }

  emitForRecurse(ctx, test, hasBC, flag, fnId, bodyBuf);

  ctx.addFunctionRaw(id, bodyBuf);

  emitForEnter(ctx, test, fnId, out);
}

function lowerLoopBody(
  ctx: CodegenContext,
  stmts: readonly IrStatement[],
  out: string[],
  flag: string,
  lowerStatements: LowerStatementsFn,
): void {
  for (let i = 0; i < stmts.length; i++) {
    const stmt = stmts[i]!;
    lowerStatements(ctx, [stmt], out);
    if (i < stmts.length - 1 && containsBreakContinue([stmt])) {
      const rest = stmts.slice(i + 1);
      const contBuf: string[] = [];
      lowerLoopBody(ctx, rest, contBuf, flag, lowerStatements);
      if (contBuf.length > 0) {
        const contId = ctx.freshId("loopcont");
        const contFnId = ctx.addFunctionRaw(contId, contBuf);
        out.push(
          ctx.profile.executeRunFunction(
            `if score ${flag} ${ctx.names.objective} matches 0`,
            contFnId,
          ),
        );
      }
      return;
    }
  }
}

function emitRecurse(
  ctx: CodegenContext,
  test: IrExpression,
  alwaysTrue: boolean,
  hasBC: boolean,
  flag: string,
  fnId: string,
  bodyBuf: string[],
): void {
  const guard = hasBC
    ? `unless score ${flag} ${ctx.names.objective} matches 1 `
    : "";
  if (alwaysTrue) {
    if (guard !== "") {
      bodyBuf.push(ctx.profile.executeRunFunction(guard.trim(), fnId));
    } else {
      bodyBuf.push(`function ${fnId}`);
    }
    return;
  }
  const cond = translateCondition(ctx, test);
  if (cond === undefined) return;
  bodyBuf.push(...cond.setup);
  bodyBuf.push(
    ctx.profile.executeRunFunction(`${guard}${cond.clause.positive}`, fnId),
  );
}

function emitEnter(
  ctx: CodegenContext,
  test: IrExpression,
  alwaysTrue: boolean,
  fnId: string,
  out: string[],
): void {
  if (alwaysTrue) {
    out.push(`function ${fnId}`);
    return;
  }
  const cond = translateCondition(ctx, test);
  if (cond === undefined) return;
  out.push(...cond.setup);
  out.push(ctx.profile.executeRunFunction(cond.clause.positive, fnId));
}

function emitForRecurse(
  ctx: CodegenContext,
  test: IrExpression | undefined,
  hasBC: boolean,
  flag: string,
  fnId: string,
  bodyBuf: string[],
): void {
  const guard = hasBC
    ? `unless score ${flag} ${ctx.names.objective} matches 1`
    : "";
  if (test === undefined) {
    if (guard !== "") {
      bodyBuf.push(ctx.profile.executeRunFunction(guard, fnId));
    } else {
      bodyBuf.push(`function ${fnId}`);
    }
    return;
  }
  const cond = translateCondition(ctx, test);
  if (cond === undefined) return;
  bodyBuf.push(...cond.setup);
  const clause =
    guard !== "" ? `${guard} ${cond.clause.positive}` : cond.clause.positive;
  bodyBuf.push(ctx.profile.executeRunFunction(clause, fnId));
}

function emitForEnter(
  ctx: CodegenContext,
  test: IrExpression | undefined,
  fnId: string,
  out: string[],
): void {
  if (test === undefined) {
    out.push(`function ${fnId}`);
    return;
  }
  const cond = translateCondition(ctx, test);
  if (cond === undefined) return;
  out.push(...cond.setup);
  out.push(ctx.profile.executeRunFunction(cond.clause.positive, fnId));
}

function tryUnrollFor(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "For" }>,
  out: string[],
  lowerStatements: LowerStatementsFn,
): boolean {
  const plan = analyzeCountedLoop(ctx, stmt);
  if (plan === undefined) return false;
  if (containsBreakContinue(stmt.body)) return false;
  if (bodyReassigns(stmt.body, plan.varName)) return false;

  const values: number[] = [];
  for (
    let v = plan.start;
    plan.cmp === "<" ? v < plan.limit : v <= plan.limit;
    v += plan.step
  ) {
    values.push(v);
    if (values.length > MAX_UNROLL) return false;
  }

  for (const v of values) {
    ctx.defineConst(plan.varName, v);
    lowerStatements(ctx, stmt.body, out);
  }
  ctx.undefineConst(plan.varName);
  return true;
}

interface CountedLoopPlan {
  varName: string;
  start: number;
  limit: number;
  cmp: "<" | "<=";
  step: number;
}

function analyzeCountedLoop(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "For" }>,
): CountedLoopPlan | undefined {
  const { init, test, update } = stmt;
  if (init === undefined || test === undefined || update === undefined)
    return undefined;

  if (init.kind !== "VariableDeclaration" || init.init === undefined)
    return undefined;
  const varName = init.name;
  const start = tryFold(init.init, ctx);
  if (typeof start !== "number") return undefined;

  if (test.kind !== "Binary") return undefined;
  if (test.operator !== "<" && test.operator !== "<=") return undefined;
  if (test.left.kind !== "Identifier" || test.left.name !== varName)
    return undefined;
  const limit = tryFold(test.right, ctx);
  if (typeof limit !== "number") return undefined;

  let step: number | undefined;
  if (update.kind === "Update" && update.operator === "++") {
    if (
      update.argument.kind === "Identifier" &&
      update.argument.name === varName
    )
      step = 1;
  } else if (update.kind === "Assign" && update.operator === "+=") {
    if (update.target.kind === "Identifier" && update.target.name === varName) {
      const k = tryFold(update.value, ctx);
      if (typeof k === "number") step = k;
    }
  }
  if (step === undefined || step <= 0) return undefined;

  return { varName, start, limit, cmp: test.operator, step };
}

function bodyReassigns(stmts: readonly IrStatement[], name: string): boolean {
  let found = false;
  const visit = (list: readonly IrStatement[]): void => {
    for (const s of list) {
      switch (s.kind) {
        case "ExpressionStatement": {
          const e = s.expression;
          if (
            e.kind === "Assign" &&
            e.target.kind === "Identifier" &&
            e.target.name === name
          ) {
            found = true;
          }
          if (
            e.kind === "Update" &&
            e.argument.kind === "Identifier" &&
            e.argument.name === name
          ) {
            found = true;
          }
          break;
        }
        case "VariableDeclaration":
          if (s.name === name) found = true;
          break;
        case "If":
          visit(s.consequent);
          if (s.alternate !== undefined) visit(s.alternate);
          break;
        case "While":
        case "For":
          visit(s.body);
          break;
        case "Block":
          visit(s.body);
          break;
        default:
          break;
      }
    }
  };
  visit(stmts);
  return found;
}

function containsBreakContinue(stmts: readonly IrStatement[]): boolean {
  for (const s of stmts) {
    switch (s.kind) {
      case "Break":
      case "Continue":
        return true;
      case "If":
        if (containsBreakContinue(s.consequent)) return true;
        if (s.alternate !== undefined && containsBreakContinue(s.alternate))
          return true;
        break;
      case "Block":
        if (containsBreakContinue(s.body)) return true;
        break;
      default:
        break;
    }
  }
  return false;
}
