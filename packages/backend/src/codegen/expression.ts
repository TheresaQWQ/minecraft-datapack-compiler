import type { IrExpression, IrSourceLocation } from "@mc-compiler/ir";
import type { CodegenContext } from "./context.js";
import { toLoc } from "./loc.js";

export type ConstValue = string | number | boolean | null;

export function tryFold(
  expr: IrExpression,
  ctx: CodegenContext,
): ConstValue | undefined {
  switch (expr.kind) {
    case "StringLiteral":
      return expr.value;
    case "NumericLiteral":
      return expr.value;
    case "BooleanLiteral":
      return expr.value;
    case "NullLiteral":
      return null;
    case "Identifier":
      return ctx.constValue(expr.name);
    case "Member": {
      const resolved = resolveStaticMember(expr, ctx);
      return resolved !== undefined ? tryFold(resolved, ctx) : undefined;
    }
    case "Template": {
      let out = "";
      for (let i = 0; i < expr.quasis.length; i++) {
        out += expr.quasis[i] ?? "";
        if (i < expr.expressions.length) {
          const part = tryFold(expr.expressions[i]!, ctx);
          if (part === undefined || part === null) return undefined;
          out += String(part);
        }
      }
      return out;
    }
    case "Binary": {
      const left = tryFold(expr.left, ctx);
      const right = tryFold(expr.right, ctx);
      if (left === undefined || right === undefined) return undefined;
      return foldBinary(expr.operator, left, right);
    }
    case "Unary": {
      const arg = tryFold(expr.argument, ctx);
      if (arg === undefined) return undefined;
      if (expr.operator === "-" && typeof arg === "number") return -arg;
      if (expr.operator === "+" && typeof arg === "number") return +arg;
      if (expr.operator === "!") return !arg;
      return undefined;
    }
    default:
      return undefined;
  }
}

function foldBinary(
  op: string,
  left: ConstValue,
  right: ConstValue,
): ConstValue | undefined {
  switch (op) {
    case "===":
    case "==":
      return left === right;
    case "!==":
    case "!=":
      return left !== right;
  }
  if (op === "+") {
    if (typeof left === "number" && typeof right === "number")
      return left + right;
    if (typeof left !== "object" && typeof right !== "object") {
      return String(left) + String(right);
    }
    return undefined;
  }
  if (typeof left === "number" && typeof right === "number") {
    switch (op) {
      case "-":
        return left - right;
      case "*":
        return left * right;
      case "/":
        return right !== 0 ? left / right : undefined;
      case "%":
        return right !== 0 ? left % right : undefined;
      case ">":
        return left > right;
      case ">=":
        return left >= right;
      case "<":
        return left < right;
      case "<=":
        return left <= right;
    }
  }
  return undefined;
}

export function constVarKind(value: ConstValue): "number" | "string" {
  return typeof value === "number" ? "number" : "string";
}

function resolveStaticMember(
  expr: IrExpression,
  ctx: CodegenContext,
): IrExpression | undefined {
  if (expr.kind !== "Member") return undefined;
  const target = resolveStaticExpr(expr.object, ctx);
  if (target === undefined) return undefined;

  if (target.kind === "Object") {
    const key = memberKey(expr, ctx);
    if (key === undefined) return undefined;
    return target.properties.find((p) => p.key === key)?.value;
  }
  if (target.kind === "Array") {
    const idx = memberIndex(expr, ctx);
    if (idx === undefined) return undefined;
    return target.elements[idx];
  }
  return undefined;
}

function resolveStaticExpr(
  expr: IrExpression,
  ctx: CodegenContext,
): IrExpression | undefined {
  if (expr.kind === "Object" || expr.kind === "Array") return expr;
  if (expr.kind === "Identifier") {
    const value = ctx.getStaticValue(expr.name);
    return value !== undefined ? value : undefined;
  }
  if (expr.kind === "Member") return resolveStaticMember(expr, ctx);
  return undefined;
}

function memberKey(
  expr: Extract<IrExpression, { kind: "Member" }>,
  ctx: CodegenContext,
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
  expr: Extract<IrExpression, { kind: "Member" }>,
  ctx: CodegenContext,
): number | undefined {
  const folded = tryFold(expr.property, ctx);
  if (typeof folded === "number" && Number.isInteger(folded) && folded >= 0) {
    return folded;
  }
  return undefined;
}

export function initVarCommands(
  ctx: CodegenContext,
  name: string,
  value: ConstValue,
): string[] {
  if (typeof value === "number") {
    return [ctx.profile.setNumberVar(name, ctx.names.objective, value)];
  }
  const cmd = ctx.profile.setStringVar(ctx.names.storage, name, value);
  if (cmd === undefined) {
    reportNoStringStorage(ctx, name, "variable");
    return [];
  }
  return [cmd];
}

export function reportNoStringStorage(
  ctx: CodegenContext,
  name: string,
  what: string,
  loc?: IrSourceLocation,
): void {
  const message =
    `Target version (format ${ctx.profile.format}) has no data storage and cannot hold string/complex ${what} "${name}". ` +
    `data storage is available since Minecraft 1.15 (pack_format 5). ` +
    `Use a numeric ${what} (scoreboard) instead, or raise the compile target to 1.15 or above (--format 5 or higher).`;
  ctx.report("error", message, loc);
}

export function reportDynamic(
  ctx: CodegenContext,
  expr: IrExpression,
  context: string,
): void {
  ctx.warn(`Dynamic expressions (${expr.kind}) are not supported yet in ${context}`, toLoc(expr));
}
