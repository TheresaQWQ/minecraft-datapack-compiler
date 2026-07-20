import type { IrNodeBase } from "../../base.js";
import type { IrExpression } from "../../node.js";

export interface IrIdentifier extends IrNodeBase {
  kind: "Identifier";
  name: string;
}

export interface IrMember extends IrNodeBase {
  kind: "Member";
  object: IrExpression;
  property: IrExpression;
  computed: boolean;
}

export interface IrCall extends IrNodeBase {
  kind: "Call";
  callee: IrExpression;
  args: IrExpression[];
}

export interface IrFunctionCallExpr extends IrNodeBase {
  kind: "FunctionCallExpr";
  callee: string;
  args: IrExpression[];
}
