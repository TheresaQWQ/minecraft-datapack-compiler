import type { IrNodeBase } from "../../base.js";
import type { IrExpression, IrStatement } from "../../node.js";

export interface IrParam extends IrNodeBase {
  kind: "Param";
  name: string;
}

export interface IrFunctionDecl extends IrNodeBase {
  kind: "FunctionDecl";
  name: string;
  params: IrParam[];
  body: IrStatement[];
}

export interface IrFunctionCall extends IrNodeBase {
  kind: "FunctionCall";
  callee: string;
  args: IrExpression[];
}
