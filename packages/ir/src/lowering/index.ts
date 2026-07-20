export { LoweringContext } from "./context.js";
export type { Diagnostic, DiagnosticSeverity } from "./context.js";

export { Lowerer, toIrLoc } from "./lower.js";
export type {
  NodeLowerer,
  LoweringVisitors,
  LoweringResult,
  LoweringApi,
} from "./lower.js";

export {
  defaultVisitors,
  expressionVisitors,
  statementVisitors,
} from "./visitors/index.js";
export {
  BUILTIN_TICK,
  BUILTIN_TELLRAW,
  BUILTIN_DIRECT_RUN,
  BUILTIN_PREFIX,
  RESOURCE_BUILTINS,
  getCalleeName,
  isTickCall,
  getCommandBuiltin,
  getResourceBuiltin,
} from "./builtins.js";
export type { CommandBuiltinName } from "./builtins.js";

export { compileToIr } from "./compile.js";
export type { CompileToIrOptions, AssetRefInput } from "./compile.js";

export { inlineReturnAliases } from "../passes/inline-alias.js";
export { inlineMacros } from "../passes/inline-macro.js";
