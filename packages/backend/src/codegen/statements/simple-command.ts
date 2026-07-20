import type {
  IrExpression,
  IrSourceLocation,
  IrStatement,
} from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { toLoc } from "../loc.js";
import { tryFold } from "../expression.js";
import { foldJson } from "../../emit/resources.js";

export function lowerSimpleCommand(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "SimpleCommand" }>,
  out: string[],
): void {
  const cmd = build(ctx, stmt);
  if (cmd !== undefined) out.push(cmd);
}

function build(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "SimpleCommand" }>,
): string | undefined {
  const b = new Builder(ctx, stmt.name, stmt.args, toLoc(stmt));
  switch (stmt.name) {
    case "summon":
      b.str(0, true);
      b.str(1, false);
      b.nbt(2, false);
      return b.done(1);
    case "tp":
    case "teleport":
      b.str(0, true);
      b.str(1, false);
      return b.done(1);
    case "give":
      b.str(0, true);
      b.str(1, true);
      b.num(2, false);
      return b.done(2);
    case "clear":
      b.str(0, false);
      b.str(1, false);
      b.num(2, false);
      return b.done(0);
    case "setblock":
      b.str(0, true);
      b.str(1, true);
      b.str(2, false);
      return b.done(2);
    case "tag":
      b.str(0, true);
      b.str(1, true);
      b.str(2, true);
      return b.done(3);
    case "kill":
      b.str(0, false);
      return b.done(0);
    case "fill":
      b.str(0, true);
      b.str(1, true);
      b.str(2, true);
      b.str(3, false);
      return b.done(3);
    case "particle":
      b.str(0, true);
      b.str(1, false);
      return b.done(1);
    case "playsound":
      b.str(0, true);
      b.str(1, true);
      b.str(2, true);
      b.str(3, false);
      return b.done(3);
    case "effect":
      return effect(ctx, b, stmt.args, toLoc(stmt));
    default:
      ctx.error(`Unsupported command: ${stmt.name}`, toLoc(stmt));
      return undefined;
  }
}

function effect(
  ctx: CodegenContext,
  b: Builder,
  args: readonly IrExpression[],
  stmtLoc: IrSourceLocation | undefined,
): string | undefined {
  const action = args[0] !== undefined ? tryFold(args[0], ctx) : undefined;
  if (action !== "give" && action !== "clear") {
    ctx.error(
      'effect first argument must be the string literal "give" or "clear"',
      args[0] !== undefined ? toLoc(args[0]) : stmtLoc,
    );
    return undefined;
  }
  b.literal(action);
  if (action === "give") {
    b.str(1, true);
    b.str(2, true);
    b.num(3, false);
    b.num(4, false);
    return b.done(3);
  }
  b.str(1, true);
  b.str(2, false);
  return b.done(2);
}

class Builder {
  private readonly parts: string[] = [];
  private failed = false;
  private stopped = false;

  constructor(
    private readonly ctx: CodegenContext,
    private readonly name: string,
    private readonly args: readonly IrExpression[],
    private readonly stmtLoc: IrSourceLocation | undefined,
  ) {}

  literal(value: string): void {
    if (this.failed || this.stopped) return;
    this.parts.push(value);
  }

  str(i: number, required: boolean): void {
    if (this.failed || this.stopped) return;
    const arg = this.args[i];
    if (arg === undefined) {
      if (required) this.missing(i);
      else this.stopped = true;
      return;
    }
    const v = tryFold(arg, this.ctx);
    if (typeof v !== "string") {
      this.ctx.error(
        `${this.name} argument ${i + 1} must be a string literal`,
        toLoc(arg),
      );
      this.failed = true;
      return;
    }
    this.parts.push(v);
  }

  num(i: number, required: boolean): void {
    if (this.failed || this.stopped) return;
    const arg = this.args[i];
    if (arg === undefined) {
      if (required) this.missing(i);
      else this.stopped = true;
      return;
    }
    const v = tryFold(arg, this.ctx);
    if (typeof v !== "number") {
      this.ctx.error(
        `${this.name} argument ${i + 1} must be a numeric literal`,
        toLoc(arg),
      );
      this.failed = true;
      return;
    }
    this.parts.push(String(v));
  }

  nbt(i: number, required: boolean): void {
    if (this.failed || this.stopped) return;
    const arg = this.args[i];
    if (arg === undefined) {
      if (required) this.missing(i);
      else this.stopped = true;
      return;
    }
    const json = foldJson(arg, this.ctx);
    if (json === undefined) {
      this.ctx.error(
        `${this.name} argument ${i + 1} must be a compile-time foldable static value`,
        toLoc(arg),
      );
      this.failed = true;
      return;
    }
    this.parts.push(JSON.stringify(json));
  }

  done(minRequired: number): string | undefined {
    if (this.failed) return undefined;
    if (this.parts.length < minRequired) {
      this.ctx.error(`${this.name} is missing required arguments`, this.stmtLoc);
      return undefined;
    }
    return this.parts.length > 0
      ? `${this.name} ${this.parts.join(" ")}`
      : this.name;
  }

  private missing(i: number): void {
    this.ctx.error(`${this.name} is missing argument ${i + 1}`, this.stmtLoc);
    this.failed = true;
  }
}
