/** Resource id, of the form `"namespace:path"`. */
export type ResourceId = string;

/** Any JSON value (fallback type for resource definitions). */
export type Json =
  string | number | boolean | null | Json[] | { [key: string]: Json };

/** Object base class with an index signature: keeps strongly-typed fields while allowing extra vanilla fields. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Loot table definition (`data/<ns>/loot_table/`). */
export interface LootTable extends JsonObject {
  /** Loot context type, e.g. `"minecraft:block"`, `"minecraft:chest"`, `"minecraft:entity"`. */
  type?: LootContextType | string;
  pools?: LootPool[];
  functions?: LootFunction[];
}

/** Common loot context types (can be extended with arbitrary strings). */
export type LootContextType =
  | "minecraft:empty"
  | "minecraft:chest"
  | "minecraft:command"
  | "minecraft:selector"
  | "minecraft:fishing"
  | "minecraft:entity"
  | "minecraft:archaeology"
  | "minecraft:gift"
  | "minecraft:barter"
  | "minecraft:advancement_reward"
  | "minecraft:advancement_entity"
  | "minecraft:generic"
  | "minecraft:block";

export interface LootPool extends JsonObject {
  rolls?: number | JsonObject;
  bonus_rolls?: number | JsonObject;
  entries?: LootEntry[];
  conditions?: LootCondition[];
  functions?: LootFunction[];
}

/** Loot entry (`pools[].entries[]` of `data/<ns>/loot_table/`). */
export interface LootEntry extends JsonObject {
  /** Entry type, e.g. `"minecraft:item"`, `"minecraft:tag"`, `"minecraft:loot_table"`. */
  type: LootEntryType | string;
  /** Resource id for `item`/`loot_table`/`tag` types. */
  name?: string;
  /** Child entries for `alternatives`/`group`/`sequence`. */
  children?: LootEntry[];
  weight?: number;
  quality?: number;
  conditions?: LootCondition[];
  functions?: LootFunction[];
}

/** Common loot entry types. */
export type LootEntryType =
  | "minecraft:item"
  | "minecraft:tag"
  | "minecraft:loot_table"
  | "minecraft:dynamic"
  | "minecraft:empty"
  | "minecraft:group"
  | "minecraft:alternatives"
  | "minecraft:sequence";

/** Loot function (applied to dropped items, e.g. setting count or enchantments). */
export interface LootFunction extends JsonObject {
  /** Function type, e.g. `"minecraft:set_count"`, `"minecraft:enchant_randomly"`. */
  function: string;
  conditions?: LootCondition[];
}

/** Loot condition (predicate). */
export interface LootCondition extends JsonObject {
  /** Condition type, e.g. `"minecraft:random_chance"`, `"minecraft:match_tool"`. */
  condition: string;
}

/** Predicate definition (`data/<ns>/predicate/`). Either a single condition object or an array of conditions. */
export type Predicate = PredicateCondition | PredicateCondition[];

export interface PredicateCondition extends JsonObject {
  condition: string;
}

/** Item modifier definition (`data/<ns>/item_modifier/`). Either a single function object or an array. */
export type ItemModifier = ItemModifierFunction | ItemModifierFunction[];

export interface ItemModifierFunction extends JsonObject {
  function: string;
}

/** Advancement definition (`data/<ns>/advancement/`). */
export interface Advancement extends JsonObject {
  display?: AdvancementDisplay;
  parent?: string;
  criteria?: { [name: string]: AdvancementCriterion };
  requirements?: string[][];
  rewards?: AdvancementRewards;
}

/** Advancement display config (icon, title, background, etc.). */
export interface AdvancementDisplay extends JsonObject {
  icon?: { id: string; count?: number; components?: JsonObject; nbt?: string };
  title: Json;
  description: Json;
  /** Background texture path (only effective on root advancements), e.g. `"minecraft:textures/gui/advancements/backgrounds/adventure.png"`. */
  background?: string;
  /** Frame style. */
  frame?: "task" | "goal" | "challenge";
  show_toast?: boolean;
  announce_to_chat?: boolean;
  hidden?: boolean;
}

export interface AdvancementCriterion extends JsonObject {
  trigger: string;
  conditions?: JsonObject;
}

/** Advancement rewards. */
export interface AdvancementRewards extends JsonObject {
  experience?: number;
  loot?: string[];
  recipes?: string[];
  function?: string;
}

