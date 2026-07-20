import type { IrNodeBase } from "../base.js";

export interface IrUnknown extends IrNodeBase {
  kind: "Unknown";
  astType: string;
}
