import type { IrNodeBase } from "../../base.js";
import type { IrExpression } from "../../node.js";

export interface IrNew extends IrNodeBase {
  kind: "New";
  className: string;
  args: IrExpression[];
}

export interface IrThis extends IrNodeBase {
  kind: "This";
}

export interface IrMethodCall extends IrNodeBase {
  kind: "MethodCall";
  instance: string;
  method: string;
  args: IrExpression[];
}
