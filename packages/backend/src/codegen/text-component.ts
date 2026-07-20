import type { IrExpression } from "@mc-compiler/ir";
import type { CodegenContext } from "./context.js";
import type { TextComponent } from "../versions/profile.js";
import { toLoc } from "./loc.js";
import { tryFold } from "./expression.js";
import { resolveStaticMemberExpr } from "./statements/static-value.js";

export type { TextComponent } from "../versions/profile.js";

export function toTextComponent(
  ctx: CodegenContext,
  expr: IrExpression,
): TextComponent {
  switch (expr.kind) {
    case "StringLiteral":
      return expr.value;
    case "NumericLiteral":
      return expr.value;
    case "BooleanLiteral":
      return expr.value;
    case "NullLiteral":
      return "";

    case "Identifier":
      return identifierComponent(ctx, expr.name, expr);

    case "Member": {
      const resolved = resolveStaticMemberExpr(ctx, expr);
      if (resolved !== undefined) {
        return toTextComponent(ctx, resolved);
      }
      ctx.warn(`tellraw does not support expression yet: ${expr.kind}`, toLoc(expr));
      return "";
    }

    case "Template":
      return templateComponent(ctx, expr);

    case "Object":
      return objectComponent(ctx, expr);

    case "Array":
      return expr.elements.map((el) => toTextComponent(ctx, el));

    case "Binary": {
      const folded = tryFold(expr, ctx);
      if (folded !== undefined && folded !== null) {
        return folded;
      }
      ctx.warn("Dynamic binary expressions in tellraw are treated as empty string for now", toLoc(expr));
      return "";
    }

    default: {
      const folded = tryFold(expr, ctx);
      if (folded !== undefined && folded !== null) return folded;
      ctx.warn(`tellraw does not support expression yet: ${expr.kind}`, toLoc(expr));
      return "";
    }
  }
}

function identifierComponent(
  ctx: CodegenContext,
  name: string,
  expr: IrExpression,
): TextComponent {
  const constVal = ctx.constValue(name);
  if (constVal !== undefined) {
    return constVal === null ? "" : constVal;
  }
  const kind = ctx.varKind(name);
  if (kind === "number") {
    return { score: { name, objective: ctx.names.objective } };
  }
  if (kind === "string" || kind === "unknown") {
    return { storage: ctx.names.storage, nbt: name, interpret: true };
  }
  ctx.warn(`Referenced undeclared variable: ${name}`, toLoc(expr));
  return { storage: ctx.names.storage, nbt: name, interpret: true };
}

function templateComponent(
  ctx: CodegenContext,
  expr: Extract<IrExpression, { kind: "Template" }>,
): TextComponent {
  const parts: TextComponent[] = [];
  for (let i = 0; i < expr.quasis.length; i++) {
    const text = expr.quasis[i] ?? "";
    if (text.length > 0) parts.push(text);
    if (i < expr.expressions.length) {
      parts.push(toTextComponent(ctx, expr.expressions[i]!));
    }
  }
  return parts.length > 0 ? ["", ...parts] : "";
}

function objectComponent(
  ctx: CodegenContext,
  expr: Extract<IrExpression, { kind: "Object" }>,
): TextComponent {
  const obj: Record<string, unknown> = {};
  const textProp = expr.properties.find((prop) => prop.key === "text");
  const foldedText =
    textProp === undefined ? undefined : tryFold(textProp.value, ctx);

  if (textProp === undefined || foldedText !== undefined) {
    for (const prop of expr.properties) {
      const folded = tryFold(prop.value, ctx);
      obj[prop.key] =
        folded !== undefined ? folded : toTextComponent(ctx, prop.value);
    }
    return obj;
  }

  for (const prop of expr.properties) {
    if (prop === textProp) continue;
    const folded = tryFold(prop.value, ctx);
    obj[prop.key] =
      folded !== undefined ? folded : toTextComponent(ctx, prop.value);
  }

  const content = toTextComponent(ctx, textProp.value);
  if (Array.isArray(content)) {
    const existingExtra = obj.extra;
    obj.text = "";
    obj.extra = [
      ...content,
      ...(Array.isArray(existingExtra)
        ? existingExtra
        : existingExtra === undefined
          ? []
          : [existingExtra]),
    ];
    return obj;
  }

  if (typeof content === "object" && content !== null) {
    return { ...content, ...obj };
  }

  obj.text = content;
  return obj;
}

export function serializeComponent(
  ctx: CodegenContext,
  component: TextComponent,
): string {
  return ctx.profile.serializeComponent(component);
}
