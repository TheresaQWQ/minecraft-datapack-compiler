import type {
  CompareOperator,
  ConditionClause,
  DataTargetKind,
  ResourceCategory,
  TextComponent,
  VersionProfile,
} from "./profile.js";

export abstract class BaseProfile implements VersionProfile {
  abstract readonly format: string;
  abstract readonly minecraft: readonly string[];

  readonly functionDir: string = "function";
  readonly functionTagDir: string = "tags/function";

  packMetaPackFields(): Record<string, unknown> {
    const [major, minor] = this.parsePackFormat();
    if (major >= 88) {
      return { min_format: [major, minor], max_format: [major, minor] };
    }
    return { pack_format: major };
  }

    protected parsePackFormat(): [number, number] {
    const [majorRaw, minorRaw] = this.format.split(".");
    const major = Number.parseInt(majorRaw ?? "", 10);
    if (Number.isNaN(major)) {
      throw new Error(`Cannot parse pack_format: ${this.format}`);
    }
    const minor =
      minorRaw === undefined ? 0 : Number.parseInt(minorRaw, 10);
    if (Number.isNaN(minor)) {
      throw new Error(`Cannot parse pack_format minor version: ${this.format}`);
    }
    return [major, minor];
  }

  resourceDir(category: ResourceCategory): string | undefined {
    switch (category) {
      case "function":
        return this.functionDir;
      case "tags/function":
        return this.functionTagDir;
      case "loot_table":
        return "loot_table";
      case "predicate":
        return "predicate";
      case "advancement":
        return "advancement";
      case "recipe":
        return "recipe";
      case "item_modifier":
        return "item_modifier";
      case "enchantment":
        return "enchantment";
      case "damage_type":
        return "damage_type";
      case "dialog":
        return "dialog";
      case "tags/block":
        return "tags/block";
      case "tags/item":
        return "tags/item";
      case "tags/entity_type":
        return "tags/entity_type";
      case "tags/fluid":
        return "tags/fluid";
      case "tags/game_event":
        return "tags/game_event";
      default:
        return undefined;
    }
  }

  assetDir(category: ResourceCategory): string | undefined {
    switch (category) {
      case "texture":
        return "textures";
      case "sound":
        return "sounds";
      case "font":
        return "font";
      case "model":
        return "models";
      case "blockstate":
        return "blockstates";
      case "item_model":
        return "items";
      default:
        return undefined;
    }
  }

  serializeComponent(component: TextComponent): string {
    return JSON.stringify(component);
  }

  tellraw(selector: string, component: TextComponent): string {
    return `tellraw ${selector} ${this.serializeComponent(component)}`;
  }

  createObjective(objective: string): string {
    return `scoreboard objectives add ${objective} dummy`;
  }

  setNumberVar(holder: string, objective: string, value: number): string {
    return `scoreboard players set ${holder} ${objective} ${Math.trunc(value)}`;
  }

  addNumberVar(holder: string, objective: string, delta: number): string {
    const n = Math.trunc(delta);
    return n < 0
      ? `scoreboard players remove ${holder} ${objective} ${-n}`
      : `scoreboard players add ${holder} ${objective} ${n}`;
  }

  operationNumberVar(
    target: string,
    objective: string,
    op: "=" | "+=" | "-=" | "*=" | "/=" | "%=",
    source: string,
    sourceObjective: string,
  ): string {
    return `scoreboard players operation ${target} ${objective} ${op} ${source} ${sourceObjective}`;
  }

  setStringVar(
    storage: string,
    path: string,
    value: string | boolean | null,
  ): string | undefined {
    return `data modify storage ${storage} ${path} set value ${JSON.stringify(value)}`;
  }

  dataValueCondition(
    storage: string,
    path: string,
    value: string | boolean | null,
  ): ConditionClause {
    const match = `data storage ${storage} {${path}:${JSON.stringify(value)}}`;
    return { positive: `if ${match}`, negative: `unless ${match}` };
  }

  scoreCondition(
    holder: string,
    objective: string,
    op: CompareOperator,
    value: number,
  ): ConditionClause | undefined {
    const n = Math.trunc(value);
    const eq: ConditionClause = {
      positive: `if score ${holder} ${objective} matches ${n}`,
      negative: `unless score ${holder} ${objective} matches ${n}`,
    };
    switch (op) {
      case "===":
      case "==":
        return eq;
      case "!==":
      case "!=":
        return { positive: eq.negative, negative: eq.positive };
      case ">":
        return this.range(holder, objective, `${n + 1}..`, `..${n}`);
      case ">=":
        return this.range(holder, objective, `${n}..`, `..${n - 1}`);
      case "<":
        return this.range(holder, objective, `..${n - 1}`, `${n}..`);
      case "<=":
        return this.range(holder, objective, `..${n}`, `${n + 1}..`);
      default:
        return undefined;
    }
  }

