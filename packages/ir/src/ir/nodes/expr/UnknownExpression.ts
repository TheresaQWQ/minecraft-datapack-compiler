import type { IrNodeBase } from "../../base.js";

export interface IrUnknownExpression extends IrNodeBase {
  kind: "UnknownExpression";
  astType: string;
}
