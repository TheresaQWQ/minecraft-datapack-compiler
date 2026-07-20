import type { IrStatement } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { toLoc } from "../loc.js";
import { tryFold } from "../expression.js";
import { materializeScore } from "./score.js";
import { emitUserCall } from "./function-call.js";
import { resolveField } from "./class-member.js";
import { lowerMethodCall } from "./method-call.js";

export function lowerReturn(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Return" }>,
  out: string[],
): void {
  const arg = stmt.argument;
  if (arg === undefined) return;
  const setup: string[] = [];
  const src = materializeScore(ctx, arg, setup);
  if (src !== undefined) {
    out.push(...setup);
    out.push(
      ctx.profile.operationNumberVar(
        ctx.returnScore,
        ctx.names.objective,
        "=",
        src,
        ctx.names.objective,
      ),
    );
    return;
  }

  const folded = tryFold(arg, ctx);
  if (
    typeof folded === "string" ||
    typeof folded === "boolean" ||
    folded === null
  ) {
    const cmd = ctx.profile.setStringVar(
      ctx.names.storage,
      ctx.returnStorage,
      folded,
    );
    if (cmd !== undefined) {
      out.push(cmd);
    } else {
      ctx.error("String return values require data storage, but the target version does not support it", toLoc(stmt));
    }
    return;
  }

  if (arg.kind === "Identifier" && ctx.varKind(arg.name) === "string") {
    const cmd = ctx.profile.copyStorage(
      ctx.names.storage,
      ctx.returnStorage,
      arg.name,
    );
    if (cmd !== undefined) out.push(cmd);
    return;
  }

  if (arg.kind === "FunctionCallExpr") {
    const ret = emitUserCall(ctx, arg.callee, arg.args, out, arg);
    if (ret !== undefined && ret.kind === "string") {
      const cmd = ctx.profile.copyStorage(
        ctx.names.storage,
        ctx.returnStorage,
        ret.slot,
      );
      if (cmd !== undefined) out.push(cmd);
      return;
    }
  }

  if (arg.kind === "Member") {
    const resolved = resolveField(ctx, arg);
    if (resolved !== undefined && resolved.kind === "string") {
      const cmd = ctx.profile.copyStorage(
        ctx.names.storage,
        ctx.returnStorage,
        resolved.varName,
      );
      if (cmd !== undefined) out.push(cmd);
      return;
    }
  }

  if (arg.kind === "MethodCall") {
    const ret = lowerMethodCall(ctx, arg, out);
    if (ret !== undefined && ret.kind === "string") {
      const cmd = ctx.profile.copyStorage(
        ctx.names.storage,
        ctx.returnStorage,
        ret.slot,
      );
      if (cmd !== undefined) out.push(cmd);
      return;
    }
  }

  ctx.warn(`Return expression is not supported yet: ${arg.kind}`, toLoc(stmt));
}
