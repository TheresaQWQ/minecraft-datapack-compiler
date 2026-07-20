# API 参考

所有 API 均从 `@mc-compiler/stdlib` 具名导入：

```ts
import { tick, tellraw, execute, scoreboard, data /* … */ } from "@mc-compiler/stdlib";
```

> **重要**：这些都是**占位函数**。编译器在 AST 层拦截调用并生成 Minecraft
> 命令，函数体在运行时不会执行。因此你不能把它们当普通 JS 函数用（例如不能
> 拿它们的返回值做逻辑）。

目录：

- [生命周期](#生命周期)
  - [`tick`](#tick)
- [文本输出](#文本输出)
  - [`tellraw`](#tellraw)
  - [`TextComponent`](#textcomponent-文本组件)
- [执行控制](#执行控制)
  - [`execute`](#execute)
- [计分板](#计分板)
  - [`scoreboard`](#scoreboard)
- [数据存储](#数据存储)
  - [`data`](#data)
- [命令糖](#命令糖)
  - [`summon` / `tp` / `teleport` / `give` / `clear` / `setblock` / `fill` / `particle` / `playsound` / `effect`](#命令糖-1)
- [底层逃生舱](#底层逃生舱)
  - [`direct_run`](#direct_run)
- [TypeScript 语言特性支持](#typescript-语言特性支持)

---

## 生命周期

### `tick`

注册每游戏刻（tick，1/20 秒）执行一次的回调。

```ts
function tick(fn: () => void): void;
```

```ts
import { tick } from "@mc-compiler/stdlib";

tick(() => {
    // 每 tick 执行
});
```

回调体被编译进 `data/<ns>/function/tick.mcfunction`，并自动挂载到
`minecraft:tick` 函数标签，无需手动配置。

---

## 文本输出

### `tellraw`

向玩家发送富文本消息。

```ts
function tellraw(message: TextComponent, selector?: string): void;
```

- `message`：文本组件（见下）。
- `selector`：目标选择器字符串字面量（如 `"@a"`、`"@s"`、`"@p"`）；
  省略时默认 `"@a"`。**必须是字符串字面量。**

```ts
import { tellraw } from "@mc-compiler/stdlib";

// 简单字符串
tellraw("Hello");

// 单个样式化组件
tellraw({ text: "警告", color: "red", bold: true });

// 只发给自己
tellraw({ text: "只有你能看到" }, "@s");

// 组件数组拼接
tellraw([
    { text: "分数：", color: "gray" },
    { text: 42, color: "green" },
]);
```

### `TextComponent`（文本组件）

`tellraw` 的第一个参数类型。可以是字符串、组件对象、或组件数组。

```ts
type TextComponent = string | TextComponentObject | TextComponent[];

interface TextComponentObject {
    // 内容（互斥选用其一）
    text?: string | number | boolean;
    translate?: string;
    score?: { name: string; objective: string; value?: string };
    selector?: string;
    keybind?: string;
    nbt?: string;
    storage?: string;
    entity?: string;
    block?: string;

    // 样式
    color?: string;
    font?: string;
    bold?: boolean;
    italic?: boolean;
    underlined?: boolean;
    strikethrough?: boolean;
    obfuscated?: boolean;
    insertion?: string;

    // 组合
    with?: TextComponent[];
    extra?: TextComponent[];
    separator?: TextComponent;
    interpret?: boolean;
}
```

#### 在文本中插入运行时数值

模板字符串里引用运行时变量会自动生成 `score` 组件：

```ts
import { tick, tellraw } from "@mc-compiler/stdlib";

let count = 0;
tick(() => {
    count++;
    tellraw(`当前计数：${count}`);   // count 渲染为计分板分数
});
```

---

## 执行控制

### `execute`

链式 builder，对应 `execute` 命令。链式追加子命令后用 `.run(callback)` 收尾。

```ts
function execute(): ExecuteBuilder;

interface ExecuteBuilder {
    as(selector: string): ExecuteBuilder;         // as <selector>
    at(selector: string): ExecuteBuilder;         // at <selector>
    positioned(position: string): ExecuteBuilder; // positioned <position>
    if(condition: boolean): ExecuteBuilder;       // if <条件>
    unless(condition: boolean): ExecuteBuilder;   // unless <条件>
    ifBlock(pos: string, block: string): ExecuteBuilder;     // if block <pos> <block>
    unlessBlock(pos: string, block: string): ExecuteBuilder; // unless block <pos> <block>
    ifEntity(selector: string): ExecuteBuilder;     // if entity <selector>
    unlessEntity(selector: string): ExecuteBuilder; // unless entity <selector>
    ifRaw(clause: string): ExecuteBuilder;        // if <clause>
    unlessRaw(clause: string): ExecuteBuilder;    // unless <clause>
    raw(clause: string): ExecuteBuilder;          // <clause>（任意子句片段）
    run(callback: () => void): void;              // run <回调体>
}
```

- `as` / `at` / `positioned` 的参数必须是字符串字面量。
- `if` / `unless` 接受**布尔比较表达式**（如 `count > 3`）。
- `ifBlock` / `unlessBlock` / `ifEntity` / `unlessEntity` 的参数须为字符串字面量，直接映射到原版 `if/unless block|entity` 子句。
- `ifRaw` / `unlessRaw` 透传原始条件子句（如 `predicate ns:p`、`score @s obj matches 1..`），拼成 `if/unless <clause>`。
- `raw` 追加**任意** execute 子句片段（如 `rotated ~ ~`、`anchored eyes`、`align xyz`），用于尚无专用方法的子命令。
- `run` 的回调体即要执行的命令序列。

```ts
import { execute, tellraw, direct_run } from "@mc-compiler/stdlib";

let count = 0;

// 单命令 run → 内联为 execute ... run <命令>
execute().as("@a").at("@s").run(() => {
    tellraw({ text: "hi" }, "@s");
});

// 带条件 + 多命令 → 生成子函数
execute().if(count > 3).run(() => {
    tellraw({ text: "big" }, "@s");
    tellraw({ text: "again" }, "@s");
});

// unless + positioned
execute().unless(count > 10).positioned("~ ~ ~").run(() => {
    direct_run("say small");
});

// 方块 / 实体 / 原始条件
execute().ifBlock("~ ~ -1", "minecraft:stone").run(() => {
    direct_run("say standing on stone");
});
execute().ifEntity("@e[type=zombie,distance=..4]").run(() => {
    direct_run("say zombie nearby");
});
execute().ifRaw("predicate pack:is_raining").run(() => {
    direct_run("say raining");
});
execute().raw("rotated ~ ~").positioned("^ ^ ^1").run(() => {
    direct_run("say in front");
});
```

> `run` 回调若只含一条命令，会内联成 `execute … run <cmd>`；含多条命令时会
> 生成一个子函数并 `execute … run function <ns>:<子函数>`。

---

## 计分板

### `scoreboard`

类型化的 `scoreboard` 命令命名空间。所有参数须为字面量。

```ts
const scoreboard: {
    objectives: {
        add(name: string, criteria: string, displayName?: string): void;
        remove(name: string): void;
    };
    players: {
        set(target: string, objective: string, value: number): void;
        add(target: string, objective: string, value: number): void;
        remove(target: string, objective: string, value: number): void;
        reset(target: string, objective?: string): void;
        operation(
            target: string,
            objective: string,
            op: "=" | "+=" | "-=" | "*=" | "/=" | "%=" | "><" | "<" | ">",
            source: string,
            sourceObjective: string,
        ): void;
    };
};
```

```ts
import { scoreboard } from "@mc-compiler/stdlib";

scoreboard.objectives.add("kills", "playerKillCount", "击杀数");
scoreboard.players.set("#total", "kills", 0);
scoreboard.players.add("#total", "kills", 5);
scoreboard.players.operation("#a", "kills", "+=", "#b", "kills");
scoreboard.objectives.remove("old");
```

> 需要**自动管理**的计数器，直接用 TS 的 `let count = 0; count++` 即可，编译器
> 会分配计分板载体。`scoreboard.*` 用于你需要**显式控制** objective 名称/选择器
> 的场景。

---

## 数据存储

### `data`

类型化的 `data` 命令命名空间，按目标种类分组（`storage` / `entity` / `block`）。

```ts
const data: {
    storage: DataTarget;
    entity: DataTarget;
    block: DataTarget;
};

interface DataTarget {
    get(id: string, path?: string, scale?: number): void;      // data get
    merge(id: string, nbt: object): void;                      // data merge
    remove(id: string, path: string): void;                    // data remove
    set(id: string, path: string, value: unknown): void;       // data modify ... set value
}
```

- 目标 id/选择器/坐标与路径须为字符串字面量。
- `merge`/`set` 的值须为编译期可折叠的静态 JSON。
- `storage` 在无 data storage 的老版本（1.13/1.14）不可用。

```ts
import { data } from "@mc-compiler/stdlib";

data.storage.merge("pack:state", { score: 0, name: "hi" });
data.storage.set("pack:state", "score", 5);
data.storage.remove("pack:state", "name");
data.entity.get("@s", "Health");
data.block.remove("~ ~ ~", "Items[0]");
```

---

## 命令糖

一组常用命令的类型化封装。参数除标注外均为字符串字面量。

```ts
// 实体
function summon(entity: string, pos?: string, nbt?: object): void;
function tp(destination: string): void;
function tp(target: string, destination: string): void;
function teleport(destination: string): void;
function teleport(target: string, destination: string): void;

// 物品
function give(target: string, item: string, count?: number): void;
function clear(target?: string, item?: string, count?: number): void;

// 方块
function setblock(pos: string, block: string, mode?: string): void;  // mode: "replace"|"keep"|"destroy"
function fill(from: string, to: string, block: string, mode?: string): void;

// 效果
function particle(name: string, pos?: string): void;
function playsound(sound: string, source: string, target: string, pos?: string): void;
function effect(action: "give", target: string, effect: string, seconds?: number, amplifier?: number): void;
function effect(action: "clear", target: string, effect?: string): void;
```

示例：

```ts
import { summon, give, setblock, particle, playsound, effect, tp } from "@mc-compiler/stdlib";

summon("minecraft:armor_stand", "~ ~1 ~");
give("@s", "minecraft:diamond", 64);
setblock("~ ~ ~", "minecraft:stone", "replace");
particle("minecraft:flame", "~ ~1 ~");
particle("minecraft:heart");                       // pos 省略
playsound("minecraft:entity.pig.ambient", "master", "@a");
effect("give", "@s", "minecraft:speed", 30, 1);    // 30 秒，等级 2
effect("clear", "@s", "minecraft:speed");
effect("clear", "@a");                              // 清除全部效果
tp("@s", "0 100 0");
```

---

## 底层逃生舱

### `direct_run`

直接执行一条原始 Minecraft 命令。用于 tsmc 尚未提供糖衣的命令。

```ts
function direct_run(cmd: string): unknown;
```

- `cmd` 必须是**编译期可折叠为字符串字面量**的表达式：常量字符串、或只引用
  编译期常量的模板字符串。
- 引用**运行时变量**会报错（无法在编译期折叠）。

```ts
import { direct_run } from "@mc-compiler/stdlib";

const name = "world";

direct_run("say hello");
direct_run(`say hi ${name}`);   // ✅ name 是编译期常量

// 编译错误：count 是运行时变量，无法折叠为字面量
// let count = 0;
// direct_run(`say ${count}`);
```

> 若需要在命令里插入运行时数值，改用 `tellraw` 模板字符串（自动生成 score
> 组件），或用 `scoreboard`/`data` API。

---

## TypeScript 语言特性支持

除内建 API 外，编译器支持以下原生 TS 语法并直接翻译为命令：

| 语法 | 编译结果 |
| --- | --- |
| `let x = 0` / `var` | 运行时载体：数字→计分板，字符串→data storage |
| `const x = 1`（可折叠） | 编译期内联为字面量，不占载体 |
| `x++` / `x--` / `x += n` 等 | `scoreboard players add/remove/operation` |
| `x = a + b` 等算术 | 计分板临时值 + `operation` |
| `if (cond) { … } else { … }` | `execute if/unless … run …`（常量条件在编译期折叠分支） |
| `函数声明 / 箭头函数` | 生成对应 `.mcfunction`，调用点 `function <ns>:<name>` |
| `Math.floor(x)` / `Math.trunc(x)` | 整数化（计分板本就是整数，用于剥离小数语义） |
| 模板字符串 `` `..${x}..` `` | `tellraw` 里生成 score 组件；`direct_run` 里要求可折叠 |

示例（综合）：

```ts
import { tick, tellraw } from "@mc-compiler/stdlib";
import { print } from "./print";   // 支持多文件 import

let count = 0;

tick(() => {
    count++;
    if (count % 20 === 0) {
        const seconds = Math.floor(count / 20);
        print(seconds);
    }
});
```

关于编译期 vs 运行时的详细规则、哪些写法会报错，见
[编译模型与限制](./compilation-model.md)。
