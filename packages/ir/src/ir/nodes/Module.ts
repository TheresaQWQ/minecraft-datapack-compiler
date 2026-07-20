import type { IrNodeBase } from "../base.js";
import type { IrStatement } from "../node.js";
import type { IrFunctionDecl } from "./stmt/functions.js";
import type { IrClassDecl } from "./stmt/class.js";

export interface IrModule extends IrNodeBase {
  kind: "Module";
  sourceFilename?: string;
  body: IrStatement[];
  functions: IrFunctionDecl[];
  classes: IrClassDecl[];
}
