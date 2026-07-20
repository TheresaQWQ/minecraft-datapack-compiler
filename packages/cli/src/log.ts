const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
} as const;

const noColor =
  process.env.NO_COLOR !== undefined && process.env.NO_COLOR !== "";

function paint(color: string, text: string): string {
  return noColor ? text : `${color}${text}${C.reset}`;
}

function timestamp(): string {
  const d = new Date();
  const pad = (n: number, len = 2) => n.toString().padStart(len, "0");
  const h = pad(d.getHours());
  const m = pad(d.getMinutes());
  const s = pad(d.getSeconds());
  const ms = pad(d.getMilliseconds(), 3);
  return `${h}:${m}:${s}.${ms}`;
}

function prefix(): string {
  return `${paint(C.magenta, "tsmc")} ${paint(C.gray, timestamp())}`;
}

export function info(...args: unknown[]): void {
  const msg = args.join(" ");
  console.log(`${prefix()} ${paint(C.cyan, msg)}`);
}

export function success(...args: unknown[]): void {
  const msg = args.join(" ");
  console.log(`${prefix()} ${paint(C.green, "✓")} ${paint(C.green, msg)}`);
}

export function warn(...args: unknown[]): void {
  const msg = args.join(" ");
  console.log(`${prefix()} ${paint(C.yellow, "⚠")} ${paint(C.yellow, msg)}`);
}

export function error(...args: unknown[]): void {
  const msg = args.join(" ");
  console.error(`${prefix()} ${paint(C.red, "✘")} ${paint(C.red, msg)}`);
}

export function stage(label: string): void {
  console.log(`${prefix()} ${paint(C.blue, label)}`);
}

export function detail(...args: unknown[]): void {
  const msg = args.join(" ");
  console.log(`  ${paint(C.gray, msg)}`);
}

export function fatal(...args: unknown[]): never {
  error(...args);
  process.exit(1);
}
