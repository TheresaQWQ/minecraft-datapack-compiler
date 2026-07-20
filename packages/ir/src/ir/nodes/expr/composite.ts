import type { IrNodeBase } from "../../base.js";
import type { IrExpression } from "../../node.js";

export interface IrTemplate extends IrNodeBase {
  kind: "Template";
  quasis: string[];
  expressions: IrExpression[];
}

export interface IrObjectProperty {
  key: string;
  value: IrExpression;
}

export interface IrObject extends IrNodeBase {
  kind: "Object";
  properties: IrObjectProperty[];
}

export interface IrArray extends IrNodeBase {
  kind: "Array";
  elements: IrExpression[];
}
