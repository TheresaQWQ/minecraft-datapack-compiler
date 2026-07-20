# tsmc-dev

一个演示如何在自己的 tsmc 项目里**引用 [`@tsmc/raycast`](../tsmc/raycast)** 的示例数据包。

## 效果

**右键使用**自定义物品（**胡萝卜钓竿**，带 `custom_data={ray_wand:1b}`）时，
从眼睛沿视线发射一条射线（约 0.5 格/tick、持续约 6 格）：

- 命中**方块** → 命中点粒子 + `destroy` 破坏该方块（带掉落物）；
- 命中**生物** → 命中点粒子 + 造成 **1 点（半颗心）**伤害。

右键检测用 `minecraft.used:carrot_on_a_stick` 计分板准则，每 tick 消费后清零。

## 编译

```sh
# 仓库根目录
pnpm install                 # 首次：链接 workspace 依赖
pnpm cli --root ./dev        # 编译，产物在 dev/dist/dev_raycast/
```

把 `dev/dist/dev_raycast/` 复制进存档的 `datapacks/` 目录，`/reload` 后：

```mcfunction
# 获得魔杖
give @s minecraft:carrot_on_a_stick[minecraft:custom_data={ray_wand:1b}]
```

右键即可发射射线。

## 源码结构

| 文件 | 说明 |
| --- | --- |
| `src/config.ts` | 常量、选择器、objective 名，转出 raycast 的 sys 常量 |
| `src/spawn.ts` | `spawnRay`：眼睛沿视线生成射线实体 + 运动向量 |
| `src/hit.ts` | `tickRay`：推进射线 + 命中方块/生物处理 |
| `src/index.ts` | 入口：load 初始化 + 注册右键准则 + tick 驱动 |

## 实现要点

- **引用 raycast 核心**：CLI 模块解析只支持相对路径，裸包名 `@tsmc/raycast`
  不会被解析，因此用相对路径引用其源文件，且只取 `init`/`defineTags`/`rayTick`/`sys`，
  绕过 raycast 自带 `index.ts` 里的木棍示例。
- **右键触发**：`minecraft.used` 准则记录右键次数，选择器 `scores={dev_ray_use=1..}`
  过滤当 tick 右键的玩家，处理后 `reset` 清零。
- **命中生物**：射线实体加 `raycast_entity` 启用生物碰撞检测；被命中生物带
  `raycast_target_entity`，用 `damage @s 1 minecraft:magic`（stdlib 无 `damage` 内建，走 `direct_run`）。

