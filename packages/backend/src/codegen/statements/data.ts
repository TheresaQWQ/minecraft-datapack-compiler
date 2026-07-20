import type { IrExpression, IrSourceLocation, IrStatement } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import type { DataTargetKind } from "../../versions/profile.js";
import { toLoc } from "../loc.js";
import { tryFold } from "../expression.js";
import { foldJson } from "../../emit/resources.js";

export function lowerData(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Data" }>,
  out: string[],
): void {
  const dot = stmt.action.indexOf(".");
  const kind = stmt.action.slice(0, dot) as DataTargetKind;
  const op = stmt.action.slice(dot + 1);

  const id = str(ctx, stmt.args, 0, stmt.action, toLoc(stmt));
  if (id === undefined) return;

  const targetSpec = ctx.profile.dataTargetSpec(kind, id);
  if (targetSpec === undefined) {
    ctx.error(
      `Target version (format ${ctx.profile.format}) does not support data ${kind} (no data storage)`,
      toLoc(stmt),
    );
    return;
  }

  switch (op) {
    case "get":
      return dataGet(ctx, stmt, targetSpec, out);
    case "merge":
      return dataMerge(ctx, stmt, targetSpec, out);
    case "remove":
      return dataRemove(ctx, stmt, targetSpec, out);
    case "set":
      return dataSet(ctx, stmt, targetSpec, out);
    default:
      ctx.error(`Unsupported data operation: ${op}`, toLoc(stmt));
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
    ctx.error(`data ${action} is missing argument ${i + 1}`, stmtLoc);
    return undefined;
  }
  const v = tryFold(arg, ctx);
  if (typeof v !== "string") {
    ctx.error(
      `data ${action} argument ${i + 1} must be a string literal`,
      toLoc(arg),
    );
    return undefined;
  }
  return v;
}

function dataGet(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Data" }>,
  targetSpec: string,
  out: string[],
): void {
  let path: string | undefined;
  if (stmt.args[1] !== undefined) {
    const p = tryFold(stmt.args[1], ctx);
    if (typeof p !== "string") {
      ctx.error(
        `data ${stmt.action} path must be a string literal`,
        toLoc(stmt.args[1]),
      );
      return;
    }
    path = p;
  }
  let scale: number | undefined;
  if (stmt.args[2] !== undefined) {
    const s = tryFold(stmt.args[2], ctx);
    if (typeof s !== "number") {
      ctx.error(
        `data ${stmt.action} scale must be a numeric literal`,
        toLoc(stmt.args[2]),
      );
      return;
    }
    scale = s;
  }
  out.push(ctx.profile.dataGet(targetSpec, path, scale));
}

function dataMerge(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Data" }>,
  targetSpec: string,
  out: string[],
): void {
  const nbtArg = stmt.args[1];
  if (nbtArg === undefined) {
    ctx.error(`data ${stmt.action} is missing the NBT argument`, toLoc(stmt));
    return;
  }
  const json = foldJson(nbtArg, ctx);
  if (json === undefined) {
    ctx.error(
      `data ${stmt.action} NBT must be a compile-time foldable static value`,
      toLoc(nbtArg),
    );
    return;
  }
  out.push(ctx.profile.dataMerge(targetSpec, JSON.stringify(json)));
}

function dataRemove(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Data" }>,
  targetSpec: string,
  out: string[],
): void {
  const path = str(ctx, stmt.args, 1, stmt.action, toLoc(stmt));
  if (path === undefined) return;
  out.push(ctx.profile.dataRemove(targetSpec, path));
}

function dataSet(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Data" }>,
  targetSpec: string,
  out: string[],
): void {
  const path = str(ctx, stmt.args, 1, stmt.action, toLoc(stmt));
  if (path === undefined) return;
  const valueArg = stmt.args[2];
  if (valueArg === undefined) {
    ctx.error(`data ${stmt.action} is missing the value argument`, toLoc(stmt));
    return;
  }
  const json = foldJson(valueArg, ctx);
  if (json === undefined) {
    ctx.error(
      `data ${stmt.action} value must be a compile-time foldable static value`,
      toLoc(valueArg),
    );
    return;
  }
  out.push(
    ctx.profile.dataModifySetValue(targetSpec, path, JSON.stringify(json)),
  );
}
