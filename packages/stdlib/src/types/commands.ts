import type * as base from "./base/index.js";

/**
 * `direct_run`: directly executes a Minecraft command string.
 *
 * Use only when stdlib does not provide a typed wrapper; the command string is passed through verbatim to the generated .mcfunction.
 *
 * @example
 * direct_run("say Hello world");
 */
export function __tsmc__direct_run(cmd: string): unknown {
  void cmd;
  return undefined;
}

/**
 * `tellraw <selector> <message>`: displays raw text to the target.
 *
 * @param message Text component (literal object / string / array).
 * @param selector Target selector; must be a string literal, defaults to `"@a"` when omitted.
 * @example
 * tellraw({ text: "Hello", color: "green" }, "@a");
 * tellraw(["Score: ", { score: { name: "#s", objective: "kills" } }], "@s");
 */
export function __tsmc__tellraw(
  message: base.TextComponent,
  selector?: string,
): void {
  void message;
  void selector;
}

/**
 * execute chain builder: append sub-commands in a chain, then end with `.run(callback)`.
 *
 * Sub-command arguments must be string literals (selectors / coordinates); `if`/`unless` accept boolean comparison expressions.
 * Unsupported forms will error at compile time.
 *
 * @example
 * execute().as("@a").at("@s").if(score > 3).run(() => {
 *   tellraw({ text: "hi" }, "@s");
 * });
 */
export function __tsmc__execute(): ExecuteBuilder {
  const builder: ExecuteBuilder = {
    as: () => builder,
    at: () => builder,
    positioned: () => builder,
    if: () => builder,
    unless: () => builder,
    ifBlock: () => builder,
    unlessBlock: () => builder,
    ifEntity: () => builder,
    unlessEntity: () => builder,
    ifRaw: () => builder,
    unlessRaw: () => builder,
    raw: () => builder,
    storeResult: () => builder,
    storeSuccess: () => builder,
    run: () => undefined,
  };
  return builder;
}

/**
 * Typed scoreboard commands.
 *
 * All arguments must be literals (compile-time foldable), otherwise an error is reported.
 *
 * @example
 * scoreboard.objectives.add("kills", "playerKillCount", "Kills");
 * scoreboard.players.set("#total", "kills", 0);
 * scoreboard.players.operation("#a", "kills", "+=", "#b", "kills");
 */
export const __tsmc__scoreboard: Scoreboard = {
  objectives: {
    add: () => undefined,
    remove: () => undefined,
  },
  players: {
    get: () => undefined,
    set: () => undefined,
    add: () => undefined,
    remove: () => undefined,
    reset: () => undefined,
    operation: () => undefined,
  },
};

/**
 * Typed data commands.
 *
 * Target ids / selectors / coordinates and paths must be string literals; `merge`/`set` values must be
 * compile-time foldable static JSON. `storage` is unavailable on old versions (1.13/1.14) without data storage.
 *
 * @example
 * data.storage.merge("pack:state", { score: 0 });
 * data.storage.set("pack:state", "score", 5);
 * data.entity.get("@s", "Health");
 * data.block.remove("~ ~ ~", "Items[0]");
 */
export const __tsmc__data: Data = {
  storage: makeDataTarget(),
  entity: makeDataTarget(),
  block: makeDataTarget(),
};

/** Constructs a data target placeholder object. */
function makeDataTarget(): DataTarget {
  return {
    get: () => undefined,
    merge: () => undefined,
    remove: () => undefined,
    set: () => undefined,
  };
}

/**
 * `summon <entity> [<pos>] [<nbt>]`: summons an entity.
 *
 * @param entity Entity id, as a string literal.
 * @param pos Spawn coordinates, as a string literal (e.g. `"~ ~ ~"`).
 * @param nbt Static NBT object (compile-time foldable).
 * @example
 * summon("minecraft:zombie", "~ ~ ~", { PersistenceRequired: true });
 */
export function __tsmc__summon(
  entity: string,
  pos?: string,
  nbt?: object,
): void {
  void entity;
  void pos;
  void nbt;
}

/**
 * `tp <destination>` or `tp <target> <destination>`: teleports entities.
 *
 * @example
 * tp("@s", "@e[tag=home,limit=1]");
 * tp("~ ~ 10");
 */
export function __tsmc__tp(destination: string): void;
export function __tsmc__tp(target: string, destination: string): void;
export function __tsmc__tp(a: string, b?: string): void {
  void a;
  void b;
}

