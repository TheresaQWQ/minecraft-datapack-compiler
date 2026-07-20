import {
  defineTexture,
  defineModel,
  defineBlockstate,
  defineSound,
  defineFont,
} from "@mc-compiler/stdlib";
import rubyTex from "./assets/textures/block/ruby.png";
import humOgg from "./assets/sounds/hum.ogg";
import customTtf from "./assets/fonts/custom.ttf";

defineTexture("dev:block/ruby", rubyTex);
defineModel("dev:block/ruby", {
  parent: "minecraft:block/cube_all",
  textures: { all: "dev:block/ruby" },
});
defineBlockstate("dev:ruby_block", {
  variants: { "": { model: "dev:block/ruby" } },
});
defineSound("dev:ambient/hum", humOgg, { stream: true, pitch: 1.2 });
defineFont("dev:custom", {
  files: { ttf: customTtf },
  providers: [{ type: "ttf", file: "dev:font/custom.ttf", size: 11 }],
});