/** Recipe definition (`data/<ns>/recipe/`). */
export interface Recipe extends JsonObject {
  /** Recipe type, e.g. `"minecraft:crafting_shaped"`, `"minecraft:smelting"`. */
  type: RecipeType | string;
  /** Recipe book category (optional). */
  category?: string;
  group?: string;
}

/** Common recipe types. */
export type RecipeType =
  | "minecraft:crafting_shaped"
  | "minecraft:crafting_shapeless"
  | "minecraft:smelting"
  | "minecraft:blasting"
  | "minecraft:smoking"
  | "minecraft:campfire_cooking"
  | "minecraft:stonecutting"
  | "minecraft:smithing_transform"
  | "minecraft:smithing_trim"
  | "minecraft:crafting_special_armordye"
  | "minecraft:crafting_special_bookcloning";

/** Enchantment definition (`data/<ns>/enchantment/`, 1.21+). */
export interface Enchantment extends JsonObject {
  description?: Json;
  supported_items?: Json;
  weight?: number;
  max_level?: number;
}

/** Damage type definition (`data/<ns>/damage_type/`, 1.19.4+). */
export interface DamageType extends JsonObject {
  message_id?: string;
  exhaustion?: number;
  scaling?: string;
}

/** Dialog definition (`data/<ns>/dialog/`, 1.21.6+). */
export interface Dialog extends JsonObject {
  type: string;
}

/** Tag definition (`data/<ns>/tags/<kind>/`). */
export interface Tag extends JsonObject {
  /** When `true`, replaces the existing tag with the same id instead of appending. */
  replace?: boolean;
  /** Tag members: resource id strings or objects with optional flags. */
  values: (string | TagEntry)[];
}

export interface TagEntry extends JsonObject {
  id: string;
  required?: boolean;
}

/**
 * Datapack resource definition meta-primitives (placeholder implementations).
 *
 * Each `defineXxx(id, def)` is intercepted by the compiler at the AST layer and written to the
 * corresponding datapack directory; the runtime function body is never executed. The internal
 * real name carries a `__tsmc__` prefix for stable recognition after bundling; the clean name
 * is exported to consumers.
 */

/**
 * Defines a loot table: writes `data/<ns>/loot_table/<path>.json`.
 * @example
 * defineLootTable("pack:chests/dungeon", {
 *   type: "minecraft:chest",
 *   pools: [{ rolls: 1, entries: [{ type: "minecraft:item", name: "minecraft:diamond" }] }],
 * });
 */
export function __tsmc__defineLootTable(id: ResourceId, def: LootTable): void {
  void id;
  void def;
}
/**
 * Defines a predicate: writes `data/<ns>/predicate/<path>.json` (1.15+).
 * @example
 * definePredicate("pack:holding_sword", {
 *   condition: "minecraft:entity_properties",
 *   entity: "this",
 *   predicate: { equipment: { mainhand: { items: ["minecraft:diamond_sword"] } } },
 * });
 */
export function __tsmc__definePredicate(id: ResourceId, def: Predicate): void {
  void id;
  void def;
}
/**
 * Defines an item modifier: writes `data/<ns>/item_modifier/<path>.json` (1.17+).
 * @example
 * defineItemModifier("pack:add_lore", {
 *   function: "minecraft:set_lore",
 *   lore: [{ text: "Ancient Relic", color: "gold" }],
 * });
 */
export function __tsmc__defineItemModifier(
  id: ResourceId,
  def: ItemModifier,
): void {
  void id;
  void def;
}
/**
 * Defines an advancement: writes `data/<ns>/advancement/<path>.json`.
 * @example
 * defineAdvancement("pack:root", {
 *   display: { title: "My Pack", description: "Welcome!", icon: { id: "minecraft:diamond" } },
 *   criteria: { tick: { trigger: "minecraft:tick" } },
 * });
 */
export function __tsmc__defineAdvancement(
  id: ResourceId,
  def: Advancement,
): void {
  void id;
  void def;
}
/**
 * Defines a recipe: writes `data/<ns>/recipe/<path>.json`.
 * @example
 * defineRecipe("pack:diamond_sword", {
 *   type: "minecraft:crafting_shaped",
 *   pattern: ["D", "D", "S"],
 *   key: { D: { item: "minecraft:diamond" }, S: { item: "minecraft:stick" } },
 *   result: { id: "minecraft:diamond_sword" },
 * });
 */
