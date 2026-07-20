import type { IrExpression } from "@mc-compiler/ir";
import type { CodegenContext, StaticValue } from "../context.js";
import { tryFold } from "../expression.js";

export function resolveStaticValue(
  ctx: CodegenContext,
  expr: IrExpression,
): StaticValue | undefined {
  switch (expr.kind) {
    case "Object":
    case "Array":
    case "Closure":
      return expr;
    case "Identifier":
      return ctx.getStaticValue(expr.name);
    case "Member":
      return resolveMemberValue(ctx, expr);
    default:
      return undefined;
  }
}

function resolveMemberValue(
  ctx: CodegenContext,
  expr: Extract<IrExpression, { kind: "Member" }>,
): StaticValue | undefined {
  const target = resolveStaticValue(ctx, expr.object);
  if (target === undefined) return undefined;

  const child = readStaticMember(ctx, target, expr);
  if (child === undefined) return undefined;
  return resolveStaticValue(ctx, child);
}

export function readStaticMember(
  ctx: CodegenContext,
  target: StaticValue,
  expr: Extract<IrExpression, { kind: "Member" }>,
): IrExpression | undefined {
  if (target.kind === "Object") {
    const key = memberKey(ctx, expr);
    if (key === undefined) return undefined;
    return target.properties.find((p) => p.key === key)?.value;
  }
  if (target.kind === "Array") {
    const index = memberIndex(ctx, expr);
    if (index === undefined) return undefined;
    return target.elements[index];
  }
  return undefined;
}

function memberKey(
  ctx: CodegenContext,
  expr: Extract<IrExpression, { kind: "Member" }>,
): string | undefined {
  if (!expr.computed && expr.property.kind === "StringLiteral") {
    return expr.property.value;
  }
  const folded = tryFold(expr.property, ctx);
  if (typeof folded === "string") return folded;
  if (typeof folded === "number") return String(folded);
  return undefined;
}

function memberIndex(
  ctx: CodegenContext,
  expr: Extract<IrExpression, { kind: "Member" }>,
): number | undefined {
  const folded = tryFold(expr.property, ctx);
  if (typeof folded === "number" && Number.isInteger(folded) && folded >= 0) {
    return folded;
  }
  return undefined;
}

export function resolveStaticMemberExpr(
  ctx: CodegenContext,
  expr: IrExpression,
): IrExpression | undefined {
  if (expr.kind !== "Member") return undefined;
  const target = resolveStaticValue(ctx, expr.object);
  if (target === undefined) return undefined;
  return readStaticMember(ctx, target, expr);
}
