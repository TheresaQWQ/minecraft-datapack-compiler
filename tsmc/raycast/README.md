# @tsmc/raycast

**Minecraft Ray Collision Detector (MRCD)** 算法的 [tsmc](../README.md) 源语言移植——
用 TypeScript 编写、编译成原版 Minecraft 数据包的**精确射线碰撞检测**系统。

移植自 [`3rd/Minecraft-Ray-Collision-Detector`](../3rd/Minecraft-Ray-Collision-Detector)，
采用**完全相同**的平面-直线求交碰撞检测思路，命名空间为 `raycast`。

## 算法

射线以「运动向量」（毫方块，×1000）驱动，逐方块递归推进：

1. **`ray_tick`**：每 tick 由射线实体（`marker` / `area_effect_cloud`）作为 `@s` 执行。
   清除上次的命中 tag，从 `@s` 的 `raycast_x0/y0/z0` 读取运动向量，计算射线点相对
   当前方块的位置（`%1000`）与方块原点。
2. **`recurse`**：递归核心。对当前方块做碰撞箱检测（`blockCollision`），累计行进距离，
   按优先级判断结束条件（递归上限 / 命中实体 / 到达距离上限 / 撞到方块 / 继续下一个方块）。
   用 `#return` 守卫分数模拟 MRCD 的 `return run` 短路语义。
3. **`cube`**：给定方块 AABB（`#box_x0..z1`），按射线方向选择要检测的面，调用
   `calculate` 求平面-直线交点，做边界条件判定，命中则打 `raycast_touch_<面>` tag。
4. **`calculate`**：直线方程 `(x-x1)/x0 = (y-y1)/y0 = (z-z1)/z0` 与坐标平面求交。
5. **`air`**：射线未撞到碰撞箱时，把交点推到方块出射面，使射线继续推进。
6. **`sort` / `types`**：方块分类（solid / player_can_pass / air）与各类方块的碰撞箱定义。

命中后射线实体带 `raycast_touch_edge` + `raycast_touch_<x_plus|x_minus|...>` tag，
其坐标即命中点。

## 使用

```sh
# 在仓库根编译
pnpm cli --root ./tsmc
# 产物在 tsmc/dist/raycast/
```

把 `dist/raycast/` 复制进存档 `datapacks/`，`/reload` 后：
手持**木棍**的玩家会发射一条射线（0.5 格/tick，持续 5 格），命中方块/实体处生成火焰粒子。

## 与编译器内置 `raycast()` 的区别

tsmc 标准库另有一个内置的 `raycast()` 高层 API（`packages/stdlib`），
与本模块**无关**——本模块是用 tsmc **源语言**逐函数复刻 MRCD 的独立数据包，
不使用 `direct_run`，全部走类型化命令 API。

## 源码结构

按功能划分为四个子目录：

| 文件 | 对应 MRCD | 说明 |
| --- | --- | --- |
| **`sys/`** | — | 系统常量与初始化 |
| `sys/sys.ts` | `mrcd_system` 等 | objective / holder / tag 常量 |
| `sys/score.ts` | — | scoreboard 宏辅助（编译期内联） |
| `sys/init.ts` | `private/init` | objective + 常量初始化 |
| `sys/tags.ts` | — | 方块/实体类型标签定义 |
| **`core/`** | — | 算法核心 |
| `core/ray-tick.ts` | `ray_tick` | 每 tick 入口 |
| `core/recurse.ts` | `recurse` + `continue/*` + `end/*` | 递归驱动 + 结束条件 |
| `core/cube.ts` | `cube/*` | 单 AABB 面检测 |
| `core/complex-cube.ts` | `complex_cube/*` | 多 AABB 方块（marker + 选最近） |
| `core/calculate.ts` | `calculate/{x,y,z}` | 平面-直线求交 |
| `core/air.ts` | `types/air/*` | 射线穿过方块的出射面推进 |
| **`blocks/`** | — | 方块分类与碰撞箱 |
| `blocks/sort.ts` | `sort/*` + `block_collision` | 方块分类分派 |
| `blocks/types.ts` | `types/*` | 方块碰撞箱定义（`box()` / `boxComplex()` 宏） |
| **`entity/`** | — | 实体碰撞 |
| `entity/entity-collision.ts` | `recurse/entity_collision/*` | 实体命中检测（体积选择器 + 小步推进） |
| **根目录** | — | 入口与示例 |
| `index.ts` | — | 数据包入口（`init` + `defineTags` + `tick`） |
| `example.ts` | — | 手持木棍发射射线的示例 |
| `tags.ts` | `tags/*` | block / entity_type 标签 |
| `example.ts` | `example/*` | 木棍发射示例 |

## 状态

- ✅ **核心射线系统**：平面求交、递归推进、方块分类、air 出射、结束条件。
- ✅ **多碰撞箱方块**（`complex_cube`）：楼梯、栅栏、玻璃板/铁栏杆、**墙**。
- ✅ **实体命中检测**（`entity_collision`）：体积选择器 + 0.334 格小步推进 + 最近实体。
- ✅ **方块碰撞箱**：完整方块、台阶、楼梯、栅栏、玻璃板、墙、**门、活板门** + 单形态
  （地毯/压力板/雪层/蛋糕/仙人掌/荷叶/农田等）。
- 🚧 后续可精细化：楼梯 inner/outer 转角、更多小方块精确碰撞箱、
  完整版子版本方块碰撞箱。
