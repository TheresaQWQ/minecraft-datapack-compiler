import type { IrNodeBase } from "../../base.js";
import type { IrAssetRef, IrExpression } from "../../node.js";

export type IrResourceCategory =
  | "loot_table"
  | "predicate"
  | "advancement"
  | "recipe"
  | "item_modifier"
  | "enchantment"
  | "damage_type"
  | "dialog"
  | "tags/function"
  | "tags/block"
  | "tags/item"
  | "tags/entity_type"
  | "tags/fluid"
  | "tags/game_event"
  | "texture"
  | "sound"
  | "font"
  | "model"
  | "blockstate"
  | "item_model";

export interface IrResourceDecl extends IrNodeBase {
  kind: "ResourceDecl";
  category: IrResourceCategory;
  /**
   * 资源 id（`"ns:path"`）。当 id 为字符串字面量时在 lowering 阶段即确定；
   * 当 id 为编译期可折叠的表达式（如模板字符串引用静态参数）时，此字段为
   * 占位空串，实际 id 由 {@link idExpr} 在 backend 折叠得到。
   */
  id: string;
  idExpr?: IrExpression;
  json?: IrExpression;
  asset?: IrAssetRef;
  assetExpr?: IrExpression;
  assets?: Record<string, IrAssetRef>;
}
