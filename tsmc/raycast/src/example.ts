import {
  execute,
  summon,
  tag,
  particle,
  effect,
  kill,
  data,
  tp,
} from "@mc-compiler/stdlib";
import { scoreboard, tick } from "@mc-compiler/stdlib";
import {
  SYS,
  VX,
  VY,
  VZ,
  VAR0,
  VAR1,
  VAR2,
  T_TOUCH_EDGE,
  T_TOUCH_ENTITY,
  T_ENTITY_BULLET,
  T_TARGET_ENTITY,
  T_IGNORE,
} from "./sys/sys";
import { init } from "./sys/init";
import { defineTags } from "./sys/tags";
import { rayTick } from "./core/ray-tick";

const T_MARK = "raycast_test_mark";
const T_INIT = "raycast_init";
const INIT_SEL = `@e[tag=${T_INIT},limit=1]`;

function storePos(
  holder: string,
  objective: string,
  sel: string,
  index: number,
): void {
  execute()
    .storeResult(`score ${holder} ${objective}`)
    .run(() => data.entity.get(sel, `Pos[${index}]`, 1000));
}

function spawnRaycast(): void {
  execute()
    .at("@s")
    .raw("anchored eyes")
    .positioned("^ ^ ^0.5")
    .run(() =>
      summon("area_effect_cloud", "~ ~ ~", {
        Tags: [T_MARK, T_INIT, T_IGNORE],
        Duration: 10,
      }),
    );
  storePos(INIT_SEL, VX, INIT_SEL, 0);
  storePos(INIT_SEL, VY, INIT_SEL, 1);
  storePos(INIT_SEL, VZ, INIT_SEL, 2);
  execute()
    .at("@s")
    .raw("anchored eyes")
    .run(() => tp(INIT_SEL, "^ ^ ^"));
  storePos(VAR0, SYS, INIT_SEL, 0);
  storePos(VAR1, SYS, INIT_SEL, 1);
  storePos(VAR2, SYS, INIT_SEL, 2);
  scoreboard.players.operation(INIT_SEL, VX, "-=", VAR0, SYS);
  scoreboard.players.operation(INIT_SEL, VY, "-=", VAR1, SYS);
  scoreboard.players.operation(INIT_SEL, VZ, "-=", VAR2, SYS);
  tag(`@e[tag=${T_INIT}]`, "remove", T_INIT);
}

function tickRays(): void {
  rayTick();
  effect("give", `@e[tag=${T_TARGET_ENTITY}]`, "glowing", 1, 0);
  execute()
    .ifEntity(`@s[tag=${T_TOUCH_EDGE}]`)
    .at("@s")
    .run(() => particle("small_flame", "~ ~ ~"));
  execute()
    .ifEntity(`@s[tag=${T_TOUCH_ENTITY}]`)
    .at("@s")
    .run(() => particle("small_flame", "~ ~ ~"));
  kill(`@s[tag=${T_TOUCH_EDGE}]`);
  kill(`@s[tag=${T_TOUCH_ENTITY},tag=!${T_ENTITY_BULLET}]`);
}

export function runExample(): void {
  execute()
    .as(`@a[nbt={SelectedItem:{id:"minecraft:stick"}}]`)
    .at("@s")
    .run(spawnRaycast);
  execute().as(`@e[tag=${T_MARK}]`).at("@s").run(tickRays);
}

init();
defineTags();
tick(() => {
  runExample();
});
