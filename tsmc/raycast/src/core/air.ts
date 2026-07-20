import { execute, tag } from "@mc-compiler/stdlib";
import { SYS, VX, VY, VZ } from "../sys/sys";
import { TARGET_X, TARGET_Y, TARGET_Z } from "../sys/sys";
import { set } from "../sys/score";
import { calculateX, calculateY, calculateZ } from "./calculate";

const T_TOUCH_EDGE_AIR = "raycast_touch_edge_air";

function ifFace(a: string, b: string): void {
  execute()
    .ifRaw(`score ${a} ${SYS} matches 0..1000`)
    .ifRaw(`score ${b} ${SYS} matches 0..1000`)
    .run(() => tag("@s", "add", T_TOUCH_EDGE_AIR));
}

function airXPlus(): void {
  set(TARGET_X, 1000);
  calculateX();
  ifFace(TARGET_Y, TARGET_Z);
}
function airXMinus(): void {
  set(TARGET_X, -1);
  calculateX();
  ifFace(TARGET_Y, TARGET_Z);
}
function airYPlus(): void {
  set(TARGET_Y, 1000);
  calculateY();
  ifFace(TARGET_X, TARGET_Z);
}
function airYMinus(): void {
  set(TARGET_Y, -1);
  calculateY();
  ifFace(TARGET_X, TARGET_Z);
}
function airZPlus(): void {
  set(TARGET_Z, 1000);
  calculateZ();
  ifFace(TARGET_X, TARGET_Y);
}
function airZMinus(): void {
  set(TARGET_Z, -1);
  calculateZ();
  ifFace(TARGET_X, TARGET_Y);
}

export function airMain(): void {
  tag(`@s[tag=${T_TOUCH_EDGE_AIR}]`, "remove", T_TOUCH_EDGE_AIR);
  const notTouched = `@s[tag=!${T_TOUCH_EDGE_AIR}]`;
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VX} matches 1..`)
    .run(airXPlus);
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VX} matches ..-1`)
    .run(airXMinus);
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VY} matches 1..`)
    .run(airYPlus);
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VY} matches ..-1`)
    .run(airYMinus);
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VZ} matches 1..`)
    .run(airZPlus);
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VZ} matches ..-1`)
    .run(airZMinus);
}
