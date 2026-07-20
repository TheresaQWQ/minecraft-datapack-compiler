import type { IrNodeBase } from "../../base.js";
import type { IrExpression } from "../../node.js";

export interface IrUnary extends IrNodeBase {
  kind: "Unary";
  operator: string;
  argument: IrExpression;
  prefix: boolean;
}

export interface IrBinary extends IrNodeBase {
  kind: "Binary";
  operator: string;
  left: IrExpression;
  right: IrExpression;
}

export interface IrLogical extends IrNodeBase {
  kind: "Logical";
  operator: "&&" | "||" | "??";
  left: IrExpression;
  right: IrExpression;
}

export interface IrConditional extends IrNodeBase {
  kind: "Conditional";
  test: IrExpression;
  consequent: IrExpression;
  alternate: IrExpression;
}

export interface IrUpdate extends IrNodeBase {
  kind: "Update";
  operator: "++" | "--";
  argument: IrExpression;
  prefix: boolean;
}

export interface IrAssign extends IrNodeBase {
  kind: "Assign";
  operator: "=" | "+=" | "-=" | "*=" | "/=" | "%=";
  target: IrExpression;
  value: IrExpression;
}
