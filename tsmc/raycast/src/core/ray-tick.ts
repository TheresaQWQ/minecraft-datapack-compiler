import { execute, tag, summon, kill, data } from "@mc-compiler/stdlib";
import {
  SYS,
  VX,
  VY,
  VZ,
  TOTAL_X,
  TOTAL_Y,
  TOTAL_Z,
  ABS_TOTAL_X,
  ABS_TOTAL_Y,
  ABS_TOTAL_Z,
  TRAVELED_X,
  TRAVELED_Y,
  TRAVELED_Z,
  START_X,
  START_Y,
  START_Z,
  BLOCK_X,
  BLOCK_Y,
  BLOCK_Z,
  BLOCK_CORNER_X,
  BLOCK_CORNER_Y,
  BLOCK_CORNER_Z,
  TARGET_X,
  TARGET_Y,
  TARGET_Z,
  DETECT_ENTITY,
  N_RECURSION,
  T_TOUCH_EDGE,
  T_TOUCH_EDGE_COMPLEX,
  T_TOUCH_X_PLUS,
  T_TOUCH_X_MINUS,
  T_TOUCH_Y_PLUS,
  T_TOUCH_Y_MINUS,
  T_TOUCH_Z_PLUS,
  T_TOUCH_Z_MINUS,
  T_TOUCH_ENTITY,
  T_TARGET_ENTITY,
  T_ENTITY,
  T_ENTITY_TARGETED,
  T_IGNORE,
  T_IGNORE_KEEP,
  T_NEW_POS,
} from "../sys/sys";
import { set, assign, assignFrom, op } from "../sys/score";
import { recurse } from "./recurse";

function storeStartFromPos(holder: string, index: number): void {
  execute()
    .storeResult(`score ${holder} ${SYS}`)
    .run(() => data.entity.get("@s", `Pos[${index}]`, 1000));
}

export function rayTick(): void {
  tag(`@s[tag=${T_TOUCH_EDGE}]`, "remove", T_TOUCH_EDGE);
  tag(`@s[tag=${T_TOUCH_EDGE_COMPLEX}]`, "remove", T_TOUCH_EDGE_COMPLEX);
  tag(`@s[tag=${T_TOUCH_X_PLUS}]`, "remove", T_TOUCH_X_PLUS);
  tag(`@s[tag=${T_TOUCH_X_MINUS}]`, "remove", T_TOUCH_X_MINUS);
  tag(`@s[tag=${T_TOUCH_Y_PLUS}]`, "remove", T_TOUCH_Y_PLUS);
  tag(`@s[tag=${T_TOUCH_Y_MINUS}]`, "remove", T_TOUCH_Y_MINUS);
  tag(`@s[tag=${T_TOUCH_Z_PLUS}]`, "remove", T_TOUCH_Z_PLUS);
  tag(`@s[tag=${T_TOUCH_Z_MINUS}]`, "remove", T_TOUCH_Z_MINUS);
  tag(`@s[tag=${T_TOUCH_ENTITY}]`, "remove", T_TOUCH_ENTITY);
  tag(`@e[tag=${T_TARGET_ENTITY}]`, "remove", T_TARGET_ENTITY);

  assignFrom(TOTAL_X, "@s", VX);
  assignFrom(TOTAL_Y, "@s", VY);
  assignFrom(TOTAL_Z, "@s", VZ);
  assignFrom(ABS_TOTAL_X, "@s", VX);
  assignFrom(ABS_TOTAL_Y, "@s", VY);
  assignFrom(ABS_TOTAL_Z, "@s", VZ);
  execute()
    .ifRaw(`score ${ABS_TOTAL_X} ${SYS} matches ..-1`)
    .run(() => op(ABS_TOTAL_X, "*=", "#-1"));
  execute()
    .ifRaw(`score ${ABS_TOTAL_Y} ${SYS} matches ..-1`)
    .run(() => op(ABS_TOTAL_Y, "*=", "#-1"));
  execute()
    .ifRaw(`score ${ABS_TOTAL_Z} ${SYS} matches ..-1`)
    .run(() => op(ABS_TOTAL_Z, "*=", "#-1"));

  set(TRAVELED_X, 0);
  set(TRAVELED_Y, 0);
  set(TRAVELED_Z, 0);

  storeStartFromPos(START_X, 0);
  storeStartFromPos(START_Y, 1);
  storeStartFromPos(START_Z, 2);
  assign(BLOCK_X, START_X);
  assign(BLOCK_Y, START_Y);
  assign(BLOCK_Z, START_Z);
  assign(BLOCK_CORNER_X, START_X);
  assign(BLOCK_CORNER_Y, START_Y);
  assign(BLOCK_CORNER_Z, START_Z);
  op(BLOCK_X, "%=", "#1000");
  op(BLOCK_Y, "%=", "#1000");
  op(BLOCK_Z, "%=", "#1000");
  op(BLOCK_CORNER_X, "-=", BLOCK_X);
  op(BLOCK_CORNER_Y, "-=", BLOCK_Y);
  op(BLOCK_CORNER_Z, "-=", BLOCK_Z);
  execute()
    .ifRaw(`score ${BLOCK_X} ${SYS} matches 999`)
    .run(() => set(BLOCK_X, 1000));
  execute()
    .ifRaw(`score ${BLOCK_Y} ${SYS} matches 999`)
    .run(() => set(BLOCK_Y, 1000));
  execute()
    .ifRaw(`score ${BLOCK_Z} ${SYS} matches 999`)
    .run(() => set(BLOCK_Z, 1000));

  set(TARGET_X, 0);
  set(TARGET_Y, 0);
  set(TARGET_Z, 0);

  set(DETECT_ENTITY, 0);
  execute()
    .ifEntity(`@s[tag=${T_ENTITY}]`)
    .run(() => set(DETECT_ENTITY, 1));
  execute()
    .ifEntity(`@s[tag=${T_ENTITY_TARGETED}]`)
    .run(() => set(DETECT_ENTITY, 2));

  execute()
    .at("@s")
    .run(() => summon("marker", "~ ~ ~", { Tags: [T_NEW_POS] }));
  set(N_RECURSION, 0);
  tag(`@s[tag=${T_IGNORE}]`, "add", T_IGNORE_KEEP);
  tag("@s", "add", T_IGNORE);

  execute().at("@s").run(recurse);

  kill(`@e[type=marker,tag=${T_NEW_POS},limit=1]`);
  tag(`@s[tag=!${T_IGNORE_KEEP}]`, "remove", T_IGNORE);
  tag("@s", "remove", T_IGNORE_KEEP);
}
