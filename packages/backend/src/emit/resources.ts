import type { IrAssetRef, IrExpression, IrResourceDecl } from "@mc-compiler/ir";
import type { CodegenContext } from "../codegen/context.js";
import { toLoc } from "../codegen/loc.js";
import { tryFold } from "../codegen/expression.js";
import type { ResourceCategory } from "../versions/profile.js";

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export function foldJson(
  expr: IrExpression,
  ctx: CodegenContext,
): JsonValue | undefined {
  switch (expr.kind) {
    case "StringLiteral":
      return expr.value;
    case "NumericLiteral":
      return expr.value;
    case "BooleanLiteral":
      return expr.value;
    case "NullLiteral":
      return null;
    case "Identifier": {
      const v = ctx.constValue(expr.name);
      return v === undefined ? undefined : v;
    }
    case "Member": {
      const folded = tryFold(expr, ctx);
      return folded === undefined ? undefined : folded;
    }
    case "Template": {
      let out = "";
      for (let i = 0; i < expr.quasis.length; i++) {
        out += expr.quasis[i] ?? "";
        if (i < expr.expressions.length) {
          const part = foldJson(expr.expressions[i]!, ctx);
          if (part === undefined || typeof part === "object") return undefined;
          out += String(part);
        }
      }
      return out;
    }
    case "Array": {
      const arr: JsonValue[] = [];
      for (const el of expr.elements) {
        const v = foldJson(el, ctx);
        if (v === undefined) return undefined;
        arr.push(v);
      }
      return arr;
    }
    case "Object": {
      const obj: { [key: string]: JsonValue } = {};
      for (const prop of expr.properties) {
        const v = foldJson(prop.value, ctx);
        if (v === undefined) return undefined;
        obj[prop.key] = v;
      }
      return obj;
    }
    case "Unary": {
      const arg = foldJson(expr.argument, ctx);
      if (arg === undefined) return undefined;
      if (expr.operator === "-" && typeof arg === "number") return -arg;
      if (expr.operator === "+" && typeof arg === "number") return +arg;
      if (expr.operator === "!") return !arg;
      return undefined;
    }
    case "Binary": {
      const left = foldJson(expr.left, ctx);
      const right = foldJson(expr.right, ctx);
      if (left === undefined || right === undefined) return undefined;
      if (typeof left === "object" || typeof right === "object")
        return undefined;
      if (expr.operator === "+") {
        if (typeof left === "number" && typeof right === "number")
          return left + right;
        return String(left) + String(right);
      }
      if (typeof left === "number" && typeof right === "number") {
        switch (expr.operator) {
          case "-":
            return left - right;
          case "*":
            return left * right;
          case "/":
            return right !== 0 ? left / right : undefined;
          case "%":
            return right !== 0 ? left % right : undefined;
        }
      }
      return undefined;
    }
    default:
      return undefined;
  }
}

export type EmittedResource =
  | { kind: "datapack-json"; path: string; content: string }
  | { kind: "assetpack-json"; path: string; content: string }
  | { kind: "bytes"; path: string; content: Uint8Array };

const ASSET_EXT_BY_KIND: Readonly<Record<string, string>> = {
  texture: ".png",
  sound: ".ogg",
};

function toResourceCategory(
  category: IrResourceDecl["category"],
): ResourceCategory {
  return category as ResourceCategory;
}

export function splitResourceId(id: string): {
  namespace: string;
  path: string;
} {
  const idx = id.indexOf(":");
  if (idx < 0) {
    return { namespace: "minecraft", path: id };
  }
  return { namespace: id.slice(0, idx), path: id.slice(idx + 1) };
}

function resolveAssetBytes(
  ctx: CodegenContext,
  ref: IrAssetRef,
): Uint8Array | undefined {
  const bytes = ctx.getAsset(ref.assetId);
  if (bytes === undefined) {
    ctx.error(
      `Binary asset "${ref.assetId}" was not provided to the compiler (missing from CompileOptions.assets)`,
      toLoc(ref),
    );
  }
  return bytes;
}

function resolveResourceId(
  ctx: CodegenContext,
  decl: IrResourceDecl,
): string | undefined {
  if (decl.idExpr === undefined) return decl.id;
  const folded = foldJson(decl.idExpr, ctx);
  return typeof folded === "string" ? folded : undefined;
}

function resolveAssetExpr(
  ctx: CodegenContext,
  decl: IrResourceDecl,
): IrAssetRef | undefined {
  if (decl.assetExpr === undefined) return undefined;
  const resolved = resolveAssetRefExpr(ctx, decl.assetExpr);
  if (resolved === undefined) {
    ctx.error(
      `Resource binary handle must resolve to an imported asset at compile time`,
      toLoc(decl),
    );
  }
  return resolved;
}

function resolveAssetRefExpr(
  ctx: CodegenContext,
  expr: IrExpression,
): IrAssetRef | undefined {
  if (expr.kind === "AssetRef") return expr;
  if (expr.kind === "Identifier") {
    const value = ctx.getStaticValue(expr.name);
    return value !== undefined ? resolveAssetRefExpr(ctx, value) : undefined;
  }
  if (expr.kind === "Member") {
    const target = resolveAssetContainer(ctx, expr.object);
    if (target === undefined) return undefined;
    const child = readContainerMember(ctx, target, expr);
    return child !== undefined ? resolveAssetRefExpr(ctx, child) : undefined;
  }
  return undefined;
}

