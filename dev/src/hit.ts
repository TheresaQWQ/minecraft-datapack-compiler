import {
  execute,
  kill,
  particle,
  setblock,
  direct_run,
  scoreboard,
} from "@mc-compiler/stdlib";
import { rayTick } from "@tsmc/raycast";
import {
  T_TOUCH_EDGE,
  T_TOUCH_ENTITY,
  T_TARGET_ENTITY,
  LIFE_OBJ,
} from "./config";

function hitBlock(): void {
  particle("explosion", "~ ~ ~");
  setblock("~ ~ ~", "minecraft:air", "destroy");
}

function hitEntity(): void {
  execute()
    .at(`@e[tag=${T_TARGET_ENTITY},limit=1]`)
    .run(() => particle("explosion", "~ ~ ~"));
  execute()
    .as(`@e[tag=${T_TARGET_ENTITY}]`)
    .run(() => direct_run("damage @s 1 minecraft:magic"));
}

export function tickRay(): void {
  rayTick();
  execute().ifEntity(`@s[tag=${T_TOUCH_EDGE}]`).at("@s").run(hitBlock);
  execute().ifEntity(`@e[tag=${T_TARGET_ENTITY},limit=1]`).run(hitEntity);
  particle("crit", "~ ~ ~");
  kill(`@s[tag=${T_TOUCH_EDGE}]`);
  kill(`@s[tag=${T_TOUCH_ENTITY}]`);

  scoreboard.players.remove("@s", LIFE_OBJ, 1);
  execute()
    .ifRaw(`score @s ${LIFE_OBJ} matches ..0`)
    .run(() => kill("@s"));
}
