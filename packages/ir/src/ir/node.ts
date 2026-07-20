import type { IrModule } from "./nodes/Module.js";
import type { IrUnknown } from "./nodes/Unknown.js";

import type {
  IrStringLiteral,
  IrNumericLiteral,
  IrBooleanLiteral,
  IrNullLiteral,
} from "./nodes/expr/literals.js";
import type {
  IrIdentifier,
  IrMember,
  IrCall,
  IrFunctionCallExpr,
} from "./nodes/expr/references.js";
import type {
  IrUnary,
  IrBinary,
  IrLogical,
  IrConditional,
  IrUpdate,
  IrAssign,
} from "./nodes/expr/operators.js";
import type { IrTemplate, IrObject, IrArray } from "./nodes/expr/composite.js";
import type { IrNew, IrThis, IrMethodCall } from "./nodes/expr/class.js";
import type { IrClosure } from "./nodes/expr/closure.js";
import type { IrAssetRef } from "./nodes/expr/asset.js";
export type { IrAssetRef };
import type { IrUnknownExpression } from "./nodes/expr/UnknownExpression.js";

import type {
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
import type {
  IrTickHandler,
  IrCommand,
  IrExecute,
  IrScoreboard,
  IrData,
  IrSimpleCommand,
} from "./nodes/stmt/builtins.js";
import type { IrFunctionDecl, IrFunctionCall } from "./nodes/stmt/functions.js";
import type { IrClassDecl } from "./nodes/stmt/class.js";
import type { IrResourceDecl } from "./nodes/stmt/resource.js";

export type IrExpression =
  | IrStringLiteral
  | IrNumericLiteral
  | IrBooleanLiteral
  | IrNullLiteral
  | IrIdentifier
  | IrMember
  | IrCall
  | IrUnary
  | IrBinary
  | IrLogical
  | IrConditional
  | IrUpdate
  | IrAssign
  | IrTemplate
  | IrObject
  | IrArray
  | IrFunctionCallExpr
  | IrNew
  | IrThis
  | IrMethodCall
  | IrClosure
  | IrAssetRef
  | IrUnknownExpression;

export type IrStatement =
  | IrExpressionStatement
  | IrBlock
  | IrVariableDeclaration
  | IrIf
  | IrWhile
  | IrFor
  | IrBreak
  | IrContinue
  | IrReturn
  | IrTickHandler
  | IrCommand
  | IrExecute
  | IrScoreboard
  | IrData
  | IrSimpleCommand
  | IrFunctionDecl
  | IrFunctionCall
  | IrClassDecl
  | IrResourceDecl
  | IrUnknown;

export type IrNode = IrModule | IrStatement | IrExpression;
