import { scoreboard } from "@mc-compiler/stdlib";
import { SYS, VX, VY, VZ } from "../sys/sys";
import {
  TARGET_X,
  TARGET_Y,
  TARGET_Z,
  BLOCK_X,
  BLOCK_Y,
  BLOCK_Z,
} from "../sys/sys";
import { assign, op } from "../sys/score";

function mulVec(dst: string, vecObjective: string): void {
  scoreboard.players.operation(dst, SYS, "*=", "@s", vecObjective);
}
function divVec(dst: string, vecObjective: string): void {
  scoreboard.players.operation(dst, SYS, "/=", "@s", vecObjective);
}

export function calculateX(): void {
  assign(TARGET_Y, TARGET_X);
  op(TARGET_Y, "-=", BLOCK_X);
  mulVec(TARGET_Y, VY);
  divVec(TARGET_Y, VX);
  op(TARGET_Y, "+=", BLOCK_Y);
  assign(TARGET_Z, TARGET_X);
  op(TARGET_Z, "-=", BLOCK_X);
  mulVec(TARGET_Z, VZ);
  divVec(TARGET_Z, VX);
  op(TARGET_Z, "+=", BLOCK_Z);
}

export function calculateY(): void {
  assign(TARGET_X, TARGET_Y);
  op(TARGET_X, "-=", BLOCK_Y);
  mulVec(TARGET_X, VX);
  divVec(TARGET_X, VY);
  op(TARGET_X, "+=", BLOCK_X);
  assign(TARGET_Z, TARGET_Y);
  op(TARGET_Z, "-=", BLOCK_Y);
  mulVec(TARGET_Z, VZ);
  divVec(TARGET_Z, VY);
  op(TARGET_Z, "+=", BLOCK_Z);
}

export function calculateZ(): void {
  assign(TARGET_X, TARGET_Z);
  op(TARGET_X, "-=", BLOCK_Z);
  mulVec(TARGET_X, VX);
  divVec(TARGET_X, VZ);
  op(TARGET_X, "+=", BLOCK_X);
  assign(TARGET_Y, TARGET_Z);
  op(TARGET_Y, "-=", BLOCK_Z);
  mulVec(TARGET_Y, VY);
  divVec(TARGET_Y, VZ);
  op(TARGET_Y, "+=", BLOCK_Y);
}
