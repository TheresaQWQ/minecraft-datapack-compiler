import type { IrExpression } from "@mc-compiler/ir";
import type { CodegenContext, VarKind } from "../context.js";

export interface ResolvedField {
  varName: string;
  kind: VarKind;
  field: string;
}

export function resolveField(
  ctx: CodegenContext,
  expr: IrExpression,
): ResolvedField | undefined {
  if (expr.kind !== "Member" || expr.computed) return undefined;
  if (expr.property.kind !== "StringLiteral") return undefined;
  const field = expr.property.value;

  if (expr.object.kind === "This") {
    if (ctx.currentInstance !== undefined) {
      const info = ctx.getClass(ctx.currentInstance.className);
      const kind = fieldKind(info, field);
      if (kind === undefined) return undefined;
      return {
        varName: ctx.instanceFieldVar(ctx.currentInstance.varName, field),
        kind,
        field,
      };
    }
    if (ctx.currentClassName !== undefined) {
      const info = ctx.getClass(ctx.currentClassName);
      const kind = fieldKind(info, field);
      if (kind === undefined) return undefined;
      return {
        varName: ctx.thisSlot(ctx.currentClassName, field),
        kind,
        field,
      };
    }
    return undefined;
  }

  if (expr.object.kind === "Identifier") {
    const inst = ctx.getInstance(expr.object.name);
    if (inst === undefined) return undefined;
    const info = ctx.getClass(inst.className);
    const kind = fieldKind(info, field);
    if (kind === undefined) return undefined;
    return {
      varName: ctx.instanceFieldVar(expr.object.name, field),
      kind,
      field,
    };
  }

  return undefined;
}

function fieldKind(
  info: { fields: { name: string; kind: VarKind }[] } | undefined,
  field: string,
): VarKind | undefined {
  if (info === undefined) return undefined;
  const f = info.fields.find((x) => x.name === field);
  return f?.kind;
}
