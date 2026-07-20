import { execute, tag, tp } from "@mc-compiler/stdlib";
import {
  SYS,
  N_RECURSION,
  RECURSION_LIMIT,
  RETURN,
  TOTAL_X,
  TOTAL_Y,
  TOTAL_Z,
  ABS_TOTAL_X,
  ABS_TOTAL_Y,
  ABS_TOTAL_Z,
  TRAVELED_X,
  TRAVELED_Y,
  TRAVELED_Z,
  ABS_TRAVELED_X,
  ABS_TRAVELED_Y,
  ABS_TRAVELED_Z,
  TARGET_X,
  TARGET_Y,
  TARGET_Z,
  TARGET_TEMP_X,
  TARGET_TEMP_Y,
  TARGET_TEMP_Z,
  BLOCK_X,
  BLOCK_Y,
  BLOCK_Z,
  BLOCK_CORNER_X,
  BLOCK_CORNER_Y,
  BLOCK_CORNER_Z,
  START_X,
  START_Y,
  START_Z,
  TOTAL_BEFORE_COLLISION,
  DETECT_ENTITY,
  T_TOUCH_EDGE,
  T_TOUCH_EDGE_COMPLEX,
  T_TOUCH_ENTITY,
  T_ENTITY_BULLET,
  T_NEW_POS,
  TAG_AIR_LIKE,
} from "../sys/sys";
import {
  set,
  add as addScore,
  remove as removeScore,
  assign,
  op,
  storePos,
} from "../sys/score";
import { blockCollision } from "../blocks/sort";
import { complexConvert } from "./complex-cube";
import { entityCollisionMain } from "../entity/entity-collision";
import { airMain } from "./air";

const MARKER_NEW_POS = `@e[type=marker,tag=${T_NEW_POS},limit=1]`;

function continueXPlus(): void {
  set(BLOCK_X, 0);
  addScore(BLOCK_CORNER_X, 1000);
  execute()
    .as(MARKER_NEW_POS)
    .at("@s")
    .run(() => tp("@s", "~1 ~ ~"));
}
function continueXMinus(): void {
  set(BLOCK_X, 1000);
  removeScore(BLOCK_CORNER_X, 1000);
  execute()
    .as(MARKER_NEW_POS)
    .at("@s")
    .run(() => tp("@s", "~-1 ~ ~"));
}
function continueYPlus(): void {
  set(BLOCK_Y, 0);
  addScore(BLOCK_CORNER_Y, 1000);
  execute()
    .as(MARKER_NEW_POS)
    .at("@s")
    .run(() => tp("@s", "~ ~1 ~"));
}
function continueYMinus(): void {
  set(BLOCK_Y, 1000);
  removeScore(BLOCK_CORNER_Y, 1000);
  execute()
    .as(MARKER_NEW_POS)
    .at("@s")
    .run(() => tp("@s", "~ ~-1 ~"));
}
function continueZPlus(): void {
  set(BLOCK_Z, 0);
  addScore(BLOCK_CORNER_Z, 1000);
  execute()
    .as(MARKER_NEW_POS)
    .at("@s")
    .run(() => tp("@s", "~ ~ ~1"));
}
function continueZMinus(): void {
  set(BLOCK_Z, 1000);
  removeScore(BLOCK_CORNER_Z, 1000);
  execute()
    .as(MARKER_NEW_POS)
    .at("@s")
    .run(() => tp("@s", "~ ~ ~-1"));
}

function nextBlock(): void {
  assign(BLOCK_X, TARGET_X);
  assign(BLOCK_Y, TARGET_Y);
  assign(BLOCK_Z, TARGET_Z);

  execute().ifRaw(`score ${TARGET_X} ${SYS} matches 1000`).run(continueXPlus);
  execute().ifRaw(`score ${TARGET_X} ${SYS} matches -1`).run(continueXMinus);
  execute().ifRaw(`score ${TARGET_Y} ${SYS} matches 1000`).run(continueYPlus);
  execute().ifRaw(`score ${TARGET_Y} ${SYS} matches -1`).run(continueYMinus);
  execute().ifRaw(`score ${TARGET_Z} ${SYS} matches 1000`).run(continueZPlus);
  execute().ifRaw(`score ${TARGET_Z} ${SYS} matches -1`).run(continueZMinus);

  execute().at(MARKER_NEW_POS).run(recurse);
}

function reachLimit(): void {
  tag("@s", "add", T_TOUCH_EDGE);
}

function hitEntity(): void {}

function reachTotal(): void {
  op(TOTAL_X, "+=", START_X);
  op(TOTAL_Y, "+=", START_Y);
  op(TOTAL_Z, "+=", START_Z);
  storePos(TOTAL_X, TOTAL_Y, TOTAL_Z);
  tag(`@s[tag=${T_TOUCH_EDGE}]`, "remove", T_TOUCH_EDGE);
}

