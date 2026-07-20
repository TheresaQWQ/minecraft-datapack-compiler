import { tick, execute, scoreboard } from "@mc-compiler/stdlib";
import { init, defineTags } from "@tsmc/raycast";
import {
  USE_OBJ,
  WAND_USER,
  USE_CRITERION,
  LIFE_OBJ,
  BULLET_SEL,
} from "./config";
import { spawnRay } from "./spawn";
import { tickRay } from "./hit";
import "./assets.js";

init();
defineTags();
scoreboard.objectives.add(USE_OBJ, USE_CRITERION);
scoreboard.objectives.add(LIFE_OBJ, "dummy");

tick(() => {
  execute().as(WAND_USER).at("@s").run(spawnRay);
  scoreboard.players.reset("@a", USE_OBJ);
  execute().as(BULLET_SEL).at("@s").run(tickRay);
});
