import type { IrClosure, IrExpression } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { lowerStatements } from "./index.js";
import { resolveStaticValue } from "./static-value.js";
import { bindStaticArg } from "./arg-binding.js";

export function inlineClosure(
  ctx: CodegenContext,
  closure: IrClosure,
  args: readonly IrExpression[],
  out: string[],
): void {
  ctx.pushStaticScope();
  closure.params.forEach((param, i) => {
    const arg = args[i];
    if (arg !== undefined) {
      bindStaticArg(ctx, param.name, arg, out);
    }
  });
  lowerStatements(ctx, closure.body, out);
  ctx.popStaticScope();
}

export function resolveClosure(
  ctx: CodegenContext,
  expr: IrExpression,
): IrClosure | undefined {
  const value = resolveStaticValue(ctx, expr);
  return value !== undefined && value.kind === "Closure" ? value : undefined;
}
