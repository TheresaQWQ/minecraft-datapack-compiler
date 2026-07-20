import type { IrMethodCall, IrSourceLocation } from "@mc-compiler/ir";
import type { CallReturn } from "./function-call.js";
import type { CodegenContext } from "../context.js";
import { emitUserCall } from "./function-call.js";
import { toLoc } from "../loc.js";
import { methodUserName } from "./class-decl.js";

export function lowerMethodCall(
  ctx: CodegenContext,
  call: IrMethodCall,
  out: string[],
): CallReturn | undefined {
  const isThis = call.instance === "this";
  const className = isThis
    ? ctx.currentClassName
    : ctx.getInstance(call.instance)?.className;
  if (className === undefined) {
    ctx.warn(`Method call receiver is not a known instance: ${call.instance}`, toLoc(call));
    return undefined;
  }
  const cls = ctx.getClass(className);
  const methodInfo = cls?.methods.get(call.method);
  if (cls === undefined || methodInfo === undefined) {
    ctx.warn(`class ${className} has no method ${call.method}`, toLoc(call));
    return undefined;
  }

  const instVar = isThis ? undefined : call.instance;

  if (instVar !== undefined) {
    for (const field of cls.fields) {
      copyFieldToThisSlot(ctx, className, instVar, field.name, field.kind, out);
    }
  }

  const userName = methodUserName(className, call.method);
  const ret = emitUserCall(ctx, userName, call.args, out, call, toLoc(call));

  if (instVar !== undefined) {
    for (const field of cls.fields) {
      copyThisSlotToField(ctx, className, instVar, field.name, field.kind, out);
    }
  }

  return ret;
}

function copyFieldToThisSlot(
  ctx: CodegenContext,
  className: string,
  instVar: string,
  field: string,
  kind: "number" | "string" | "unknown",
  out: string[],
): void {
  const slot = ctx.thisSlot(className, field);
  const src = ctx.instanceFieldVar(instVar, field);
  ctx.declareVar(slot, kind === "unknown" ? "number" : kind);
  if (kind === "string") {
    const cmd = ctx.profile.copyStorage(ctx.names.storage, slot, src);
    if (cmd !== undefined) out.push(cmd);
  } else {
    out.push(
      ctx.profile.operationNumberVar(
        slot,
        ctx.names.objective,
        "=",
        src,
        ctx.names.objective,
      ),
    );
  }
}

function copyThisSlotToField(
  ctx: CodegenContext,
  className: string,
  instVar: string,
  field: string,
  kind: "number" | "string" | "unknown",
  out: string[],
): void {
  const slot = ctx.thisSlot(className, field);
  const dst = ctx.instanceFieldVar(instVar, field);
  if (kind === "string") {
    const cmd = ctx.profile.copyStorage(ctx.names.storage, dst, slot);
    if (cmd !== undefined) out.push(cmd);
  } else {
    out.push(
      ctx.profile.operationNumberVar(
        dst,
        ctx.names.objective,
        "=",
        slot,
        ctx.names.objective,
      ),
    );
  }
}
