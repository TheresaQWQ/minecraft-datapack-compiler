import type { IrExpression, IrStatement } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import type {
  CompareOperator,
  ConditionClause,
} from "../../versions/profile.js";
import { toLoc } from "../loc.js";
import { tryFold } from "../expression.js";
import { materializeScore } from "./score.js";

export type LowerStatementsFn = (
  ctx: CodegenContext,
  body: readonly IrStatement[],
  out: string[],
) => void;

export function lowerIf(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "If" }>,
  out: string[],
  lowerStatements: LowerStatementsFn,
): void {
  const folded = tryFold(stmt.test, ctx);
  if (folded !== undefined) {
    if (folded) {
      lowerStatements(ctx, stmt.consequent, out);
    } else if (stmt.alternate !== undefined) {
      lowerStatements(ctx, stmt.alternate, out);
    }
    return;
  }

  const cond = translateCondition(ctx, stmt.test);
  if (cond === undefined) {
    ctx.warn("if condition only supports numeric comparison or string equality yet; branch skipped", toLoc(stmt));
    return;
  }

  out.push(...cond.setup);
  emitBranch(
    ctx,
    cond.clause.positive,
    stmt.consequent,
    out,
    "if",
    lowerStatements,
  );
  if (stmt.alternate !== undefined) {
    emitBranch(
      ctx,
      cond.clause.negative,
      stmt.alternate,
      out,
      "else",
      lowerStatements,
    );
  }
}

export interface TranslatedCondition {
  clause: ConditionClause;
  setup: string[];
}

export function translateCondition(
  ctx: CodegenContext,
  test: IrExpression,
): TranslatedCondition | undefined {
  return numericCondition(ctx, test) ?? stringCondition(ctx, test);
}

function stringCondition(
  ctx: CodegenContext,
  test: IrExpression,
): TranslatedCondition | undefined {
  if (test.kind !== "Binary") return undefined;
  const { operator, left, right } = test;
  if (!isEqualityOp(operator)) return undefined;

  const name = stringTarget(ctx, left);
  const rhs = tryFold(right, ctx);
  if (name === undefined) return undefined;
  if (typeof rhs !== "string" && typeof rhs !== "boolean" && rhs !== null) {
    return undefined;
  }
  const clause = ctx.profile.dataValueCondition(ctx.names.storage, name, rhs);
  const negated = operator === "!==" || operator === "!=";
  const flipped = negated
    ? { positive: clause.negative, negative: clause.positive }
    : clause;
  return { clause: flipped, setup: [] };
}

function stringTarget(
  ctx: CodegenContext,
  expr: IrExpression,
): string | undefined {
  if (expr.kind === "Identifier" && ctx.varKind(expr.name) === "string") {
    return expr.name;
  }
  return undefined;
}

function isCompareOp(op: string): op is CompareOperator {
  return (
    op === "===" ||
    op === "==" ||
    op === "!==" ||
    op === "!=" ||
    op === ">" ||
    op === ">=" ||
    op === "<" ||
    op === "<="
  );
}

function isEqualityOp(op: string): boolean {
  return op === "===" || op === "==" || op === "!==" || op === "!=";
}

function numericCondition(
  ctx: CodegenContext,
  test: IrExpression,
): TranslatedCondition | undefined {
  if (test.kind !== "Binary") return undefined;
  const { operator, left, right } = test;
  if (!isCompareOp(operator)) return undefined;

  const setup: string[] = [];
  const leftScore = materializeScore(ctx, left, setup);
  if (leftScore === undefined) return undefined;

  const rightConst = tryFold(right, ctx);
  if (typeof rightConst === "number") {
    const clause = ctx.profile.scoreCondition(
      leftScore,
      ctx.names.objective,
      operator,
      rightConst,
    );
    return clause !== undefined ? { clause, setup } : undefined;
  }

  const rightScore = materializeScore(ctx, right, setup);
  if (rightScore === undefined) return undefined;
  const clause = ctx.profile.scoreCompare(
    leftScore,
    ctx.names.objective,
    operator,
    rightScore,
    ctx.names.objective,
  );
  return clause !== undefined ? { clause, setup } : undefined;
}

function emitBranch(
  ctx: CodegenContext,
  clause: string,
  body: readonly IrStatement[],
  out: string[],
  label: string,
  lowerStatements: LowerStatementsFn,
): void {
  const buf: string[] = [];
  lowerStatements(ctx, body, buf);
  if (buf.length === 0) return;

  if (buf.length === 1) {
    out.push(ctx.profile.executeRun(clause, buf[0]!));
    return;
  }
  const fnName = ctx.freshId(label);
  const fnId = ctx.addFunction(fnName, buf);
  out.push(ctx.profile.executeRunFunction(clause, fnId));
}
