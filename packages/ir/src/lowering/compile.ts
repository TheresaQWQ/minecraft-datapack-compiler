import type { File } from "@babel/types";
import type { IrAssetKind } from "../ir/index.js";
import {
  Lowerer,
  type LoweringResult,
  type LoweringVisitors,
} from "./lower.js";
import { defaultVisitors } from "./visitors/index.js";
import { inlineReturnAliases } from "../passes/inline-alias.js";
import { inlineMacros } from "../passes/inline-macro.js";

export interface AssetRefInput {
  ext: string;
}

export interface CompileToIrOptions {
  visitors?: LoweringVisitors;
  optimize?: boolean;
  sourceFilename?: string;
  assetRefs?: ReadonlyMap<string, AssetRefInput>;
}

const ASSET_EXT_TO_KIND: Readonly<Record<string, IrAssetKind>> = {
  ".png": "texture",
  ".ogg": "sound",
  ".ttf": "font",
  ".otf": "font",
};

export function compileToIr(
  ast: File,
  options: CompileToIrOptions = {},
): LoweringResult {
  const visitors: LoweringVisitors = {
    ...defaultVisitors,
    ...options.visitors,
  };
  let assetRefs: Map<string, { assetKind: IrAssetKind; ext: string }> | undefined;
  if (options.assetRefs !== undefined) {
    assetRefs = new Map();
    for (const [assetId, meta] of options.assetRefs) {
      const assetKind = ASSET_EXT_TO_KIND[meta.ext];
      if (assetKind !== undefined) {
        assetRefs.set(assetId, { assetKind, ext: meta.ext });
      }
    }
  }
  const lowerer = new Lowerer(visitors, assetRefs);
  const sourceFilename =
    ast.program.loc?.filename ?? options.sourceFilename ?? undefined;
  const result = lowerer.lowerFile(ast, sourceFilename);

  if (options.optimize === false) {
    return result;
  }
  const aliased = inlineReturnAliases(result.module);
  return { ...result, module: inlineMacros(aliased) };
}
