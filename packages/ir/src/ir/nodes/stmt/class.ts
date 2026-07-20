import type { IrNodeBase } from "../../base.js";
import type { IrExpression, IrStatement } from "../../node.js";
import type { IrParam } from "./functions.js";

export type IrFieldKind = "number" | "string";

export interface IrClassField {
  name: string;
  fieldKind: IrFieldKind;
  default?: IrExpression;
}

export interface IrClassMethod {
  name: string;
  params: IrParam[];
  body: IrStatement[];
  isConstructor: boolean;
}

export interface IrClassDecl extends IrNodeBase {
  kind: "ClassDecl";
  name: string;
  fields: IrClassField[];
  methods: IrClassMethod[];
  ctor?: IrClassMethod;
}
