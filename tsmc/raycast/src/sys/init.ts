import { scoreboard } from "@mc-compiler/stdlib";
import { SYS, VX, VY, VZ } from "./sys";
import { set } from "./score";

export function init(): void {
  scoreboard.objectives.add(VX, "dummy");
  scoreboard.objectives.add(VY, "dummy");
  scoreboard.objectives.add(VZ, "dummy");
  scoreboard.objectives.add(SYS, "dummy");

  set("#installed", 1);
  set("#recursion_limit", 256);

  set("#n2", 2);
  set("#n16", 16);
  set("#n256", 256);
  set("#n65536", 65536);
  set("#n2147483648", -2147483648);
  set("#nm1", -1);
  set("#n11", 11);
  set("#n15", 15);
  set("#n1000", 1000);
  set("#n3129871", 3129871);
  set("#n42317861", 42317861);
  set("#n116129781", 116129781);

  set("#2", 2);
  set("#4", 4);
  set("#1000", 1000);
  set("#-1", -1);
}