  scoreCompare(
    left: string,
    leftObjective: string,
    op: CompareOperator,
    right: string,
    rightObjective: string,
  ): ConditionClause | undefined {
    const cmp = (o: string): string =>
      `score ${left} ${leftObjective} ${o} ${right} ${rightObjective}`;
    switch (op) {
      case "===":
      case "==":
        return { positive: `if ${cmp("=")}`, negative: `unless ${cmp("=")}` };
      case "!==":
      case "!=":
        return { positive: `unless ${cmp("=")}`, negative: `if ${cmp("=")}` };
      case ">":
        return { positive: `if ${cmp(">")}`, negative: `unless ${cmp(">")}` };
      case ">=":
        return { positive: `if ${cmp(">=")}`, negative: `unless ${cmp(">=")}` };
      case "<":
        return { positive: `if ${cmp("<")}`, negative: `unless ${cmp("<")}` };
      case "<=":
        return { positive: `if ${cmp("<=")}`, negative: `unless ${cmp("<=")}` };
      default:
        return undefined;
    }
  }

  executeRun(clause: string, command: string): string {
    return `execute ${clause} run ${command}`;
  }

  executeRunFunction(clause: string, functionId: string): string {
    return `execute ${clause} run function ${functionId}`;
  }

  executeAs(selector: string): string {
    return `as ${selector}`;
  }

  executeAt(selector: string): string {
    return `at ${selector}`;
  }

  executePositioned(position: string): string {
    return `positioned ${position}`;
  }

  executeIfBlock(pos: string, block: string, negate: boolean): string {
    return `${negate ? "unless" : "if"} block ${pos} ${block}`;
  }

  executeIfEntity(selector: string, negate: boolean): string {
    return `${negate ? "unless" : "if"} entity ${selector}`;
  }

  scoreboardObjectiveAdd(
    objective: string,
    criteria: string,
    displayName?: string,
  ): string {
    const base = `scoreboard objectives add ${objective} ${criteria}`;
    return displayName !== undefined ? `${base} ${displayName}` : base;
  }

  scoreboardObjectiveRemove(objective: string): string {
    return `scoreboard objectives remove ${objective}`;
  }

  scoreboardPlayersReset(target: string, objective?: string): string {
    return objective !== undefined
      ? `scoreboard players reset ${target} ${objective}`
      : `scoreboard players reset ${target}`;
  }

  dataTargetSpec(kind: DataTargetKind, id: string): string | undefined {
    return `${kind} ${id}`;
  }

  dataGet(targetSpec: string, path?: string, scale?: number): string {
    let cmd = `data get ${targetSpec}`;
    if (path !== undefined) cmd += ` ${path}`;
    if (scale !== undefined) cmd += ` ${scale}`;
    return cmd;
  }

  dataMerge(targetSpec: string, nbt: string): string {
    return `data merge ${targetSpec} ${nbt}`;
  }

  dataRemove(targetSpec: string, path: string): string {
    return `data remove ${targetSpec} ${path}`;
  }

  dataModifySetValue(targetSpec: string, path: string, value: string): string {
    return `data modify ${targetSpec} ${path} set value ${value}`;
  }

  pushStackFrame(storage: string, listPath: string): string | undefined {
    return `data modify storage ${storage} ${listPath} append value {}`;
  }

  popStackFrame(storage: string, listPath: string): string | undefined {
    return `data remove storage ${storage} ${listPath}[-1]`;
  }

  saveScoreToStackFrame(
    storage: string,
    listPath: string,
    field: string,
    holder: string,
    objective: string,
  ): string | undefined {
    return `execute store result storage ${storage} ${listPath}[-1].${field} int 1 run scoreboard players get ${holder} ${objective}`;
  }

  restoreScoreFromStackFrame(
    holder: string,
    objective: string,
    storage: string,
    listPath: string,
    field: string,
  ): string | undefined {
    return `execute store result score ${holder} ${objective} run data get storage ${storage} ${listPath}[-1].${field}`;
  }

  saveStorageToStackFrame(
    storage: string,
    listPath: string,
    field: string,
    path: string,
  ): string | undefined {
    return `data modify storage ${storage} ${listPath}[-1].${field} set from storage ${storage} ${path}`;
  }

  restoreStorageFromStackFrame(
    storage: string,
    path: string,
    listPath: string,
    field: string,
  ): string | undefined {
    return `data modify storage ${storage} ${path} set from storage ${storage} ${listPath}[-1].${field}`;
  }

  copyStorage(storage: string, dst: string, src: string): string | undefined {
    return `data modify storage ${storage} ${dst} set from storage ${storage} ${src}`;
  }

  protected range(
    holder: string,
    objective: string,
    positive: string,
    negative: string,
  ): ConditionClause {
    return {
      positive: `if score ${holder} ${objective} matches ${positive}`,
      negative: `if score ${holder} ${objective} matches ${negative}`,
    };
  }
}