function resolveAssetContainer(
  ctx: CodegenContext,
  expr: IrExpression,
): IrExpression | undefined {
  if (expr.kind === "Object" || expr.kind === "Array") return expr;
  if (expr.kind === "Identifier") return ctx.getStaticValue(expr.name);
  if (expr.kind === "Member") {
    const target = resolveAssetContainer(ctx, expr.object);
    if (target === undefined) return undefined;
    return readContainerMember(ctx, target, expr);
  }
  return undefined;
}

function readContainerMember(
  ctx: CodegenContext,
  target: IrExpression,
  expr: Extract<IrExpression, { kind: "Member" }>,
): IrExpression | undefined {
  if (target.kind === "Object") {
    let key: string | undefined;
    if (!expr.computed && expr.property.kind === "StringLiteral") {
      key = expr.property.value;
    } else {
      const folded = foldJson(expr.property, ctx);
      key = typeof folded === "string" ? folded : undefined;
    }
    if (key === undefined) return undefined;
    return target.properties.find((p) => p.key === key)?.value;
  }
  if (target.kind === "Array") {
    const folded = foldJson(expr.property, ctx);
    if (typeof folded !== "number" || !Number.isInteger(folded)) return undefined;
    return target.elements[folded];
  }
  return undefined;
}

export function emitResource(
  ctx: CodegenContext,
  decl: IrResourceDecl,
): EmittedResource | EmittedResource[] | undefined {
  const category = toResourceCategory(decl.category);
  const resourceId = resolveResourceId(ctx, decl);
  if (resourceId === undefined) {
    ctx.error(
      `Resource id must be a compile-time evaluable string`,
      toLoc(decl),
    );
    return undefined;
  }
  const { namespace, path } = splitResourceId(resourceId);
  if (path.length === 0) {
    ctx.error(`Resource id "${resourceId}" is missing the path part`, toLoc(decl));
    return undefined;
  }

  const asset = decl.asset ?? resolveAssetExpr(ctx, decl);
  if (asset !== undefined) {
    const dir = ctx.profile.assetDir(category);
    if (dir === undefined) {
      ctx.error(
        `Target version (format ${ctx.profile.format}) does not support resourcepack asset category "${decl.category}": ${resourceId}`,
        toLoc(decl),
      );
      return undefined;
    }
    const bytes = resolveAssetBytes(ctx, asset);
    if (bytes === undefined) return undefined;
    const ext = ASSET_EXT_BY_KIND[asset.assetKind] ?? asset.ext;
    if (decl.category === "sound" && decl.json !== undefined) {
      const options = foldJson(decl.json, ctx);
      ctx.registerSound(namespace, path, options ?? {});
    }
    return {
      kind: "bytes",
      path: `assets/${namespace}/${dir}/${path}${ext}`,
      content: bytes,
    };
  }

  if (decl.assets !== undefined && Object.keys(decl.assets).length > 0) {
    const dir = ctx.profile.assetDir(category);
    if (dir === undefined) {
      ctx.error(
        `Target version (format ${ctx.profile.format}) does not support resourcepack asset category "${decl.category}": ${resourceId}`,
        toLoc(decl),
      );
      return undefined;
    }
    const out: EmittedResource[] = [];
    for (const [role, ref] of Object.entries(decl.assets)) {
      const bytes = resolveAssetBytes(ctx, ref);
      if (bytes === undefined) continue;
      out.push({
        kind: "bytes",
        path: `assets/${namespace}/${dir}/${path}.${role}`,
        content: bytes,
      });
    }
    if (decl.json !== undefined) {
      const json = foldJson(decl.json, ctx);
      if (json === undefined) {
        ctx.error(
          `Resource "${resourceId}" definition must be compile-time evaluable static JSON`,
          toLoc(decl),
        );
        return undefined;
      }
      out.push({
        kind: "assetpack-json",
        path: `assets/${namespace}/${dir}/${path}.json`,
        content: JSON.stringify(json, null, 2) + "\n",
      });
    }
    return out;
  }

  const dir = ctx.profile.resourceDir(category);
  const assetDir = ctx.profile.assetDir(category);
  if (dir === undefined && assetDir === undefined) {
    ctx.error(
      `Target version (format ${ctx.profile.format}) does not support resource category "${decl.category}": ${resourceId}`,
      toLoc(decl),
    );
    return undefined;
  }

  if (decl.json === undefined) {
    ctx.error(
      `Resource "${resourceId}" has no JSON definition and no binary asset`,
      toLoc(decl),
    );
    return undefined;
  }
  const json = foldJson(decl.json, ctx);
  if (json === undefined) {
    ctx.error(
      `Resource "${resourceId}" definition must be compile-time evaluable static JSON (contains dynamic expressions and cannot be compiled)`,
      toLoc(decl),
    );
    return undefined;
  }

  if (dir !== undefined) {
    return {
      kind: "datapack-json",
      path: `data/${namespace}/${dir}/${path}.json`,
      content: JSON.stringify(json, null, 2) + "\n",
    };
  }
  return {
    kind: "assetpack-json",
    path: `assets/${namespace}/${assetDir}/${path}.json`,
    content: JSON.stringify(json, null, 2) + "\n",
  };
}
