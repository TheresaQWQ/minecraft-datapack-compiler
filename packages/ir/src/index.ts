export const PACKAGE_NAME = "@mc-compiler/ir";

export type {
  IrNode,
  IrNodeBase,
  IrModule,
  IrUnknown,
  IrSourceLocation,
  IrExpression,
  IrStringLiteral,
  IrNumericLiteral,
  IrBooleanLiteral,
  IrNullLiteral,
  IrIdentifier,
  IrMember,
  IrCall,
  IrFunctionCallExpr,
  IrUnary,
  IrBinary,
  IrLogical,
  IrConditional,
  IrUpdate,
  IrAssign,
  IrTemplate,
  IrObject,
  IrObjectProperty,
  IrArray,
  IrNew,
  IrThis,
  IrMethodCall,
  IrClosure,
  IrAssetRef,
  IrAssetKind,
  IrUnknownExpression,
  IrStatement,
  IrExpressionStatement,
  IrBlock,
  IrVariableDeclaration,
  IrIf,
  IrWhile,
  IrFor,
  IrBreak,
  IrContinue,
  IrReturn,
  IrTickHandler,
  IrCommand,
  IrExecute,
  IrExecuteClause,
  IrScoreboard,
  IrData,
  IrSimpleCommand,
  IrFunctionDecl,
  IrFunctionCall,
  IrParam,
  IrClassDecl,
  IrClassField,
  IrClassMethod,
  IrFieldKind,
  IrResourceDecl,
  IrResourceCategory,
} from "./ir/index.js";

export { LoweringContext } from "./lowering/index.js";
export type { Diagnostic, DiagnosticSeverity } from "./lowering/index.js";

export { Lowerer, toIrLoc } from "./lowering/index.js";
export type {
  NodeLowerer,
  LoweringVisitors,
  LoweringResult,
  LoweringApi,
} from "./lowering/index.js";

export {
  defaultVisitors,
  expressionVisitors,
  statementVisitors,
  BUILTIN_TICK,
  BUILTIN_TELLRAW,
  BUILTIN_DIRECT_RUN,
  BUILTIN_PREFIX,
  RESOURCE_BUILTINS,
  getCalleeName,
  isTickCall,
  getCommandBuiltin,
  getResourceBuiltin,
  inlineReturnAliases,
} from "./lowering/index.js";
export type { CommandBuiltinName } from "./lowering/index.js";

export { compileToIr } from "./lowering/index.js";
export type { CompileToIrOptions } from "./lowering/index.js";
