# 编译模型与限制

理解 `tsmc` 的编译期/运行时边界，能帮你写出可编译的代码并读懂报错。

## 编译期常量 vs 运行时变量

编译器在编译时会尽可能**静态求值**。变量分两类：

### 编译期常量（内联，不占载体）

`const` 声明 + 初始值可静态折叠（字面量、常量间的算术/比较）→ 被登记进编译期
常量环境，**引用处直接内联为字面量**，不生成任何计分板/存储。

```ts
const MAX = 10;
const DOUBLE = MAX * 2;          // 编译期算出 20
direct_run(`say ${DOUBLE}`);     // → say 20
```

### 运行时载体

以下情况会分配运行时载体：

- `let` / `var` 声明
- 无初始值
- 初始值不可折叠（如依赖运行时状态）

载体类型由值决定：

| 值类型 | 载体 |
| --- | --- |
| 数字 | scoreboard objective（`<prefix>.vars`） |
| 字符串/其它 | data storage（`<prefix>:vars`） |

```ts
let count = 0;      // 运行时计分板载体
count++;            // scoreboard players add ...
```

> `prefix` 默认由 `packName` 派生（`<packName>_<sha1(packName)[:8]>`），可用配置
> 或 `--prefix` 覆盖。

## 条件分支折叠

`if` 条件若是编译期常量，编译器**在编译期选定分支**，不生成 `execute`：

```ts
const DEBUG = false;
if (DEBUG) {
    tellraw("debug");   // 整个分支被丢弃，不产出命令
}
```

运行时条件才会生成 `execute if/unless score … run …`：

```ts
let count = 0;
if (count > 3) {         // → execute if score <count> ... matches 4.. run ...
    tellraw("big");
}
```

## 算术与比较

- 支持 `+ - * / %` 与 `=== !== > >= < <=`。
- 运行时算术通过计分板临时值（`#t_N`）+ `operation` 实现。
- 计分板是**整数**运算：除法向下取整，无小数。需要显式整数化用 `Math.floor` /
  `Math.trunc`。

```ts
let count = 0;
const seconds = Math.floor(count / 20);   // 整数除法
```

## 函数

普通 TS 函数/箭头函数会被编译为独立 `.mcfunction`，调用点变成
`function <ns>:<name>`。跨文件 `import` 也支持。

```ts
// print.ts
import { tellraw } from "@mc-compiler/stdlib";
export const print = (n: number) => {
    tellraw([{ text: "值=", color: "gray" }, { text: n, color: "green" }]);
};

// index.ts
import { print } from "./print";
print(42);
```

- 函数参数的载体类型（数字/存储）由类型标注与调用点推断。
- 同一参数在不同调用点混用计分板/存储会**编译报错**。

### 模块解析

`import` 使用完整复刻 Node.js 的模块解析算法（`@mc-compiler/parser` 内实现，磁盘访问由宿主注入）：

- **相对/绝对路径**：`./x`、`../y`、绝对路径，含目录 `index` 解析。
- **`node_modules` 逐级向上查找**：从当前文件目录一路向根目录查找 `node_modules`。
- **scoped 包**：`@scope/name` 及其子路径 `@scope/name/sub`。
- **`package.json` 字段**：`types` → `typings` → `module` → `main`（按序优先）。
- **`exports` 字段**：糖形式、子路径映射、条件导出（`types`/`import`/`require`/`default`）、`*` 通配符、数组回退；声明了 `exports` 的包会**封装**未列出的子路径。
- **`imports` 字段**：`#` 前缀内部导入（含 `*` 通配）。
- **TypeScript 扩展名映射**：`import "./x.js"` 会优先解析到 `x.ts`；无扩展名时补 `.ts`/`.tsx`/`.d.ts` 等。
- **tsconfig `paths`/`baseUrl`**：CLI 自动读取项目 `tsconfig.json` 的别名表（最长前缀匹配）。

`@mc-compiler/stdlib` 是虚拟内建模块，被特殊短路处理，不走文件系统。

### 别名内联优化

「函数体只有一条 `return otherFunc(args)`」的别名函数会被内联到调用点（形参→实参
代换），别名函数本身不再生成 `.mcfunction`。链式别名会折叠，别名环会跳过。

## 跨版本

目标版本由 `pack_format` 决定（配置 `format` 或 CLI `--format`），省略时用已实现
的最新版。版本适配层隔离随版本变化的命令语法与目录布局：

- **目录**：新版单数（`function`/`loot_table`），老版复数（`functions`/`loot_tables`）。
- **已实现**：`4`（1.13~1.14.4）、`101.1`（最新）。未实现的版本会报错。
- **老版限制**：1.13/1.14 无 data storage → 字符串变量与 `data.storage` 报错；
  部分组分（如 predicate）在不支持的版本报错。

## 常见报错与规避

| 现象 | 原因 | 规避 |
| --- | --- | --- |
| `direct_run` 含运行时变量报错 | 命令字符串无法编译期折叠 | 改用 `tellraw` 模板（score 组件）或 `scoreboard`/`data` API |
| 组分定义含运行时变量报错 | `defineXxx` 要求静态 JSON | 组分定义只用字面量/编译期常量 |
| `tellraw` selector 报错 | selector 不是字符串字面量 | 用 `"@a"` 等字面量，不要用变量 |
| 目标版本不支持某组分 | 如 1.13 的 predicate | 升级 `--format` 或去掉该组分 |
| 字符串变量在 1.13 报错 | 老版无 data storage | 升级目标版本，或改用数字/计分板 |
| 参数载体类型冲突 | 同一函数参数混用计分板/存储 | 统一参数类型（都是 number 或都是 string） |

## 内建名覆盖

`@mc-compiler/stdlib` 的内建在内部使用 `__tsmc__` 前缀。若你的用户代码定义了同名
符号，编译器会跳过重命名并给出**警告**（非致命）；建议避免与内建同名以免混淆。
