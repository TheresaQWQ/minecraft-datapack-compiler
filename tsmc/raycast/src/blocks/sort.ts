import { execute } from "@mc-compiler/stdlib";
import { TAG_SOLID, TAG_PLAYER_CAN_PASS } from "../sys/sys";
import {
  fullBlock,
  slab,
  stair,
  fence,
  pane,
  wall,
  door,
  trapdoor,
  carpet,
  pressurePlate,
  snowLayer,
  cake,
  cactus,
  lilyPad,
  farmland,
} from "./types";

export function sortSolid(): void {
  execute().ifBlock("~ ~ ~", "#minecraft:slabs").run(slab);
  execute().ifBlock("~ ~ ~", "#minecraft:stairs").run(stair);
  execute().ifBlock("~ ~ ~", "#minecraft:fences").run(fence);
  execute().ifBlock("~ ~ ~", "#minecraft:walls").run(wall);
  execute().ifBlock("~ ~ ~", "#minecraft:doors").run(door);
  execute().ifBlock("~ ~ ~", "#minecraft:trapdoors").run(trapdoor);
  execute().ifBlock("~ ~ ~", "#raycast:glass_pane_like").run(pane);
  execute().ifBlock("~ ~ ~", "#raycast:carpet_like").run(carpet);
  execute().ifBlock("~ ~ ~", "#minecraft:pressure_plates").run(pressurePlate);
  execute().ifBlock("~ ~ ~", "minecraft:snow").run(snowLayer);
  execute().ifBlock("~ ~ ~", "minecraft:cake").run(cake);
  execute().ifBlock("~ ~ ~", "minecraft:cactus").run(cactus);
  execute().ifBlock("~ ~ ~", "minecraft:lily_pad").run(lilyPad);
  execute().ifBlock("~ ~ ~", "minecraft:farmland").run(farmland);
  execute().ifBlock("~ ~ ~", "minecraft:dirt_path").run(farmland);
  execute()
    .unlessBlock("~ ~ ~", "#minecraft:slabs")
    .unlessBlock("~ ~ ~", "#minecraft:stairs")
    .unlessBlock("~ ~ ~", "#minecraft:fences")
    .unlessBlock("~ ~ ~", "#minecraft:walls")
    .unlessBlock("~ ~ ~", "#minecraft:doors")
    .unlessBlock("~ ~ ~", "#minecraft:trapdoors")
    .unlessBlock("~ ~ ~", "#raycast:glass_pane_like")
    .unlessBlock("~ ~ ~", "#raycast:carpet_like")
    .unlessBlock("~ ~ ~", "#minecraft:pressure_plates")
    .run(fullBlock);
}

export function sortPlayerCanPass(): void {
  fullBlock();
}

export function blockCollision(): void {
  const T_BULLET = "raycast_bullet";
  execute()
    .ifEntity(`@s[tag=${T_BULLET}]`)
    .ifBlock("~ ~ ~", TAG_PLAYER_CAN_PASS)
    .run(() => {});

  execute().ifBlock("~ ~ ~", TAG_SOLID).run(sortSolid);
  execute().ifBlock("~ ~ ~", TAG_PLAYER_CAN_PASS).run(sortPlayerCanPass);
  execute()
    .unlessBlock("~ ~ ~", TAG_SOLID)
    .unlessBlock("~ ~ ~", TAG_PLAYER_CAN_PASS)
    .run(fullBlock);
}
