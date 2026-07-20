import { execute, summon, tag, kill, tp } from "@mc-compiler/stdlib";
import { scoreboard } from "@mc-compiler/stdlib";
import {
  SYS,
  DETECT_ENTITY,
  TOTAL_BEFORE_COLLISION,
  STEPS,
  TOTAL_X,
  TOTAL_Y,
  TOTAL_Z,
  START_X,
  START_Y,
  START_Z,
  TARGET_X,
  TARGET_Y,
  TARGET_Z,
  BLOCK_X,
  BLOCK_Y,
  BLOCK_Z,
  BLOCK_CORNER_X,
  BLOCK_CORNER_Y,
  BLOCK_CORNER_Z,
  TEMP_X,
  TEMP_Y,
  TEMP_Z,
  T_IGNORE,
  T_TOUCH_ENTITY,
  T_TARGET_ENTITY,
  T_ENTITY_BULLET,
  T_TARGET,
  T_ENTITY_TARGETED,
  T_BLOCK_START,
  T_BLOCK_END,
  T_BLOCK_MARKER,
  T_TMP,
  TAG_IGNORE_ENTITY,
} from "../sys/sys";
import { assign, op } from "../sys/score";

function storeTempPos(): void {
  execute()
    .storeResult("entity @s Pos[0] double 0.001")
    .run(() => scoreboard.players.get(TEMP_X, SYS));
  execute()
    .storeResult("entity @s Pos[1] double 0.001")
    .run(() => scoreboard.players.get(TEMP_Y, SYS));
  execute()
    .storeResult("entity @s Pos[2] double 0.001")
    .run(() => scoreboard.players.get(TEMP_Z, SYS));
}

function blockEndTotal(): void {
  assign(TEMP_X, TOTAL_X);
  assign(TEMP_Y, TOTAL_Y);
  assign(TEMP_Z, TOTAL_Z);
  op(TEMP_X, "+=", START_X);
  op(TEMP_Y, "+=", START_Y);
  op(TEMP_Z, "+=", START_Z);
  storeTempPos();
}

function blockEndCollision(): void {
  assign(TEMP_X, TARGET_X);
  assign(TEMP_Y, TARGET_Y);
  assign(TEMP_Z, TARGET_Z);
  op(TEMP_X, "+=", BLOCK_CORNER_X);
  op(TEMP_Y, "+=", BLOCK_CORNER_Y);
  op(TEMP_Z, "+=", BLOCK_CORNER_Z);
  storeTempPos();
}

function blockEndPostSummon(): void {
  tag("@s", "add", T_IGNORE);
  tag("@s", "add", T_BLOCK_END);
  tag("@s", "add", T_BLOCK_MARKER);
  execute()
    .ifRaw(`score ${TOTAL_BEFORE_COLLISION} ${SYS} matches 1`)
    .run(blockEndTotal);
  execute()
    .ifRaw(`score ${TOTAL_BEFORE_COLLISION} ${SYS} matches 0`)
    .run(blockEndCollision);
}

function blockStartPostSummon(): void {
  tag("@s", "add", T_IGNORE);
  tag("@s", "add", T_BLOCK_START);
  tag("@s", "add", T_BLOCK_MARKER);
  assign(TEMP_X, BLOCK_X);
  assign(TEMP_Y, BLOCK_Y);
  assign(TEMP_Z, BLOCK_Z);
  op(TEMP_X, "+=", BLOCK_CORNER_X);
  op(TEMP_Y, "+=", BLOCK_CORNER_Y);
  op(TEMP_Z, "+=", BLOCK_CORNER_Z);
  storeTempPos();
  execute()
    .at("@s")
    .run(() =>
      tp(
        "@s",
        `~ ~ ~ facing entity @n[type=area_effect_cloud,tag=${T_BLOCK_END}]`,
      ),
    );
}

export function entityLoop(): void {
  execute()
    .ifRaw(`score ${DETECT_ENTITY} ${SYS} matches 1`)
    .positioned("~-.05 ~-.05 ~-.05")
    .as(`@e[type=!${TAG_IGNORE_ENTITY},tag=!${T_IGNORE},dx=0]`)
    .positioned("~-.9 ~-.9 ~-.9")
    .run(() => tag("@s[dx=0]", "add", T_TARGET_ENTITY));
  execute()
    .ifRaw(`score ${DETECT_ENTITY} ${SYS} matches 2`)
    .positioned("~-.05 ~-.05 ~-.05")
    .as(`@e[tag=${T_TARGET},tag=!${T_IGNORE},dx=0]`)
    .positioned("~-.9 ~-.9 ~-.9")
    .run(() => tag("@s[dx=0]", "add", T_TARGET_ENTITY));

  scoreboard.players.add(STEPS, SYS, 1);
  execute()
    .ifRaw(`score ${STEPS} ${SYS} matches ..3`)
    .unlessEntity(`@e[tag=${T_BLOCK_END},limit=1,distance=..0.334]`)
    .positioned("^ ^ ^.334")
    .run(entityLoop);
}

function notBullet(): void {
  tag(`@e[tag=${T_TARGET_ENTITY},sort=nearest,limit=1]`, "add", T_TMP);
  tag(`@e[tag=${T_TARGET_ENTITY},tag=!${T_TMP}]`, "remove", T_TARGET_ENTITY);
  tag(`@e[tag=${T_TARGET_ENTITY},sort=nearest,limit=1]`, "remove", T_TMP);
}

export function entityCollision(): void {
  execute().raw("summon area_effect_cloud").run(blockEndPostSummon);
  execute().raw("summon area_effect_cloud").run(blockStartPostSummon);

  scoreboard.players.set(STEPS, SYS, 0);
  execute()
    .as(`@e[type=area_effect_cloud,tag=${T_BLOCK_START},limit=1]`)
    .at("@s")
    .run(entityLoop);

  execute()
    .ifEntity(`@e[tag=${T_TARGET_ENTITY},limit=1]`)
    .ifEntity(`@s[tag=!${T_ENTITY_BULLET}]`)
    .run(notBullet);
  execute()
    .ifEntity(`@e[tag=${T_TARGET_ENTITY},limit=1]`)
    .run(() => tag("@s", "add", T_TOUCH_ENTITY));

  kill(`@e[type=area_effect_cloud,tag=${T_BLOCK_MARKER}]`);
}

export function entityCollisionMain(): void {
  execute()
    .ifEntity(`@s[tag=!${T_ENTITY_TARGETED}]`)
    .ifEntity(
      `@e[type=!${TAG_IGNORE_ENTITY},tag=!${T_IGNORE},tag=!${T_TARGET_ENTITY},dx=0,limit=1]`,
    )
    .run(entityCollision);
  execute()
    .ifEntity(`@s[tag=${T_ENTITY_TARGETED}]`)
    .ifEntity(
      `@e[tag=${T_TARGET},tag=!${T_IGNORE},tag=!${T_TARGET_ENTITY},dx=0,limit=1]`,
    )
    .run(entityCollision);
}
