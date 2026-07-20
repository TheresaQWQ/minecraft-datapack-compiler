# 快速上手

本页带你从零建立一个 `tsmc` 项目并编译出可用的数据包。

## 1. 环境要求

- Node.js 18+
- pnpm（本仓库为 pnpm workspace）

## 2. 创建项目

一个最小项目只需要两样东西：一个 `package.json`（含 `tsmc` 配置段）和一个入口
TS 文件。

```
my-pack/
├── package.json
└── src/
    └── index.ts
```

### `package.json`

```json
{
  "name": "my-pack",
  "type": "module",
  "dependencies": {
    "@mc-compiler/stdlib": "workspace:*"
  },
  "tsmc": {
    "entry": "./src/index.ts",
    "namespace": "mypack",
    "description": "My first datapack",
    "packName": "my_pack",
    "output": "./dist"
  }
}
```

`tsmc` 配置字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `entry` | ✅ | 入口源文件（相对项目根）。会被递归打包编译。 |
| `namespace` | ✅ | 数据包命名空间。决定函数 id，如 `mypack:load` / `mypack:tick`。 |
| `description` | ✅ | 写入 `pack.mcmeta` 的描述文本。 |
| `packName` | ✅ | 输出数据包目录名（材质包目录会追加 `_resources` 后缀）。 |
| `output` | ❌ | 输出目录，默认 `./dist`。 |
| `prefix` | ❌ | scoreboard/storage 前缀，省略时自动派生 `<packName>_<sha1[:8]>`。 |
| `format` | ❌ | 目标 `pack_format`，省略时使用已实现的最新版。 |

## 3. 编写入口文件

`src/index.ts`：

```ts
import { tick, tellraw } from "@mc-compiler/stdlib";

let count = 0;

tick(() => {
    count++;
    if (count % 20 === 0) {
        const seconds = Math.floor(count / 20);
        tellraw([
            { text: "已运行 ", color: "gray" },
            { text: seconds, color: "green" },
            { text: " 秒", color: "gray" },
        ]);
    }
});
```

> 所有内建 API 都从 `@mc-compiler/stdlib` 具名导入，不要依赖全局或三斜线引用。

## 4. 编译

在项目根目录运行 CLI：

```sh
tsmc
```

常用参数（覆盖 `package.json` 里的配置）：

```sh
tsmc --root ./sub          # 指定项目根目录
tsmc --output ./build      # 覆盖输出目录
tsmc --format 48           # 覆盖目标 pack_format
tsmc --namespace mypack    # 覆盖命名空间
tsmc --pack-name my_pack   # 覆盖数据包目录名
tsmc --prefix custom       # 覆盖 scoreboard/storage 前缀
tsmc --help                # 帮助
```

## 5. 输出结构

编译成功后，`dist/` 下会生成标准数据包：

```
dist/
└── my_pack/
    ├── pack.mcmeta
    └── data/
        └── mypack/
            └── function/
                ├── load.mcfunction    # 顶层语句（初始化）
                └── tick.mcfunction    # tick(() => {...}) 内容
```

- **顶层语句**（模块级代码、变量初始化）进入 `load.mcfunction`。
- **`tick()` 回调**进入 `tick.mcfunction`，并自动挂到 `minecraft:tick` 函数标签。
- **数据包组分**（`defineLootTable` 等）写入对应目录 JSON。

把 `dist/my_pack/` 复制进存档的 `datapacks/` 目录，进游戏 `/reload` 即可。

## 6. 下一步

- 查看 [API 参考](./api-reference.md) 了解全部可用命令 API。
- 查看 [数据包组分](./datapack-resources.md) 了解如何定义战利品表、进度、配方等。
- 查看 [编译模型与限制](./compilation-model.md) 理解编译期/运行时边界，避免常见报错。
