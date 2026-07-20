import { execute, summon, tag, kill } from "@mc-compiler/stdlib";
import { scoreboard, data } from "@mc-compiler/stdlib";
import {
  SYS,
  VX,
  VY,
  VZ,
  TARGET_X,
  TARGET_Y,
  TARGET_Z,
  BLOCK_X,
  BLOCK_Y,
  BLOCK_Z,
  BLOCK_CORNER_X,
  BLOCK_CORNER_Y,
  BLOCK_CORNER_Z,
  BOX_X0,
  BOX_Y0,
  BOX_Z0,
  BOX_X1,
  BOX_Y1,
  BOX_Z1,
  T_TOUCH_X_PLUS,
  T_TOUCH_X_MINUS,
  T_TOUCH_Y_PLUS,
  T_TOUCH_Y_MINUS,
  T_TOUCH_Z_PLUS,
  T_TOUCH_Z_MINUS,
  T_TOUCH_MARK,
  T_TOUCH_CUBE_EDGE,
  T_TOUCH_MARK_NEW,
  T_TEMP,
} from "../sys/sys";
import { assign, op, set } from "../sys/score";
import { calculateX, calculateY, calculateZ } from "./calculate";

const TMP_X = "#tmp_x";
const TMP_Y = "#tmp_y";
const TMP_Z = "#tmp_z";

function move(): void {
  op(TARGET_X, "+=", BLOCK_CORNER_X);
  op(TARGET_Y, "+=", BLOCK_CORNER_Y);
  op(TARGET_Z, "+=", BLOCK_CORNER_Z);
  execute()
    .storeResult("entity @s Pos[0] double 0.001")
    .run(() => scoreboard.players.get(TARGET_X, SYS));
  execute()
    .storeResult("entity @s Pos[1] double 0.001")
    .run(() => scoreboard.players.get(TARGET_Y, SYS));
  execute()
    .storeResult("entity @s Pos[2] double 0.001")
    .run(() => scoreboard.players.get(TARGET_Z, SYS));
}

function summonFace(dirTag: string): void {
  summon("area_effect_cloud", "~ ~ ~", {
    Duration: 999,
    Tags: [T_TOUCH_MARK, T_TOUCH_CUBE_EDGE, T_TOUCH_MARK_NEW, dirTag],
  });
  execute().as(`@e[tag=${T_TOUCH_MARK_NEW}]`).run(move);
  tag(`@e[tag=${T_TOUCH_MARK_NEW}]`, "remove", T_TOUCH_MARK_NEW);
}

function faceIf(
  a: string,
  aMin: string,
  aMax: string,
  b: string,
  bMin: string,
  bMax: string,
  dirTag: string,
): void {
  execute()
    .ifRaw(`score ${a} ${SYS} >= ${aMin} ${SYS}`)
    .ifRaw(`score ${a} ${SYS} <= ${aMax} ${SYS}`)
    .ifRaw(`score ${b} ${SYS} >= ${bMin} ${SYS}`)
    .ifRaw(`score ${b} ${SYS} <= ${bMax} ${SYS}`)
    .run(() => summonFace(dirTag));
}

function ccX0(): void {
  assign(TARGET_X, BOX_X0);
  calculateX();
  faceIf(TARGET_Y, BOX_Y0, BOX_Y1, TARGET_Z, BOX_Z0, BOX_Z1, T_TOUCH_X_MINUS);
}
function ccX1(): void {
  assign(TARGET_X, BOX_X1);
  calculateX();
  faceIf(TARGET_Y, BOX_Y0, BOX_Y1, TARGET_Z, BOX_Z0, BOX_Z1, T_TOUCH_X_PLUS);
}
function ccY0(): void {
  assign(TARGET_Y, BOX_Y0);
  calculateY();
  faceIf(TARGET_X, BOX_X0, BOX_X1, TARGET_Z, BOX_Z0, BOX_Z1, T_TOUCH_Y_MINUS);
}
function ccY1(): void {
  assign(TARGET_Y, BOX_Y1);
  calculateY();
  faceIf(TARGET_X, BOX_X0, BOX_X1, TARGET_Z, BOX_Z0, BOX_Z1, T_TOUCH_Y_PLUS);
}
function ccZ0(): void {
  assign(TARGET_Z, BOX_Z0);
  calculateZ();
  faceIf(TARGET_X, BOX_X0, BOX_X1, TARGET_Y, BOX_Y0, BOX_Y1, T_TOUCH_Z_MINUS);
}
function ccZ1(): void {
  assign(TARGET_Z, BOX_Z1);
  calculateZ();
  faceIf(TARGET_X, BOX_X0, BOX_X1, TARGET_Y, BOX_Y0, BOX_Y1, T_TOUCH_Z_PLUS);
}

