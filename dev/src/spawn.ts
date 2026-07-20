import { execute, summon, tag, data, tp } from "@mc-compiler/stdlib";
import { scoreboard } from "@mc-compiler/stdlib";
import {
  SYS,
  VX,
  VY,
  VZ,
  VAR0,
  VAR1,
  VAR2,
  T_BULLET,
  T_SPAWN,
  T_IGNORE,
  T_ENTITY,
  SPAWN_SEL,
  RAY_SPEED,
  RAY_DURATION,
  LIFE_OBJ,
} from "./config";

function storePos(holder: string, obj: string, sel: string, i: number): void {
  execute()
    .storeResult(`score ${holder} ${obj}`)
    .run(() => data.entity.get(sel, `Pos[${i}]`, 1000));
}

export function spawnRay(): void {
  execute()
    .at("@s")
    .raw("anchored eyes")
    .positioned(`^ ^ ^${RAY_SPEED}`)
    .run(() =>
      summon("marker", "~ ~ ~", {
        Tags: [T_BULLET, T_SPAWN, T_IGNORE, T_ENTITY],
      }),
    );
  scoreboard.players.set(SPAWN_SEL, LIFE_OBJ, RAY_DURATION);

  storePos(SPAWN_SEL, VX, SPAWN_SEL, 0);
  storePos(SPAWN_SEL, VY, SPAWN_SEL, 1);
  storePos(SPAWN_SEL, VZ, SPAWN_SEL, 2);

  execute()
    .at("@s")
    .raw("anchored eyes")
    .run(() => tp(SPAWN_SEL, "^ ^ ^"));
  storePos(VAR0, SYS, SPAWN_SEL, 0);
  storePos(VAR1, SYS, SPAWN_SEL, 1);
  storePos(VAR2, SYS, SPAWN_SEL, 2);

  scoreboard.players.operation(SPAWN_SEL, VX, "-=", VAR0, SYS);
  scoreboard.players.operation(SPAWN_SEL, VY, "-=", VAR1, SYS);
  scoreboard.players.operation(SPAWN_SEL, VZ, "-=", VAR2, SYS);
  tag(`@e[tag=${T_SPAWN}]`, "remove", T_SPAWN);
}
