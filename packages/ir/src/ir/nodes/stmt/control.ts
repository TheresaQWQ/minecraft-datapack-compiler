import type { IrNodeBase } from "../../base.js";
import type { IrExpression, IrStatement } from "../../node.js";

export interface IrExpressionStatement extends IrNodeBase {
  kind: "ExpressionStatement";
  expression: IrExpression;
}

export interface IrBlock extends IrNodeBase {
  kind: "Block";
  body: IrStatement[];
}

export interface IrVariableDeclaration extends IrNodeBase {
  kind: "VariableDeclaration";
  declKind: "const" | "let" | "var";
  name: string;
  init?: IrExpression;
}

export interface IrIf extends IrNodeBase {
  kind: "If";
  test: IrExpression;
  consequent: IrStatement[];
  alternate?: IrStatement[];
}

export interface IrWhile extends IrNodeBase {
  kind: "While";
  test: IrExpression;
  body: IrStatement[];
}

export interface IrFor extends IrNodeBase {
  kind: "For";
  init?: IrStatement;
  test?: IrExpression;
  update?: IrExpression;
  body: IrStatement[];
}

export interface IrBreak extends IrNodeBase {
  kind: "Break";
}

export interface IrContinue extends IrNodeBase {
  kind: "Continue";
}

export interface IrReturn extends IrNodeBase {
  kind: "Return";
  argument?: IrExpression;
}
