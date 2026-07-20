import type { IrModule } from "@mc-compiler/ir";
import type { CompileOptions, CompileResult } from "./types.js";
import { generatePacks } from "./codegen/index.js";

export const PACKAGE_NAME = "@mc-compiler/backend";

export function compileToPacks(
  module: IrModule,
  options: CompileOptions,
): CompileResult {
  return generatePacks(module, options);
}

export type {
  CompileOptions,
  CompileResult,
  VirtualFiles,
  VirtualFileContent,
  RuntimeNames,
} from "./types.js";
export { deriveNames, derivePrefix } from "./types.js";

export {
  list as versions,
  latest,
  latestPackFormat,
  getProfile,
  resolveProfile,
  implementedFormats,
} from "./versions/index.js";
export type { VersionEntry } from "./versions/index.js";
export type {
  VersionProfile,
  ResourceCategory,
  ResourceLocation,
} from "./versions/profile.js";