/**
 * `teleport <destination>` or `teleport <target> <destination>`: teleports entities (same as `tp`, but preserves rotation interpolation).
 *
 * @example
 * teleport("@a", "0 100 0");
 */
export function __tsmc__teleport(destination: string): void;
export function __tsmc__teleport(target: string, destination: string): void;
export function __tsmc__teleport(a: string, b?: string): void {
  void a;
  void b;
}

/**
 * `give <target> <item> [<count>]`: gives items.
 *
 * @example
 * give("@s", "minecraft:diamond", 64);
 */
export function __tsmc__give(
  target: string,
  item: string,
  count?: number,
): void {
  void target;
  void item;
  void count;
}

/**
 * `clear [<target>] [<item>] [<count>]`: clears items.
 *
 * @example
 * clear("@s", "minecraft:stone", 32);
 */
export function __tsmc__clear(
  target?: string,
  item?: string,
  count?: number,
): void {
  void target;
  void item;
  void count;
}

/**
 * `setblock <pos> <block> [<mode>]`: places a block.
 *
 * @param mode `"replace"` | `"keep"` | `"destroy"`; defaults to `"replace"`.
 * @example
 * setblock("~ ~ ~", "minecraft:stone", "keep");
 */
export function __tsmc__setblock(
  pos: string,
  block: string,
  mode?: string,
): void {
  void pos;
  void block;
  void mode;
}

/**
 * `tag <target> add/remove <name>`: adds or removes an entity tag.
 *
 * @param action `"add"` or `"remove"`.
 * @example
 * tag("@e", "add", "marked");
 * tag("@e[tag=marked]", "remove", "marked");
 */
export function __tsmc__tag(
  target: string,
  action: "add" | "remove",
  name: string,
): void {
  void target;
  void action;
  void name;
}

/**
 * `kill [<target>]`: kills entities; when target is omitted, kills the executor `@s`.
 *
 * @example
 * kill("@e[type=minecraft:zombie]");
 */
export function __tsmc__kill(target?: string): void {
  void target;
}

/**
 * `fill <from> <to> <block> [<mode>]`: fills a region.
 *
 * @example
 * fill("0 0 0", "5 5 5", "minecraft:stone", "replace");
 */
export function __tsmc__fill(
  from: string,
  to: string,
  block: string,
  mode?: string,
): void {
  void from;
  void to;
  void block;
  void mode;
}

/**
 * `particle <name> [<pos>]`: plays a particle effect.
 *
 * @example
 * particle("minecraft:flame", "~ ~1 ~");
 */
export function __tsmc__particle(name: string, pos?: string): void {
  void name;
  void pos;
}

/**
 * `playsound <sound> <source> <target> [<pos>]`: plays a sound.
 *
 * @param source Sound category (`"master"`/`"music"`/`"ambient"`...).
 * @example
 * playsound("minecraft:entity.zombie.hurt", "master", "@a", "~ ~ ~");
 */
export function __tsmc__playsound(
  sound: string,
  source: string,
  target: string,
  pos?: string,
): void {
  void sound;
  void source;
  void target;
  void pos;
}

/**
 * `effect give <target> <effect> [<seconds>] [<amplifier>]`
 * or `effect clear <target> [<effect>]`: applies or clears status effects.
 *
 * @example
 * effect("give", "@s", "minecraft:speed", 30, 1);
 * effect("clear", "@s", "minecraft:poison");
 */
export function __tsmc__effect(
  action: "give",
  target: string,
  effect: string,
  seconds?: number,
  amplifier?: number,
): void;
export function __tsmc__effect(
  action: "clear",
  target: string,
  effect?: string,
): void;
export function __tsmc__effect(
  action: "give" | "clear",
  target: string,
  effect?: string,
  seconds?: number,
  amplifier?: number,
): void {
  void action;
  void target;
  void effect;
  void seconds;
  void amplifier;
}

export {
  __tsmc__direct_run as direct_run,
  __tsmc__tellraw as tellraw,
  __tsmc__execute as execute,
  __tsmc__scoreboard as scoreboard,
  __tsmc__data as data,
  __tsmc__summon as summon,
  __tsmc__tp as tp,
  __tsmc__teleport as teleport,
  __tsmc__give as give,
  __tsmc__clear as clear,
  __tsmc__setblock as setblock,
  __tsmc__tag as tag,
  __tsmc__kill as kill,
  __tsmc__fill as fill,
  __tsmc__particle as particle,
  __tsmc__playsound as playsound,
  __tsmc__effect as effect,
};

/** data command namespace (grouped by target kind). */
export interface Data {
  readonly storage: DataTarget;
  readonly entity: DataTarget;
  readonly block: DataTarget;
}

