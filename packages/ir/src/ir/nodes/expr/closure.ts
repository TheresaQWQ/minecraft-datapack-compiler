import type { IrNodeBase } from "../../base.js";
import type { IrStatement } from "../../node.js";
import type { IrParam } from "../stmt/functions.js";

export interface IrClosure extends IrNodeBase {
  kind: "Closure";
  params: IrParam[];
  body: IrStatement[];
}
