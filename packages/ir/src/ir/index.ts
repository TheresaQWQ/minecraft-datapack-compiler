export type { IrNodeBase, IrSourceLocation } from "./base.js";
export type { IrModule } from "./nodes/Module.js";
export type { IrUnknown } from "./nodes/Unknown.js";

export type {
  IrStringLiteral,
  IrNumericLiteral,
  IrBooleanLiteral,
  IrNullLiteral,
} from "./nodes/expr/literals.js";
export type {
  IrIdentifier,
  IrMember,
  IrCall,
  IrFunctionCallExpr,
} from "./nodes/expr/references.js";
export type {
  IrUnary,
  IrBinary,
  IrLogical,
  IrConditional,
  IrUpdate,
  IrAssign,
} from "./nodes/expr/operators.js";
export type {
  IrTemplate,
  IrObject,
  IrObjectProperty,
  IrArray,
} from "./nodes/expr/composite.js";
export type { IrNew, IrThis, IrMethodCall } from "./nodes/expr/class.js";
export type { IrClosure } from "./nodes/expr/closure.js";
export type { IrAssetRef, IrAssetKind } from "./nodes/expr/asset.js";
export type { IrUnknownExpression } from "./nodes/expr/UnknownExpression.js";

export type {
  IrExpressionStatement,
  IrBlock,
  IrVariableDeclaration,
  IrIf,
  IrWhile,
  IrFor,
  IrBreak,
  IrContinue,
  IrReturn,
} from "./nodes/stmt/control.js";
export type {
  IrTickHandler,
  IrCommand,
  IrExecute,
  IrExecuteClause,
  IrScoreboard,
  IrData,
  IrSimpleCommand,
} from "./nodes/stmt/builtins.js";
export type {
  IrFunctionDecl,
  IrFunctionCall,
  IrParam,
} from "./nodes/stmt/functions.js";
export type {
  IrClassDecl,
  IrClassField,
  IrClassMethod,
  IrFieldKind,
} from "./nodes/stmt/class.js";
export type {
  IrResourceDecl,
  IrResourceCategory,
} from "./nodes/stmt/resource.js";

export type { IrNode, IrExpression, IrStatement } from "./node.js";
