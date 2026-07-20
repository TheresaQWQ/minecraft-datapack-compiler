# 数据包组分

除了函数命令，`tsmc` 还提供一组 `defineXxx(id, def)` 元语，把**编译期可折叠的
静态 JSON** 写入数据包对应目录。目录名会随目标版本自动适配（新版单数、老版复数）。

所有组分 API 从 `@mc-compiler/stdlib` 导入：

```ts
import { defineLootTable, defineAdvancement, defineFunctionTag } from "@mc-compiler/stdlib";
```

## 通用规则

- 第一个参数 `id` 是资源 id，形如 `"namespace:path"`，**必须是字符串字面量**。
- 第二个参数 `def` 是组分定义对象，必须是**编译期可求值的静态 JSON**（含运行时
  变量会报错）。
- 类型是**宽松结构类型**：给出常用强类型字段，同时用索引签名允许附加任意原版字段。
- 目标版本不支持的组分（如 1.13 的 `predicate`）会产生编译错误。

## 组分一览

| 函数 | 写入目录 | 版本 |
| --- | --- | --- |
| `defineLootTable(id, def)` | `data/<ns>/loot_table/` | 全部 |
| `definePredicate(id, def)` | `data/<ns>/predicate/` | 1.15+ |
| `defineItemModifier(id, def)` | `data/<ns>/item_modifier/` | 1.17+ |
| `defineAdvancement(id, def)` | `data/<ns>/advancement/` | 全部 |
| `defineRecipe(id, def)` | `data/<ns>/recipe/` | 全部 |
| `defineEnchantment(id, def)` | `data/<ns>/enchantment/` | 1.21+ |
| `defineDamageType(id, def)` | `data/<ns>/damage_type/` | 1.19.4+ |
| `defineDialog(id, def)` | `data/<ns>/dialog/` | 1.21.6+ |
| `defineFunctionTag(id, def)` | `data/<ns>/tags/function/` | 全部 |
| `defineBlockTag(id, def)` | `data/<ns>/tags/block/` | 全部 |
| `defineItemTag(id, def)` | `data/<ns>/tags/item/` | 全部 |
| `defineEntityTypeTag(id, def)` | `data/<ns>/tags/entity_type/` | 全部 |
| `defineFluidTag(id, def)` | `data/<ns>/tags/fluid/` | 全部 |
| `defineGameEventTag(id, def)` | `data/<ns>/tags/game_event/` | 1.17+ |

## 战利品表

```ts
import { defineLootTable } from "@mc-compiler/stdlib";

defineLootTable("pack:example", {
    type: "minecraft:block",
    pools: [
        {
            rolls: 1,
            entries: [{ type: "minecraft:item", name: "minecraft:diamond" }],
        },
    ],
});
```

## 进度

```ts
import { defineAdvancement } from "@mc-compiler/stdlib";

defineAdvancement("pack:root", {
    display: {
        title: "Hello tsmc",
        description: "第一个进度",
        icon: { id: "minecraft:grass_block" },
        frame: "task",          // "task" | "goal" | "challenge"
        show_toast: true,
    },
    criteria: {
        tick: { trigger: "minecraft:tick" },
    },
    rewards: {
        function: "pack:on_complete",
    },
});
```

## 配方

```ts
import { defineRecipe } from "@mc-compiler/stdlib";

defineRecipe("pack:diamond_block", {
    type: "minecraft:crafting_shaped",
    pattern: ["###", "###", "###"],
    key: { "#": { item: "minecraft:diamond" } },
    result: { id: "minecraft:diamond_block", count: 1 },
});
```

## 谓词（predicate）

可为单个条件对象或条件数组。

```ts
import { definePredicate } from "@mc-compiler/stdlib";

definePredicate("pack:is_day", {
    condition: "minecraft:time_check",
    value: { min: 0, max: 12000 },
    period: 24000,
});
```

## 标签（tag）

标签成员可以是资源 id 字符串，或带 `required` 标记的对象。`replace: true` 会
覆盖同 id 的既有标签而非追加。

```ts
import { defineFunctionTag, defineBlockTag } from "@mc-compiler/stdlib";

defineFunctionTag("pack:greet", {
    values: ["pack:load", { id: "pack:tick", required: false }],
});

defineBlockTag("pack:minable", {
    replace: false,
    values: ["minecraft:stone", "minecraft:diamond_ore"],
});
```

> **`minecraft:load` / `minecraft:tick` 无需手动定义**：编译器会自动把 `load` /
> `tick` 函数挂到原版函数标签上。上面的 `defineFunctionTag` 用于你自己的标签。

## 附加原版字段

由于类型带索引签名，任何原版 JSON 字段都可以直接写，即使强类型接口未列出：

```ts
defineLootTable("pack:custom", {
    type: "minecraft:chest",
    random_sequence: "pack:custom",   // 未在接口列出，但合法
    pools: [/* … */],
});
```
