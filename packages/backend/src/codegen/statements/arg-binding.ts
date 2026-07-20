import type { IrExpression } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { tryFold } from "../expression.js";
import { toLoc } from "../loc.js";
import { materializeScore } from "./score.js";
import { resolveStaticValue } from "./static-value.js";

export function bindStaticArg(
  ctx: CodegenContext,
  param: string,
  arg: IrExpression,
  out: string[],
): void {
  const staticValue = resolveStaticValue(ctx, arg);
  if (staticValue !== undefined) {
    ctx.defineStaticValue(param, staticValue);
    return;
  }

  const folded = tryFold(arg, ctx);
  if (typeof folded === "number") {
    ctx.declareVar(param, "number");
    out.push(ctx.profile.setNumberVar(param, ctx.names.objective, folded));
    return;
  }
  if (
    typeof folded === "string" ||
    typeof folded === "boolean" ||
    folded === null
  ) {
    ctx.declareVar(param, "string");
    const cmd = ctx.profile.setStringVar(ctx.names.storage, param, folded);
    if (cmd !== undefined) out.push(cmd);
    return;
  }

  const setup: string[] = [];
  const src = materializeScore(ctx, arg, setup);
  if (src !== undefined) {
    ctx.declareVar(param, "number");
    out.push(...setup);
    out.push(
      ctx.profile.operationNumberVar(
        param,
        ctx.names.objective,
        "=",
        src,
        ctx.names.objective,
      ),
    );
    return;
  }

  if (arg.kind === "Identifier" && ctx.varKind(arg.name) === "string") {
    ctx.declareVar(param, "string");
    const cmd = ctx.profile.copyStorage(ctx.names.storage, param, arg.name);
    if (cmd !== undefined) out.push(cmd);
    return;
  }

  ctx.warn(`Parameter ${param} argument type is not supported yet`, toLoc(arg));
}
