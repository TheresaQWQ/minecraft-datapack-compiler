export interface IrSourceLocation {
  line: number;
  column: number;
  filename?: string;
}

export interface IrNodeBase {
  kind: string;
  loc?: IrSourceLocation;
}
