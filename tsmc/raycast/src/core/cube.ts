import { execute, tag } from "@mc-compiler/stdlib";
import { SYS, VX, VY, VZ } from "../sys/sys";
import {
  T_TOUCH_EDGE,
  T_TOUCH_X_PLUS,
  T_TOUCH_X_MINUS,
  T_TOUCH_Y_PLUS,
  T_TOUCH_Y_MINUS,
  T_TOUCH_Z_PLUS,
  T_TOUCH_Z_MINUS,
  TARGET_X,
  TARGET_Y,
  TARGET_Z,
  BLOCK_X,
  BLOCK_Y,
  BLOCK_Z,
  BOX_X0,
  BOX_Y0,
  BOX_Z0,
  BOX_X1,
  BOX_Y1,
  BOX_Z1,
} from "../sys/sys";
import { assign } from "../sys/score";
import { calculateX, calculateY, calculateZ } from "./calculate";

function touchXMinus(): void {
  tag("@s", "add", T_TOUCH_X_MINUS);
  tag("@s", "add", T_TOUCH_EDGE);
}
function touchXPlus(): void {
  tag("@s", "add", T_TOUCH_X_PLUS);
  tag("@s", "add", T_TOUCH_EDGE);
}
function touchYMinus(): void {
  tag("@s", "add", T_TOUCH_Y_MINUS);
  tag("@s", "add", T_TOUCH_EDGE);
}
function touchYPlus(): void {
  tag("@s", "add", T_TOUCH_Y_PLUS);
  tag("@s", "add", T_TOUCH_EDGE);
}
function touchZMinus(): void {
  tag("@s", "add", T_TOUCH_Z_MINUS);
  tag("@s", "add", T_TOUCH_EDGE);
}
function touchZPlus(): void {
  tag("@s", "add", T_TOUCH_Z_PLUS);
  tag("@s", "add", T_TOUCH_EDGE);
}

function ifWithin(
  a: string,
  aMin: string,
  aMax: string,
  b: string,
  bMin: string,
  bMax: string,
  body: () => void,
): void {
  execute()
    .ifRaw(`score ${a} ${SYS} >= ${aMin} ${SYS}`)
    .ifRaw(`score ${a} ${SYS} <= ${aMax} ${SYS}`)
    .ifRaw(`score ${b} ${SYS} >= ${bMin} ${SYS}`)
    .ifRaw(`score ${b} ${SYS} <= ${bMax} ${SYS}`)
    .run(body);
}

export function cubeX0(): void {
  assign(TARGET_X, BOX_X0);
  calculateX();
  ifWithin(TARGET_Y, BOX_Y0, BOX_Y1, TARGET_Z, BOX_Z0, BOX_Z1, touchXMinus);
}
export function cubeX1(): void {
  assign(TARGET_X, BOX_X1);
  calculateX();
  ifWithin(TARGET_Y, BOX_Y0, BOX_Y1, TARGET_Z, BOX_Z0, BOX_Z1, touchXPlus);
}
export function cubeY0(): void {
  assign(TARGET_Y, BOX_Y0);
  calculateY();
  ifWithin(TARGET_X, BOX_X0, BOX_X1, TARGET_Z, BOX_Z0, BOX_Z1, touchYMinus);
}
export function cubeY1(): void {
  assign(TARGET_Y, BOX_Y1);
  calculateY();
  ifWithin(TARGET_X, BOX_X0, BOX_X1, TARGET_Z, BOX_Z0, BOX_Z1, touchYPlus);
}
export function cubeZ0(): void {
  assign(TARGET_Z, BOX_Z0);
  calculateZ();
  ifWithin(TARGET_X, BOX_X0, BOX_X1, TARGET_Y, BOX_Y0, BOX_Y1, touchZMinus);
}
export function cubeZ1(): void {
  assign(TARGET_Z, BOX_Z1);
  calculateZ();
  ifWithin(TARGET_X, BOX_X0, BOX_X1, TARGET_Y, BOX_Y0, BOX_Y1, touchZPlus);
}

export function cubeMain(): void {
  const notTouched = `@s[tag=!${T_TOUCH_EDGE}]`;
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VX} matches 1..`)
    .ifRaw(`score ${BLOCK_X} ${SYS} <= ${BOX_X0} ${SYS}`)
    .run(cubeX0);
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VX} matches ..-1`)
    .ifRaw(`score ${BLOCK_X} ${SYS} >= ${BOX_X1} ${SYS}`)
    .run(cubeX1);
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VY} matches 1..`)
    .ifRaw(`score ${BLOCK_Y} ${SYS} <= ${BOX_Y0} ${SYS}`)
    .run(cubeY0);
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VY} matches ..-1`)
    .ifRaw(`score ${BLOCK_Y} ${SYS} >= ${BOX_Y1} ${SYS}`)
    .run(cubeY1);
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VZ} matches 1..`)
    .ifRaw(`score ${BLOCK_Z} ${SYS} <= ${BOX_Z0} ${SYS}`)
    .run(cubeZ0);
  execute()
    .ifEntity(notTouched)
    .ifRaw(`score @s ${VZ} matches ..-1`)
    .ifRaw(`score ${BLOCK_Z} ${SYS} >= ${BOX_Z1} ${SYS}`)
    .run(cubeZ1);
}
