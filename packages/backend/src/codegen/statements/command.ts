import type { IrExpression, IrStatement } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { toLoc } from "../loc.js";
import { tryFold } from "../expression.js";
import { toTextComponent } from "../text-component.js";

export function lowerCommand(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Command" }>,
  out: string[],
): void {
  if (stmt.command === "tellraw") {
    const arg = stmt.args[0];
    if (arg === undefined) {
      ctx.error("tellraw is missing arguments", toLoc(stmt));
      return;
    }
    const component = toTextComponent(ctx, arg);
    const selector = resolveSelector(ctx, stmt.args[1]);
    if (selector === undefined) return;
    out.push(ctx.profile.tellraw(selector, component));
    return;
  }

  const arg = stmt.args[0];
  if (arg === undefined) {
    ctx.error("direct_run is missing arguments", toLoc(stmt));
    return;
  }
  const folded = tryFold(arg, ctx);
  if (typeof folded === "string") {
    out.push(folded);
    return;
  }
  ctx.error(
    `direct_run command must fold to a string literal at compile time; dynamic commands are not supported (${describeExpr(ctx, arg)})`,
    toLoc(stmt),
  );
}

function resolveSelector(
  ctx: CodegenContext,
  arg: IrExpression | undefined,
): string | undefined {
  if (arg === undefined) return "@a";
  const folded = tryFold(arg, ctx);
  if (typeof folded === "string") return folded;
  ctx.error("tellraw target selector must be a string literal", toLoc(arg));
  return undefined;
}

export function describeExpr(ctx: CodegenContext, expr: IrExpression): string {
  const folded = tryFold(expr, ctx);
  return folded !== undefined ? String(folded) : expr.kind;
}