/** Operations on a particular data target kind (shared by `storage`/`entity`/`block`). */
export interface DataTarget {
  /** `data get <target> [<path>] [<scale>]`. */
  get(id: string, path?: string, scale?: number): void;
  /** `data merge <target> <nbt>`. */
  merge(id: string, nbt: object): void;
  /** `data remove <target> <path>`. */
  remove(id: string, path: string): void;
  /** `data modify <target> <path> set value <value>`. */
  set(id: string, path: string, value: unknown): void;
}

/** scoreboard command namespace. */
export interface Scoreboard {
  readonly objectives: ScoreboardObjectives;
  readonly players: ScoreboardPlayers;
}

/** `scoreboard objectives ...` sub-commands. */
export interface ScoreboardObjectives {
  /** `scoreboard objectives add <name> <criteria> [<displayName>]`. */
  add(name: string, criteria: string, displayName?: string): void;
  /** `scoreboard objectives remove <name>`. */
  remove(name: string): void;
}

/** scoreboard players operation operators. */
export type ScoreboardOperation =
  "=" | "+=" | "-=" | "*=" | "/=" | "%=" | "><" | "<" | ">";

/** `scoreboard players ...` sub-commands. */
export interface ScoreboardPlayers {
  /** `scoreboard players get <target> <objective>` (reads the score; usually used in execute store result run). */
  get(target: string, objective: string): void;
  /** `scoreboard players set <target> <objective> <value>`. */
  set(target: string, objective: string, value: number): void;
  /** `scoreboard players add <target> <objective> <value>`. */
  add(target: string, objective: string, value: number): void;
  /** `scoreboard players remove <target> <objective> <value>`. */
  remove(target: string, objective: string, value: number): void;
  /** `scoreboard players reset <target> [<objective>]`. */
  reset(target: string, objective?: string): void;
  /** `scoreboard players operation <target> <objective> <op> <source> <sourceObjective>`. */
  operation(
    target: string,
    objective: string,
    op: ScoreboardOperation,
    source: string,
    sourceObjective: string,
  ): void;
}

/** execute chain builder interface. Each sub-command returns itself to support chaining. */
export interface ExecuteBuilder {
  /** `as <selector>`: changes the command executor. */
  as(selector: string): ExecuteBuilder;
  /** `at <selector>`: changes the command execution position / orientation. */
  at(selector: string): ExecuteBuilder;
  /** `positioned <position>`: changes the command execution coordinates. */
  positioned(position: string): ExecuteBuilder;
  /** `if <condition>`: continues when the condition holds. */
  if(condition: boolean): ExecuteBuilder;
  /** `unless <condition>`: continues when the condition does not hold. */
  unless(condition: boolean): ExecuteBuilder;
  /** `if block <pos> <block>`: continues when the coordinates hold that block. */
  ifBlock(pos: string, block: string): ExecuteBuilder;
  /** `unless block <pos> <block>`: continues when the coordinates do not hold that block. */
  unlessBlock(pos: string, block: string): ExecuteBuilder;
  /** `if entity <selector>`: continues when the selector matches entities. */
  ifEntity(selector: string): ExecuteBuilder;
  /** `unless entity <selector>`: continues when the selector matches no entities. */
  unlessEntity(selector: string): ExecuteBuilder;
  /** `if <clause>`: appends a raw condition clause (e.g. `predicate ns:p`, `score ...`). */
  ifRaw(clause: string): ExecuteBuilder;
  /** `unless <clause>`: appends a negated raw condition clause. */
  unlessRaw(clause: string): ExecuteBuilder;
  /** Appends an arbitrary raw execute clause fragment (e.g. `rotated ~ ~`, `anchored eyes`, `align xyz`). */
  raw(clause: string): ExecuteBuilder;
  /**
   * `store result <target-spec>`: stores the `run` result value into the specified target.
   *
   * `spec` is the full target fragment after `store result` (passed through), for example:
   * - `"score #x sys"` → `execute store result score #x sys run <cmd>`
   * - `"entity @s Pos[0] double 0.001"` → stores into entity NBT
   * - `"storage ns:s path int 1"` → stores into storage
   */
  storeResult(spec: string): ExecuteBuilder;
  /** `store success <target-spec>`: stores the `run` success count (0/1) into the specified target. */
  storeSuccess(spec: string): ExecuteBuilder;
  /** `run`: uses the callback body as the command sequence to execute, ending the whole chain. */
  run(callback: () => void): void;
}