function hitBlock(): void {
  assign(TARGET_TEMP_X, TARGET_X);
  assign(TARGET_TEMP_Y, TARGET_Y);
  assign(TARGET_TEMP_Z, TARGET_Z);
  op(TARGET_X, "+=", BLOCK_CORNER_X);
  op(TARGET_Y, "+=", BLOCK_CORNER_Y);
  op(TARGET_Z, "+=", BLOCK_CORNER_Z);
  storePos(TARGET_X, TARGET_Y, TARGET_Z);

  execute()
    .ifRaw(`score ${TARGET_TEMP_X} ${SYS} matches -1`)
    .at("@s")
    .run(() => tp("@s", "~0.0009 ~ ~ ~ ~"));
  execute()
    .ifRaw(`score ${TARGET_TEMP_Y} ${SYS} matches -1`)
    .at("@s")
    .run(() => tp("@s", "~ ~0.0009 ~ ~ ~"));
  execute()
    .ifRaw(`score ${TARGET_TEMP_Z} ${SYS} matches -1`)
    .at("@s")
    .run(() => tp("@s", "~ ~ ~0.0009 ~ ~"));
  execute()
    .ifEntity(`@s[tag=${T_TOUCH_EDGE}]`)
    .ifRaw(`score ${TARGET_TEMP_X} ${SYS} matches 1000`)
    .at("@s")
    .run(() => tp("@s", "~-0.00001 ~ ~ ~ ~"));
  execute()
    .ifEntity(`@s[tag=${T_TOUCH_EDGE}]`)
    .ifRaw(`score ${TARGET_TEMP_Y} ${SYS} matches 1000`)
    .at("@s")
    .run(() => tp("@s", "~ ~-0.00001 ~ ~ ~"));
  execute()
    .ifEntity(`@s[tag=${T_TOUCH_EDGE}]`)
    .ifRaw(`score ${TARGET_TEMP_Z} ${SYS} matches 1000`)
    .at("@s")
    .run(() => tp("@s", "~ ~ ~-0.00001 ~ ~"));
}

export function recurse(): void {
  addScore(N_RECURSION, 1);

  execute().unlessBlock("~ ~ ~", TAG_AIR_LIKE).run(blockCollision);
  execute().ifEntity(`@s[tag=!${T_TOUCH_EDGE}]`).run(airMain);
  execute().ifEntity(`@s[tag=${T_TOUCH_EDGE_COMPLEX}]`).run(complexConvert);

  op(TRAVELED_X, "+=", TARGET_X);
  op(TRAVELED_Y, "+=", TARGET_Y);
  op(TRAVELED_Z, "+=", TARGET_Z);
  op(TRAVELED_X, "-=", BLOCK_X);
  op(TRAVELED_Y, "-=", BLOCK_Y);
  op(TRAVELED_Z, "-=", BLOCK_Z);
  assign(ABS_TRAVELED_X, TRAVELED_X);
  assign(ABS_TRAVELED_Y, TRAVELED_Y);
  assign(ABS_TRAVELED_Z, TRAVELED_Z);
  execute()
    .ifRaw(`score ${ABS_TRAVELED_X} ${SYS} matches ..-1`)
    .run(() => op(ABS_TRAVELED_X, "*=", "#-1"));
  execute()
    .ifRaw(`score ${ABS_TRAVELED_Y} ${SYS} matches ..-1`)
    .run(() => op(ABS_TRAVELED_Y, "*=", "#-1"));
  execute()
    .ifRaw(`score ${ABS_TRAVELED_Z} ${SYS} matches ..-1`)
    .run(() => op(ABS_TRAVELED_Z, "*=", "#-1"));

  execute()
    .ifRaw(`score ${ABS_TOTAL_X} ${SYS} <= ${ABS_TRAVELED_X} ${SYS}`)
    .ifRaw(`score ${ABS_TOTAL_Y} ${SYS} <= ${ABS_TRAVELED_Y} ${SYS}`)
    .ifRaw(`score ${ABS_TOTAL_Z} ${SYS} <= ${ABS_TRAVELED_Z} ${SYS}`)
    .run(() => set(TOTAL_BEFORE_COLLISION, 1));
  execute()
    .ifRaw(`score ${ABS_TOTAL_X} ${SYS} >= ${ABS_TRAVELED_X} ${SYS}`)
    .ifRaw(`score ${ABS_TOTAL_Y} ${SYS} >= ${ABS_TRAVELED_Y} ${SYS}`)
    .ifRaw(`score ${ABS_TOTAL_Z} ${SYS} >= ${ABS_TRAVELED_Z} ${SYS}`)
    .run(() => set(TOTAL_BEFORE_COLLISION, 0));

  execute()
    .ifRaw(`score ${DETECT_ENTITY} ${SYS} matches 1..`)
    .raw("align xyz")
    .run(entityCollisionMain);

  set(RETURN, 0);
  execute()
    .ifRaw(`score ${N_RECURSION} ${SYS} > ${RECURSION_LIMIT} ${SYS}`)
    .run(() => {
      reachLimit();
      set(RETURN, 1);
    });
  execute()
    .ifRaw(`score ${RETURN} ${SYS} matches 0`)
    .ifEntity(`@s[tag=${T_TOUCH_ENTITY},tag=!${T_ENTITY_BULLET}]`)
    .run(() => {
      hitEntity();
      set(RETURN, 1);
    });
  execute()
    .ifRaw(`score ${RETURN} ${SYS} matches 0`)
    .ifRaw(`score ${TOTAL_BEFORE_COLLISION} ${SYS} matches 1`)
    .run(() => {
      reachTotal();
      set(RETURN, 1);
    });
  execute()
    .ifRaw(`score ${RETURN} ${SYS} matches 0`)
    .ifEntity(`@s[tag=${T_TOUCH_EDGE}]`)
    .run(() => {
      hitBlock();
      set(RETURN, 1);
    });
  execute().ifRaw(`score ${RETURN} ${SYS} matches 0`).run(nextBlock);
}
