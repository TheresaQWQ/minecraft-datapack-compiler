import type {
  IrExpression,
  IrSourceLocation,
  IrStatement,
} from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { toLoc } from "../loc.js";
import { tryFold } from "../expression.js";

const OPERATIONS: ReadonlySet<string> = new Set([
  "=",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "><",
  "<",
  ">",
]);

export function lowerScoreboard(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Scoreboard" }>,
  out: string[],
): void {
  switch (stmt.action) {
    case "objectives.add":
      return objectivesAdd(ctx, stmt, out);
    case "objectives.remove":
      return objectivesRemove(ctx, stmt, out);
    case "players.get":
      return playersGet(ctx, stmt, out);
    case "players.set":
    case "players.add":
    case "players.remove":
      return playersSetAddRemove(ctx, stmt, out);
    case "players.reset":
      return playersReset(ctx, stmt, out);
    case "players.operation":
      return playersOperation(ctx, stmt, out);
    default:
      ctx.error(`Unsupported scoreboard action: ${stmt.action}`, toLoc(stmt));
  }
}

function str(
  ctx: CodegenContext,
  args: readonly IrExpression[],
  i: number,
  action: string,
  stmtLoc: IrSourceLocation | undefined,
): string | undefined {
  const arg = args[i];
  if (arg === undefined) {
    ctx.error(`scoreboard ${action} is missing argument ${i + 1}`, stmtLoc);
    return undefined;
  }
  const v = tryFold(arg, ctx);
  if (typeof v !== "string") {
    ctx.error(
      `scoreboard ${action} argument ${i + 1} must be a string literal`,
      toLoc(arg),
    );
    return undefined;
  }
  return v;
}

function num(
  ctx: CodegenContext,
  args: readonly IrExpression[],
  i: number,
  action: string,
  stmtLoc: IrSourceLocation | undefined,
): number | undefined {
  const arg = args[i];
  if (arg === undefined) {
    ctx.error(`scoreboard ${action} is missing argument ${i + 1}`, stmtLoc);
    return undefined;
  }
  const v = tryFold(arg, ctx);
  if (typeof v !== "number") {
    ctx.error(
      `scoreboard ${action} argument ${i + 1} must be a numeric literal`,
      toLoc(arg),
    );
    return undefined;
  }
  return v;
}

function objectivesAdd(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Scoreboard" }>,
  out: string[],
): void {
  const name = str(ctx, stmt.args, 0, stmt.action, toLoc(stmt));
  const criteria = str(ctx, stmt.args, 1, stmt.action, toLoc(stmt));
  if (name === undefined || criteria === undefined) return;
  let display: string | undefined;
  if (stmt.args[2] !== undefined) {
    const d = tryFold(stmt.args[2], ctx);
    if (typeof d !== "string") {
      ctx.error(
        `scoreboard ${stmt.action} display name must be a string literal`,
        toLoc(stmt.args[2]),
      );
      return;
    }
    display = ctx.profile.serializeComponent(d);
  }
  out.push(ctx.profile.scoreboardObjectiveAdd(name, criteria, display));
}

function objectivesRemove(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Scoreboard" }>,
  out: string[],
): void {
  const name = str(ctx, stmt.args, 0, stmt.action, toLoc(stmt));
  if (name === undefined) return;
  out.push(ctx.profile.scoreboardObjectiveRemove(name));
}

function playersSetAddRemove(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Scoreboard" }>,
  out: string[],
): void {
  const target = str(ctx, stmt.args, 0, stmt.action, toLoc(stmt));
  const objective = str(ctx, stmt.args, 1, stmt.action, toLoc(stmt));
  const value = num(ctx, stmt.args, 2, stmt.action, toLoc(stmt));
  if (target === undefined || objective === undefined || value === undefined)
    return;

  if (stmt.action === "players.set") {
    out.push(ctx.profile.setNumberVar(target, objective, value));
    return;
  }
  const delta = stmt.action === "players.add" ? value : -value;
  out.push(ctx.profile.addNumberVar(target, objective, delta));
}

function playersGet(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Scoreboard" }>,
  out: string[],
): void {
  const target = str(ctx, stmt.args, 0, stmt.action, toLoc(stmt));
  const objective = str(ctx, stmt.args, 1, stmt.action, toLoc(stmt));
  if (target === undefined || objective === undefined) return;
  out.push(`scoreboard players get ${target} ${objective}`);
}

function playersReset(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Scoreboard" }>,
  out: string[],
): void {
  const target = str(ctx, stmt.args, 0, stmt.action, toLoc(stmt));
  if (target === undefined) return;
  let objective: string | undefined;
  if (stmt.args[1] !== undefined) {
    const o = tryFold(stmt.args[1], ctx);
    if (typeof o !== "string") {
      ctx.error(
        `scoreboard ${stmt.action} objective must be a string literal`,
        toLoc(stmt.args[1]),
      );
      return;
    }
    objective = o;
  }
  out.push(ctx.profile.scoreboardPlayersReset(target, objective));
}

function playersOperation(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Scoreboard" }>,
  out: string[],
): void {
  const target = str(ctx, stmt.args, 0, stmt.action, toLoc(stmt));
  const objective = str(ctx, stmt.args, 1, stmt.action, toLoc(stmt));
  const op = str(ctx, stmt.args, 2, stmt.action, toLoc(stmt));
  const source = str(ctx, stmt.args, 3, stmt.action, toLoc(stmt));
  const sourceObjective = str(ctx, stmt.args, 4, stmt.action, toLoc(stmt));
  if (
    target === undefined ||
    objective === undefined ||
    op === undefined ||
    source === undefined ||
    sourceObjective === undefined
  ) {
    return;
  }
  if (!OPERATIONS.has(op)) {
    ctx.error(
      `Unsupported scoreboard players operation operator: ${op}`,
      toLoc(stmt),
    );
    return;
  }
  if (
    op === "=" ||
    op === "+=" ||
    op === "-=" ||
    op === "*=" ||
    op === "/=" ||
    op === "%="
  ) {
    out.push(
      ctx.profile.operationNumberVar(
        target,
        objective,
        op,
        source,
        sourceObjective,
      ),
    );
    return;
  }
  out.push(
    `scoreboard players operation ${target} ${objective} ${op} ${source} ${sourceObjective}`,
  );
}
