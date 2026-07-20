import type { CallExpression } from "@babel/types";
import type { IrResourceCategory } from "../ir/index.js";

export const BUILTIN_TICK = "__tsmc__tick" as const;
export const BUILTIN_TELLRAW = "__tsmc__tellraw" as const;
export const BUILTIN_DIRECT_RUN = "__tsmc__direct_run" as const;

export const BUILTIN_EXECUTE = "__tsmc__execute" as const;

export const BUILTIN_SCOREBOARD = "__tsmc__scoreboard" as const;

export const SCOREBOARD_ACTIONS: ReadonlySet<string> = new Set([
  "objectives.add",
  "objectives.remove",
  "players.get",
  "players.set",
  "players.add",
  "players.remove",
  "players.reset",
  "players.operation",
]);

export const BUILTIN_DATA = "__tsmc__data" as const;

export const DATA_ACTIONS: ReadonlySet<string> = new Set([
  "storage.get",
  "storage.merge",
  "storage.remove",
  "storage.set",
  "entity.get",
  "entity.merge",
  "entity.remove",
  "entity.set",
  "block.get",
  "block.merge",
  "block.remove",
  "block.set",
]);

export const EXECUTE_SUBCOMMANDS: ReadonlySet<string> = new Set([
  "as",
  "at",
  "positioned",
  "if",
  "unless",
  "ifBlock",
  "unlessBlock",
  "ifEntity",
  "unlessEntity",
  "ifRaw",
  "unlessRaw",
  "raw",
  "storeResult",
  "storeSuccess",
  "run",
]);

export const BUILTIN_PREFIX = "__tsmc__" as const;

function stripBuiltinPrefix(name: string): string {
  return name.startsWith(BUILTIN_PREFIX)
    ? name.slice(BUILTIN_PREFIX.length)
    : name;
}

export type CommandBuiltinName = "tellraw" | "direct_run";

const COMMAND_BUILTINS: ReadonlySet<string> = new Set([
  BUILTIN_TELLRAW,
  BUILTIN_DIRECT_RUN,
]);

export const SIMPLE_COMMAND_BUILTINS: ReadonlySet<string> = new Set([
  "__tsmc__summon",
  "__tsmc__tp",
  "__tsmc__teleport",
  "__tsmc__give",
  "__tsmc__clear",
  "__tsmc__setblock",
  "__tsmc__tag",
  "__tsmc__kill",
  "__tsmc__fill",
  "__tsmc__particle",
  "__tsmc__playsound",
  "__tsmc__effect",
]);

export function getSimpleCommandBuiltin(
  call: CallExpression,
): string | undefined {
  const name = getCalleeName(call);
  return name !== undefined && SIMPLE_COMMAND_BUILTINS.has(name)
    ? stripBuiltinPrefix(name)
    : undefined;
}

export const RESOURCE_BUILTINS: Readonly<Record<string, IrResourceCategory>> = {
  __tsmc__defineLootTable: "loot_table",
  __tsmc__definePredicate: "predicate",
  __tsmc__defineAdvancement: "advancement",
  __tsmc__defineRecipe: "recipe",
  __tsmc__defineItemModifier: "item_modifier",
  __tsmc__defineEnchantment: "enchantment",
  __tsmc__defineDamageType: "damage_type",
  __tsmc__defineDialog: "dialog",
  __tsmc__defineFunctionTag: "tags/function",
  __tsmc__defineBlockTag: "tags/block",
  __tsmc__defineItemTag: "tags/item",
  __tsmc__defineEntityTypeTag: "tags/entity_type",
  __tsmc__defineFluidTag: "tags/fluid",
  __tsmc__defineGameEventTag: "tags/game_event",
  __tsmc__defineTexture: "texture",
  __tsmc__defineSound: "sound",
  __tsmc__defineFont: "font",
  __tsmc__defineModel: "model",
  __tsmc__defineBlockstate: "blockstate",
  __tsmc__defineItemModel: "item_model",
};

export function getCalleeName(call: CallExpression): string | undefined {
  const callee = call.callee;
  return callee.type === "Identifier" ? callee.name : undefined;
}

export function isTickCall(call: CallExpression): boolean {
  return getCalleeName(call) === BUILTIN_TICK;
}

export function getCommandBuiltin(
  call: CallExpression,
): CommandBuiltinName | undefined {
  const name = getCalleeName(call);
  return name !== undefined && COMMAND_BUILTINS.has(name)
    ? (stripBuiltinPrefix(name) as CommandBuiltinName)
    : undefined;
}

export function getResourceBuiltin(
  call: CallExpression,
): IrResourceCategory | undefined {
  const name = getCalleeName(call);
  if (name === undefined) return undefined;
  return Object.prototype.hasOwnProperty.call(RESOURCE_BUILTINS, name)
    ? RESOURCE_BUILTINS[name]
    : undefined;
}

export function isExecuteRunCall(call: CallExpression): boolean {
  const callee = call.callee;
  return (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.property.type === "Identifier" &&
    callee.property.name === "run"
  );
}

function getNamespaceAction(
  call: CallExpression,
  root: string,
): string | undefined {
  const callee = call.callee;
  if (callee.type !== "MemberExpression" || callee.computed) return undefined;
  if (callee.property.type !== "Identifier") return undefined;
  const action = callee.property.name;

  const group = callee.object;
  if (group.type !== "MemberExpression" || group.computed) return undefined;
  if (group.property.type !== "Identifier") return undefined;
  const groupName = group.property.name;

  const rootNode = group.object;
  if (rootNode.type !== "Identifier" || rootNode.name !== root)
    return undefined;

  return `${groupName}.${action}`;
}

export function getScoreboardAction(call: CallExpression): string | undefined {
  return getNamespaceAction(call, BUILTIN_SCOREBOARD);
}

export function getDataAction(call: CallExpression): string | undefined {
  return getNamespaceAction(call, BUILTIN_DATA);
}
