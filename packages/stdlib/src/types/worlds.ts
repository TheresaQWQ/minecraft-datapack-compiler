/**
 * `tick`: registers a callback that runs once per game tick (1/20 second).
 * The callback body is compiled into the datapack's `tick.mcfunction`,
 * triggered by the `minecraft:tick` function tag.
 *
 * @example
 * tick(() => {
 *   tellraw({ text: "tick!", color: "green" });
 * });
 */
export function __tsmc__tick(fn: () => void): void {
  void fn;
}

export { __tsmc__tick as tick };
