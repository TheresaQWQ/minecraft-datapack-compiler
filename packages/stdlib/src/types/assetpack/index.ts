import type { JsonObject, ResourceId } from "../datapack/index.js";

export interface AssetRef<T extends string> {
  readonly __assetKind: T;
}

export type TextureRef = AssetRef<".png">;

export type SoundRef = AssetRef<".ogg">;

export type FontFileRef = AssetRef<".ttf" | ".otf">;

export interface Model extends JsonObject {
  parent?: string;
  textures?: { [key: string]: string };
  elements?: ModelElement[];
  display?: { [key: string]: ModelDisplay };
}

export interface ModelElement extends JsonObject {
  from: [number, number, number];
  to: [number, number, number];
  faces?: { [key: string]: ModelFace };
}

export interface ModelDisplay extends JsonObject {
  rotation?: [number, number, number];
  translation?: [number, number, number];
  scale?: [number, number, number];
}

export interface ModelFace extends JsonObject {
  texture: string;
  uv?: [number, number, number, number];
  cullface?: string;
  rotation?: number;
  tintindex?: number;
}

export interface Blockstate extends JsonObject {
  variants?: { [key: string]: BlockstateVariant | BlockstateVariant[] };
  multipart?: BlockstateMultipart[];
}

export interface BlockstateVariant extends JsonObject {
  model: string;
  x?: number;
  y?: number;
  uvlock?: boolean;
}

export interface BlockstateMultipart extends JsonObject {
  when?: JsonObject;
  apply: BlockstateVariant | BlockstateVariant[];
}

export interface ItemModel extends JsonObject {
  model?: Model;
  parent?: string;
}

export interface SoundOptions extends JsonObject {
  stream?: boolean;
  pitch?: number;
  volume?: number;

  minVolume?: number;
}

export interface FontDefinition extends JsonObject {
  providers?: FontProvider[];
}

export type FontProvider = FontTtfProvider | FontBitmapProvider | FontSpaceProvider | JsonObject;

export interface FontTtfProvider extends JsonObject {
  type: "ttf";
  file: string;
  shift?: [number, number];
  size?: number;
  height?: number;
  filter?: JsonObject;
}

export interface FontBitmapProvider extends JsonObject {
  type: "bitmap";
  file: string;
  height: number;
  ascent: number;
  chars: string[];
}

export interface FontSpaceProvider extends JsonObject {
  type: "space";
  advances: { [key: string]: number };
}

export function __tsmc__defineTexture(id: ResourceId, handle: TextureRef): void {
  void id;
  void handle;
}

export function __tsmc__defineSound(
  id: ResourceId,
  handle: SoundRef,
  options?: SoundOptions,
): void {
  void id;
  void handle;
  void options;
}

export function __tsmc__defineFont(id: ResourceId, def: FontDefinition & { files?: { ttf?: FontFileRef; otf?: FontFileRef } }): void {
  void id;
  void def;
}

export function __tsmc__defineModel(id: ResourceId, def: Model): void {
  void id;
  void def;
}

export function __tsmc__defineBlockstate(id: ResourceId, def: Blockstate): void {
  void id;
  void def;
}

export function __tsmc__defineItemModel(id: ResourceId, def: ItemModel): void {
  void id;
  void def;
}

export {
  __tsmc__defineTexture as defineTexture,
  __tsmc__defineSound as defineSound,
  __tsmc__defineFont as defineFont,
  __tsmc__defineModel as defineModel,
  __tsmc__defineBlockstate as defineBlockstate,
  __tsmc__defineItemModel as defineItemModel,
};