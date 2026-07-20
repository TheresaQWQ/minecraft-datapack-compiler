import { BaseProfile } from "../base.js";
import type { DataTargetKind, ResourceCategory } from "../profile.js";

class Profile1_13 extends BaseProfile {
  readonly format = "4";
  readonly minecraft = ["1.13", "1.14.4"];

  override readonly functionDir = "functions";
  override readonly functionTagDir = "tags/functions";

  override resourceDir(category: ResourceCategory): string | undefined {
    switch (category) {
      case "function":
        return this.functionDir;
      case "tags/function":
        return this.functionTagDir;
      case "loot_table":
        return "loot_tables";
      case "predicate":
        return undefined;
      case "advancement":
        return "advancements";
      case "recipe":
        return "recipes";
      case "tags/block":
        return "tags/blocks";
      case "tags/item":
        return "tags/items";
      case "tags/entity_type":
        return "tags/entity_types";
      case "tags/fluid":
        return "tags/fluids";
      case "tags/game_event":
      case "item_modifier":
      case "enchantment":
      case "damage_type":
      case "dialog":
        return undefined;
      default:
        return undefined;
    }
  }

  override assetDir(category: ResourceCategory): string | undefined {
    if (category === "item_model") return undefined;
    return super.assetDir(category);
  }

  override setStringVar(): string | undefined {
    return undefined;
  }

  override dataTargetSpec(
    kind: DataTargetKind,
    id: string,
  ): string | undefined {
    if (kind === "storage") return undefined;
    return super.dataTargetSpec(kind, id);
  }

  override pushStackFrame(): string | undefined {
    return undefined;
  }
  override popStackFrame(): string | undefined {
    return undefined;
  }
  override saveScoreToStackFrame(): string | undefined {
    return undefined;
  }
  override restoreScoreFromStackFrame(): string | undefined {
    return undefined;
  }
  override saveStorageToStackFrame(): string | undefined {
    return undefined;
  }
  override restoreStorageFromStackFrame(): string | undefined {
    return undefined;
  }
  override copyStorage(): string | undefined {
    return undefined;
  }
}

export const profile = new Profile1_13();

export default profile;
