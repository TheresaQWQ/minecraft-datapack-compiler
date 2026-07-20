export type TextComponent =
  string | number | boolean | TextComponent[] | { [key: string]: unknown };

export type CompareOperator =
  "===" | "==" | "!==" | "!=" | ">" | ">=" | "<" | "<=";

export interface ConditionClause {
  positive: string;
  negative: string;
}

export type ResourceCategory =
  | "function"
  | "loot_table"
  | "predicate"
  | "advancement"
  | "recipe"
  | "item_modifier"
  | "enchantment"
  | "damage_type"
  | "dialog"
  | "tags/function"
  | "tags/block"
  | "tags/item"
  | "tags/entity_type"
  | "tags/fluid"
  | "tags/game_event"
  | "texture"
  | "sound"
  | "font"
  | "model"
  | "blockstate"
  | "item_model";

export interface ResourceLocation {
  dir: string;
}

export interface VersionProfile {
  readonly format: string;
  readonly minecraft: readonly string[];
  readonly functionDir: string;
  readonly functionTagDir: string;
  packMetaPackFields(): Record<string, unknown>;

  resourceDir(category: ResourceCategory): string | undefined;
  assetDir(category: ResourceCategory): string | undefined;

  serializeComponent(component: TextComponent): string;
  tellraw(selector: string, component: TextComponent): string;
  createObjective(objective: string): string;
  setNumberVar(holder: string, objective: string, value: number): string;
  addNumberVar(holder: string, objective: string, delta: number): string;
  operationNumberVar(
    target: string,
    objective: string,
    op: "=" | "+=" | "-=" | "*=" | "/=" | "%=",
    source: string,
    sourceObjective: string,
  ): string;
  setStringVar(
    storage: string,
    path: string,
    value: string | boolean | null,
  ): string | undefined;
  dataValueCondition(
    storage: string,
    path: string,
    value: string | boolean | null,
  ): ConditionClause;
  scoreCondition(
    holder: string,
    objective: string,
    op: CompareOperator,
    value: number,
  ): ConditionClause | undefined;
  scoreCompare(
    left: string,
    leftObjective: string,
    op: CompareOperator,
    right: string,
    rightObjective: string,
  ): ConditionClause | undefined;
  executeRun(clause: string, command: string): string;
  executeRunFunction(clause: string, functionId: string): string;
  executeAs(selector: string): string;
  executeAt(selector: string): string;
  executePositioned(position: string): string;
  executeIfBlock(pos: string, block: string, negate: boolean): string;
  executeIfEntity(selector: string, negate: boolean): string;
  scoreboardObjectiveAdd(
    objective: string,
    criteria: string,
    displayName?: string,
  ): string;
  scoreboardObjectiveRemove(objective: string): string;
  scoreboardPlayersReset(target: string, objective?: string): string;
  dataTargetSpec(kind: DataTargetKind, id: string): string | undefined;
  dataGet(targetSpec: string, path?: string, scale?: number): string;
  dataMerge(targetSpec: string, nbt: string): string;
  dataRemove(targetSpec: string, path: string): string;
  dataModifySetValue(targetSpec: string, path: string, value: string): string;

  pushStackFrame(storage: string, listPath: string): string | undefined;
  popStackFrame(storage: string, listPath: string): string | undefined;
  saveScoreToStackFrame(
    storage: string,
    listPath: string,
    field: string,
    holder: string,
    objective: string,
  ): string | undefined;
  restoreScoreFromStackFrame(
    holder: string,
    objective: string,
    storage: string,
    listPath: string,
    field: string,
  ): string | undefined;
  saveStorageToStackFrame(
    storage: string,
    listPath: string,
    field: string,
    path: string,
  ): string | undefined;
  restoreStorageFromStackFrame(
    storage: string,
    path: string,
    listPath: string,
    field: string,
  ): string | undefined;
  copyStorage(storage: string, dst: string, src: string): string | undefined;
}

export type DataTargetKind = "storage" | "entity" | "block";
