export {
  SYS,
  VX,
  VY,
  VZ,
  VAR0,
  VAR1,
  VAR2,
  T_TOUCH_EDGE,
  T_TOUCH_ENTITY,
  T_TARGET_ENTITY,
  T_IGNORE,
  T_ENTITY,
} from "@tsmc/raycast";

export const T_BULLET = "dev_ray_bullet";
export const T_SPAWN = "dev_ray_spawn";

export const RAY_SPEED = 2;
export const RAY_DURATION = 16;

export const LIFE_OBJ = "dev_ray_life";
export const USE_OBJ = "dev_ray_use";
export const WAND_ITEM = "minecraft:carrot_on_a_stick";
export const USE_CRITERION = "minecraft.used:minecraft.carrot_on_a_stick";

export const WAND_USER = `@a[scores={${USE_OBJ}=1..},nbt={SelectedItem:{id:"${WAND_ITEM}",components:{"minecraft:custom_data":{ray_wand:1b}}}}]`;

export const SPAWN_SEL = `@e[tag=${T_SPAWN},limit=1]`;
export const BULLET_SEL = `@e[tag=${T_BULLET}]`;
