import type { IrNodeBase } from "../../base.js";

export interface IrStringLiteral extends IrNodeBase {
  kind: "StringLiteral";
  value: string;
}

export interface IrNumericLiteral extends IrNodeBase {
  kind: "NumericLiteral";
  value: number;
}

export interface IrBooleanLiteral extends IrNodeBase {
  kind: "BooleanLiteral";
  value: boolean;
}

export interface IrNullLiteral extends IrNodeBase {
  kind: "NullLiteral";
}
