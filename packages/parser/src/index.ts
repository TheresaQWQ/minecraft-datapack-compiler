export const PACKAGE_NAME = "@mc-compiler/parser";

export { parseTypeScript, parseTypeScriptOrThrow } from "./parse.js";
export {
  bundleTypeScript,
  STDLIB_MODULE,
  BUILTIN_PREFIX,
  ASSET_PREFIX,
  RESOURCE_EXTENSIONS,
} from "./bundle.js";
export type { AssetRefMeta } from "./bundle.js";
export { resolveModule, posixPathApi } from "./resolver.js";
export { createModuleHost } from "./host.js";

export type {
  ParseTsOptions,
  ParseResult,
  ParseSuccess,
  ParseFailure,
  SyntaxErrorInfo,
  DiagnosticSeverity,
} from "./parse.js";

export type {
  ModuleHost,
  BundleOptions,
  BundleDiagnostic,
  BundledAst,
  BundleResult,
} from "./bundle.js";

export type {
  ResolverFileSystem,
  ResolverPathApi,
  ResolverOptions,
  PathsMap,
  ResolutionResult,
  ResolutionSuccess,
  ResolutionFailure,
} from "./resolver.js";

export type { CreateModuleHostOptions } from "./host.js";
