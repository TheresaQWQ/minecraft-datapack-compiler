import type { IrNodeBase } from "../../base.js";
import type { IrExpression, IrStatement } from "../../node.js";

export interface IrTickHandler extends IrNodeBase {
  kind: "TickHandler";
  body: IrStatement[];
}

export interface IrCommand extends IrNodeBase {
  kind: "Command";
  command: "tellraw" | "direct_run";
  args: IrExpression[];
}

export type IrExecuteClause =
  | { kind: "as" | "at" | "positioned"; arg: IrExpression }
  | { kind: "if" | "unless"; test: IrExpression }
  | { kind: "ifBlock" | "unlessBlock"; pos: IrExpression; block: IrExpression }
  | { kind: "ifEntity" | "unlessEntity"; arg: IrExpression }
  | {
      kind: "ifRaw" | "unlessRaw" | "raw" | "storeResult" | "storeSuccess";
      arg: IrExpression;
    };

export interface IrExecute extends IrNodeBase {
  kind: "Execute";
  clauses: IrExecuteClause[];
  run: IrStatement[];
}

export interface IrScoreboard extends IrNodeBase {
  kind: "Scoreboard";
  action: string;
  args: IrExpression[];
}

export interface IrData extends IrNodeBase {
  kind: "Data";
  action: string;
  args: IrExpression[];
}

export interface IrSimpleCommand extends IrNodeBase {
  kind: "SimpleCommand";
  name: string;
  args: IrExpression[];
}
