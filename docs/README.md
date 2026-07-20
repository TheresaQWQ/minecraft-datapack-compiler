# tsmc 开发者文档

> 用 TypeScript 编写 Minecraft 数据包 —— `tsmc` 把 TS 代码编译为标准
> `.mcfunction` 与数据包组分 JSON。

本文档面向**数据包开发者**，讲清楚如何用 `tsmc` 做开发，重点是可用的 API。

## 文档目录

| 文档 | 内容 |
| --- | --- |
| [快速上手](./getting-started.md) | 安装、创建项目、配置 `package.json`、编译运行 |
| [API 参考](./api-reference.md) | 全部内建函数/命令 API（`tick`、`tellraw`、`execute`、`scoreboard`、`data`、命令糖…） |
| [数据包组分](./datapack-resources.md) | `defineLootTable` / `defineAdvancement` / `defineRecipe` / 标签等组分定义 API |
| [编译模型与限制](./compilation-model.md) | 编译期常量折叠、运行时变量载体、跨版本、常见报错 |

## tsmc 是什么

`tsmc` 是一个 **TypeScript → Minecraft 数据包**编译器。你用普通的 TS 语法
（变量、`if`、算术、函数、模板字符串）编写逻辑，编译器在 **AST 层**把对内建
API 的调用翻译成 Minecraft 命令，并生成完整的数据包目录结构。

```ts
import { tick, tellraw } from "@mc-compiler/stdlib";

let count = 0;

tick(() => {
    count++;
    if (count % 20 === 0) {
        tellraw({ text: "一秒过去了", color: "green" });
    }
});
```

上面的代码会被编译成 `data/<namespace>/function/tick.mcfunction` 中的
scoreboard 计数与 `execute if score ... run tellraw ...` 命令。

## 核心概念（一句话版）

- **内建 API 是占位函数**：`@mc-compiler/stdlib` 导出的 `tick`/`tellraw`/`execute`
  等是空实现，运行时不执行；编译器识别这些调用并生成命令。
- **编译期 vs 运行时**：`const` + 可静态求值的值会被内联（不占计分板）；
  `let`/`var` 与不可折叠的值会分配运行时载体（数字→scoreboard，其它→data storage）。
- **命名空间**：配置里的 `namespace` 决定函数 id，如 `pack:load` / `pack:tick`。
- **跨版本**：目录布局和命令语法由 `pack_format` 决定，通过 `--format` 或配置指定。

## 编译管线

```
入口 .ts ──▶ Bundle ──▶ Lowering (AST→IR) ──▶ Codegen (IR→数据包)
           parser          ir                    backend
```

对应包：`@mc-compiler/parser` → `@mc-compiler/ir` → `@mc-compiler/backend`，
由 `tsmc` CLI 串联。
