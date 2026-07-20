import type { IrExpression } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { tryFold } from "../expression.js";
import { emitUserCall } from "./function-call.js";
import { resolveField } from "./class-member.js";
import { lowerMethodCall } from "./method-call.js";

export function numberVarName(
  ctx: CodegenContext,
  expr: IrExpression,
): string | undefined {
  if (expr.kind === "Identifier" && ctx.varKind(expr.name) === "number") {
    return expr.name;
  }
  return undefined;
}

function arithAssignOp(
  op: string,
): "+=" | "-=" | "*=" | "/=" | "%=" | undefined {
  switch (op) {
    case "+":
      return "+=";
    case "-":
      return "-=";
    case "*":
      return "*=";
    case "/":
      return "/=";
    case "%":
      return "%=";
    default:
      return undefined;
  }
}

export function materializeScore(
  ctx: CodegenContext,
  expr: IrExpression,
  setup: string[],
): string | undefined {
  const obj = ctx.names.objective;

  if (expr.kind === "Identifier" && ctx.varKind(expr.name) === "number") {
    return expr.name;
  }

  const folded = tryFold(expr, ctx);
  if (typeof folded === "number") {
    const tmp = freshTemp(ctx);
    setup.push(ctx.profile.setNumberVar(tmp, obj, folded));
    return tmp;
  }

  if (expr.kind === "FunctionCallExpr") {
    const ret = emitUserCall(ctx, expr.callee, expr.args, setup, expr);
    if (ret !== undefined && ret.kind === "number") {
      return ret.slot;
    }
    return undefined;
  }

  if (expr.kind === "MethodCall") {
    const ret = lowerMethodCall(ctx, expr, setup);
    if (ret !== undefined && ret.kind === "number") {
      return ret.slot;
    }
    return undefined;
  }

  if (expr.kind === "Member") {
    const resolved = resolveField(ctx, expr);
    if (resolved !== undefined && resolved.kind === "number") {
      return resolved.varName;
    }
    return undefined;
  }

  if (expr.kind === "Binary") {
    const assignOp = arithAssignOp(expr.operator);
    if (assignOp === undefined) return undefined;
    const l = materializeScore(ctx, expr.left, setup);
    if (l === undefined) return undefined;
    const tmp = freshTemp(ctx);
    setup.push(ctx.profile.operationNumberVar(tmp, obj, "=", l, obj));
    const r = materializeScore(ctx, expr.right, setup);
    if (r === undefined) return undefined;
    setup.push(ctx.profile.operationNumberVar(tmp, obj, assignOp, r, obj));
    return tmp;
  }

  return undefined;
}

export function freshTemp(ctx: CodegenContext): string {
  ctx.needsObjective = true;
  return `#${ctx.freshId("t")}`;
}
