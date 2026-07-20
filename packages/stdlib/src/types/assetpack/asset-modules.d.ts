import type { AssetRef } from "./index.js";

declare module "*.png" {
  const ref: AssetRef<".png">;
  export default ref;
}
declare module "*.ogg" {
  const ref: AssetRef<".ogg">;
  export default ref;
}
declare module "*.ttf" {
  const ref: AssetRef<".ttf">;
  export default ref;
}
declare module "*.otf" {
  const ref: AssetRef<".otf">;
  export default ref;
}