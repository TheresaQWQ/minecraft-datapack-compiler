import type { IrNodeBase, IrSourceLocation } from "@mc-compiler/ir";

export function toLoc(node: IrNodeBase): IrSourceLocation | undefined {
  return node.loc;
}