export function complexCube(): void {
  const notEdge = `@e[tag=${T_TOUCH_CUBE_EDGE}]`;
  execute()
    .unlessEntity(notEdge)
    .ifRaw(`score @s ${VX} matches 1..`)
    .ifRaw(`score ${BLOCK_X} ${SYS} <= ${BOX_X0} ${SYS}`)
    .run(ccX0);
  execute()
    .unlessEntity(notEdge)
    .ifRaw(`score @s ${VX} matches ..-1`)
    .ifRaw(`score ${BLOCK_X} ${SYS} >= ${BOX_X1} ${SYS}`)
    .run(ccX1);
  execute()
    .unlessEntity(notEdge)
    .ifRaw(`score @s ${VY} matches 1..`)
    .ifRaw(`score ${BLOCK_Y} ${SYS} <= ${BOX_Y0} ${SYS}`)
    .run(ccY0);
  execute()
    .unlessEntity(notEdge)
    .ifRaw(`score @s ${VY} matches ..-1`)
    .ifRaw(`score ${BLOCK_Y} ${SYS} >= ${BOX_Y1} ${SYS}`)
    .run(ccY1);
  execute()
    .unlessEntity(notEdge)
    .ifRaw(`score @s ${VZ} matches 1..`)
    .ifRaw(`score ${BLOCK_Z} ${SYS} <= ${BOX_Z0} ${SYS}`)
    .run(ccZ0);
  execute()
    .unlessEntity(notEdge)
    .ifRaw(`score @s ${VZ} matches ..-1`)
    .ifRaw(`score ${BLOCK_Z} ${SYS} >= ${BOX_Z1} ${SYS}`)
    .run(ccZ1);
  tag(notEdge, "remove", T_TOUCH_CUBE_EDGE);
}

export function complexConvert(): void {
  execute()
    .at("@s")
    .run(() =>
      tag(
        `@e[type=area_effect_cloud,tag=${T_TOUCH_MARK},sort=nearest,limit=1]`,
        "add",
        T_TEMP,
      ),
    );

  execute()
    .ifEntity(
      `@e[type=area_effect_cloud,tag=${T_TEMP},tag=${T_TOUCH_X_PLUS},limit=1]`,
    )
    .run(() => tag("@s", "add", T_TOUCH_X_PLUS));
  execute()
    .ifEntity(
      `@e[type=area_effect_cloud,tag=${T_TEMP},tag=${T_TOUCH_X_MINUS},limit=1]`,
    )
    .run(() => tag("@s", "add", T_TOUCH_X_MINUS));
  execute()
    .ifEntity(
      `@e[type=area_effect_cloud,tag=${T_TEMP},tag=${T_TOUCH_Y_PLUS},limit=1]`,
    )
    .run(() => tag("@s", "add", T_TOUCH_Y_PLUS));
  execute()
    .ifEntity(
      `@e[type=area_effect_cloud,tag=${T_TEMP},tag=${T_TOUCH_Y_MINUS},limit=1]`,
    )
    .run(() => tag("@s", "add", T_TOUCH_Y_MINUS));
  execute()
    .ifEntity(
      `@e[type=area_effect_cloud,tag=${T_TEMP},tag=${T_TOUCH_Z_PLUS},limit=1]`,
    )
    .run(() => tag("@s", "add", T_TOUCH_Z_PLUS));
  execute()
    .ifEntity(
      `@e[type=area_effect_cloud,tag=${T_TEMP},tag=${T_TOUCH_Z_MINUS},limit=1]`,
    )
    .run(() => tag("@s", "add", T_TOUCH_Z_MINUS));

  const tmpMarker = `@e[type=area_effect_cloud,tag=${T_TEMP},limit=1]`;
  execute()
    .storeResult(`score ${TARGET_X} ${SYS}`)
    .run(() => data.entity.get(tmpMarker, "Pos[0]", 1000));
  execute()
    .storeResult(`score ${TARGET_Y} ${SYS}`)
    .run(() => data.entity.get(tmpMarker, "Pos[1]", 1000));
  execute()
    .storeResult(`score ${TARGET_Z} ${SYS}`)
    .run(() => data.entity.get(tmpMarker, "Pos[2]", 1000));

  assign(TMP_X, TARGET_X);
  assign(TMP_Y, TARGET_Y);
  assign(TMP_Z, TARGET_Z);
  op(TARGET_X, "%=", "#1000");
  op(TARGET_Y, "%=", "#1000");
  op(TARGET_Z, "%=", "#1000");
  op(TMP_X, "-=", "#1000");
  op(TMP_Y, "-=", "#1000");
  op(TMP_Z, "-=", "#1000");
  execute()
    .ifRaw(`score ${TMP_X} ${SYS} >= ${BLOCK_CORNER_X} ${SYS}`)
    .run(() => set(TARGET_X, 1000));
  execute()
    .ifRaw(`score ${TMP_Y} ${SYS} >= ${BLOCK_CORNER_Y} ${SYS}`)
    .run(() => set(TARGET_Y, 1000));
  execute()
    .ifRaw(`score ${TMP_Z} ${SYS} >= ${BLOCK_CORNER_Z} ${SYS}`)
    .run(() => set(TARGET_Z, 1000));

  kill(`@e[type=area_effect_cloud,tag=${T_TOUCH_MARK}]`);
}
