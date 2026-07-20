# @tsmc/item

纯 tsmc 库：用声明式的 `new Item({ ... })` 注册自定义物品，支持右键 / 持有交互
回调与自定义纹理模型。**本库不依赖任何编译器内置的 Item 功能**——它完全构建在
tsmc 的通用语法能力（对象参数、回调内联、资源定义原语、命令原语）之上。

## 快速开始

```ts
import { particle, playsound, tellraw, effect } from "@mc-compiler/stdlib";
import { Item, giveItem } from "@tsmc/item";
import wandTexture from "./assets/textures/item/magic_wand.png";

const magicWand = {
  id: "item:magic_wand",
  name: "magic_wand",
  customModelData: 100,
  texture: wandTexture,
  onUse: () => {
    particle("minecraft:flame", "~ ~1 ~");
    playsound("minecraft:entity.blaze.shoot", "master", "@s", "~ ~ ~");
    tellraw({ text: "You wave the magic wand!", color: "gold" }, "@s");
  },
  onTick: () => {
    effect("give", "@s", "minecraft:regeneration", 1, 0);
  },
};

new Item(magicWand);
giveItem("@a", magicWand);
```

## API

### `new Item(config)`

在编译期声明一件自定义物品：生成材质包资源（纹理 + generated 模型 +
`item_model` 覆盖），并登记右键 / 持有交互检测。

### `giveItem(selector, config)`

把配置对应的物品给予目标玩家（带 `custom_model_data` 与 `custom_data` 标记的
胡萝卜钓竿）。

### `ItemConfig`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 命名空间 id（如 `"item:magic_wand"`），写入 `custom_data` 供检测匹配 |
| `name` | `string` | 资源命名安全名（字母 / 数字 / 下划线） |
| `customModelData` | `number` | 分配的 `custom_model_data` 数值 |
| `texture` | `TextureRef` | 材质二进制句柄（`import tex from "./x.png"`） |
| `onUse?` | `() => void` | 右键手持时执行的回调（`minecraft.used` 准则） |
| `onTick?` | `() => void` | 主手持有时每 tick 执行的回调 |

## 工作原理

- **右键检测**：`minecraft.used:minecraft.carrot_on_a_stick` 计分板准则记录右键
  次数，每 tick 对“右键计数 ≥ 1 且主手持有匹配 `custom_data` 的玩家”执行 `onUse`，
  随后清零计数避免重复触发。
- **持有检测**：每 tick 对“主手 `SelectedItem` 匹配该物品的玩家”执行 `onTick`。
- **渲染**：自定义物品是带 `custom_model_data` 的胡萝卜钓竿；`item_model` 覆盖使
  其在匹配时改用自定义 generated 模型。

## 编译

```
pnpm cli --root ./tsmc/item
```

生成 `dist/item_demo`（数据包）与 `dist/item_demo_resources`（材质包）。
