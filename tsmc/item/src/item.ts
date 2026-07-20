import {
  give as giveCmd,
  execute,
  scoreboard,
  tick,
  defineTexture,
  defineModel,
  defineItemModel,
} from "@mc-compiler/stdlib";
import type { TextureRef } from "@mc-compiler/stdlib";

const USE_OBJECTIVE = "item_use";

const BASE_ITEM = "minecraft:carrot_on_a_stick";

export interface ItemConfig {
  id: string;
  name: string;
  customModelData: number;
  texture: TextureRef;
  onUse?: () => void;
  onTick?: () => void;
}

function ensureUseObjective(): void {
  scoreboard.objectives.add(
    USE_OBJECTIVE,
    "minecraft.used:minecraft.carrot_on_a_stick",
  );
}

export class Item {
  constructor(config: ItemConfig) {
    defineTexture(`item:item/${config.name}`, config.texture);
    defineModel(`item:item/${config.name}`, {
      parent: "minecraft:item/generated",
      textures: { layer0: `item:item/${config.name}` },
    });
    defineItemModel(`item:${config.name}`, {
      parent: `item:item/${config.name}`,
    });

    ensureUseObjective();
    const onUse = config.onUse ?? (() => {});
    const useSelector = `@a[scores={${USE_OBJECTIVE}=1..},nbt={SelectedItem:{id:"${BASE_ITEM}",components:{"minecraft:custom_data":{item_id:"${config.id}"}}}}]`;
    tick(() => {
      execute().as(useSelector).at("@s").run(onUse);
      scoreboard.players.reset("@a", USE_OBJECTIVE);
    });

    const onTick = config.onTick ?? (() => {});
    const holdSelector = `@a[nbt={SelectedItem:{id:"${BASE_ITEM}",components:{"minecraft:custom_data":{item_id:"${config.id}"}}}}]`;
    tick(() => {
      execute().as(holdSelector).at("@s").run(onTick);
    });
  }
}

export function giveItem(selector: string, config: ItemConfig): void {
  giveCmd(
    selector,
    `${BASE_ITEM}[minecraft:custom_model_data=${config.customModelData},minecraft:custom_data={item_id:"${config.id}"}]`,
  );
}