export function __tsmc__defineRecipe(id: ResourceId, def: Recipe): void {
  void id;
  void def;
}
/**
 * Defines an enchantment: writes `data/<ns>/enchantment/<path>.json` (1.21+).
 * @example
 * defineEnchantment("pack:smite_extra", {
 *   description: { text: "Smite Extra" },
 *   supported_items: "#minecraft:enchantable/sword",
 *   weight: 5,
 *   max_level: 3,
 * });
 */
export function __tsmc__defineEnchantment(
  id: ResourceId,
  def: Enchantment,
): void {
  void id;
  void def;
}
/**
 * Defines a damage type: writes `data/<ns>/damage_type/<path>.json` (1.19.4+).
 * @example
 * defineDamageType("pack:curse", { message_id: "curse", exhaustion: 0, scaling: "never" });
 */
export function __tsmc__defineDamageType(
  id: ResourceId,
  def: DamageType,
): void {
  void id;
  void def;
}
/**
 * Defines a dialog: writes `data/<ns>/dialog/<path>.json` (1.21.6+).
 * @example
 * defineDialog("pack:welcome", { type: "minecraft:notice", body: { plain_message: { text: "Hello!" } } });
 */
export function __tsmc__defineDialog(id: ResourceId, def: Dialog): void {
  void id;
  void def;
}

/**
 * Defines a function tag: writes `data/<ns>/tags/function/<path>.json`.
 * @example
 * defineFunctionTag("pack:my_tick", { values: ["pack:do_stuff", "pack:more"] });
 */
export function __tsmc__defineFunctionTag(id: ResourceId, def: Tag): void {
  void id;
  void def;
}
/**
 * Defines a block tag: writes `data/<ns>/tags/block/<path>.json`.
 * @example
 * defineBlockTag("pack:ores", { values: ["minecraft:coal_ore", "minecraft:iron_ore"] });
 */
export function __tsmc__defineBlockTag(id: ResourceId, def: Tag): void {
  void id;
  void def;
}
/**
 * Defines an item tag: writes `data/<ns>/tags/item/<path>.json`.
 * @example
 * defineItemTag("pack:tools", { values: ["minecraft:diamond_pickaxe", "minecraft:diamond_axe"] });
 */
export function __tsmc__defineItemTag(id: ResourceId, def: Tag): void {
  void id;
  void def;
}
/**
 * Defines an entity type tag: writes `data/<ns>/tags/entity_type/<path>.json`.
 * @example
 * defineEntityTypeTag("pack:hostiles", { values: ["minecraft:zombie", "minecraft:skeleton"] });
 */
export function __tsmc__defineEntityTypeTag(id: ResourceId, def: Tag): void {
  void id;
  void def;
}
/**
 * Defines a fluid tag: writes `data/<ns>/tags/fluid/<path>.json`.
 * @example
 * defineFluidTag("pack:drinkable", { values: ["minecraft:water"] });
 */
export function __tsmc__defineFluidTag(id: ResourceId, def: Tag): void {
  void id;
  void def;
}
/**
 * Defines a game event tag: writes `data/<ns>/tags/game_event/<path>.json` (1.17+).
 * @example
 * defineGameEventTag("pack:listened", { values: ["minecraft:hit_ground"] });
 */
export function __tsmc__defineGameEventTag(id: ResourceId, def: Tag): void {
  void id;
  void def;
}

export {
  __tsmc__defineLootTable as defineLootTable,
  __tsmc__definePredicate as definePredicate,
  __tsmc__defineItemModifier as defineItemModifier,
  __tsmc__defineAdvancement as defineAdvancement,
  __tsmc__defineRecipe as defineRecipe,
  __tsmc__defineEnchantment as defineEnchantment,
  __tsmc__defineDamageType as defineDamageType,
  __tsmc__defineDialog as defineDialog,
  __tsmc__defineFunctionTag as defineFunctionTag,
  __tsmc__defineBlockTag as defineBlockTag,
  __tsmc__defineItemTag as defineItemTag,
  __tsmc__defineEntityTypeTag as defineEntityTypeTag,
  __tsmc__defineFluidTag as defineFluidTag,
  __tsmc__defineGameEventTag as defineGameEventTag,
};

export * from "./schemas.js";
