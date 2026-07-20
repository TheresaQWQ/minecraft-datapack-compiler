import type { IrNodeBase } from "../../base.js";

export type IrAssetKind = "texture" | "sound" | "font";

export interface IrAssetRef extends IrNodeBase {
  kind: "AssetRef";
  assetId: string;
  assetKind: IrAssetKind;
  ext: string;
}