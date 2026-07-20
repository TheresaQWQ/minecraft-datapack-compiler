import { scoreboard, execute } from "@mc-compiler/stdlib";
import { SYS } from "./sys";

export function set(holder: string, value: number): void {
  scoreboard.players.set(holder, SYS, value);
}

export function add(holder: string, value: number): void {
  scoreboard.players.add(holder, SYS, value);
}

export function remove(holder: string, value: number): void {
  scoreboard.players.remove(holder, SYS, value);
}

export function assign(dst: string, src: string): void {
  scoreboard.players.operation(dst, SYS, "=", src, SYS);
}

export function op(
  dst: string,
  operator: "=" | "+=" | "-=" | "*=" | "/=" | "%=" | "><" | "<" | ">",
  src: string,
): void {
  scoreboard.players.operation(dst, SYS, operator, src, SYS);
}

export function assignFrom(
  dst: string,
  src: string,
  srcObjective: string,
): void {
  scoreboard.players.operation(dst, SYS, "=", src, srcObjective);
}

export function storePos(hx: string, hy: string, hz: string): void {
  execute()
    .storeResult("entity @s Pos[0] double 0.001")
    .run(() => scoreboard.players.get(hx, SYS));
  execute()
    .storeResult("entity @s Pos[1] double 0.001")
    .run(() => scoreboard.players.get(hy, SYS));
  execute()
    .storeResult("entity @s Pos[2] double 0.001")
    .run(() => scoreboard.players.get(hz, SYS));
}
