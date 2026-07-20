import type { IrExecuteClause, IrStatement } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { toLoc } from "../loc.js";
import { tryFold } from "../expression.js";
import { translateCondition } from "./condition.js";
import type { LowerStatementsFn } from "./condition.js";

export function lowerExecute(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "Execute" }>,
  out: string[],
  lowerStatements: LowerStatementsFn,
): void {
  const setup: string[] = [];
  const parts: string[] = [];

  for (const clause of stmt.clauses) {
    const part = lowerClause(ctx, clause, setup);
    if (part === undefined) return;
    parts.push(part);
  }

  const buf: string[] = [];
  lowerStatements(ctx, stmt.run, buf);
  if (buf.length === 0) {
    return;
  }

  out.push(...setup);
  const clauseStr = parts.join(" ");
  if (buf.length === 1) {
    out.push(ctx.profile.executeRun(clauseStr, buf[0]!));
    return;
  }
  const fnName = ctx.freshId("execute");
  const fnId = ctx.addFunction(fnName, buf);
  out.push(ctx.profile.executeRunFunction(clauseStr, fnId));
}

function lowerClause(
  ctx: CodegenContext,
  clause: IrExecuteClause,
  setup: string[],
): string | undefined {
  switch (clause.kind) {
    case "as":
    case "at":
    case "positioned": {
      const value = tryFold(clause.arg, ctx);
      if (typeof value !== "string") {
        ctx.error(
          `execute .${clause.kind}() argument must be a string literal`,
          toLoc(clause.arg),
        );
        return undefined;
      }
      if (clause.kind === "as") return ctx.profile.executeAs(value);
      if (clause.kind === "at") return ctx.profile.executeAt(value);
      return ctx.profile.executePositioned(value);
    }
    case "if":
    case "unless": {
      const cond = translateCondition(ctx, clause.test);
      if (cond === undefined) {
        ctx.error(
          `execute .${clause.kind}() only supports numeric comparison or string equality conditions yet`,
          toLoc(clause.test),
        );
        return undefined;
      }
      setup.push(...cond.setup);
      return clause.kind === "if" ? cond.clause.positive : cond.clause.negative;
    }
    case "ifBlock":
    case "unlessBlock": {
      const pos = tryFold(clause.pos, ctx);
      const block = tryFold(clause.block, ctx);
      if (typeof pos !== "string" || typeof block !== "string") {
        ctx.error(
          `execute .${clause.kind}() arguments must be string literals`,
          toLoc(clause.pos),
        );
        return undefined;
      }
      return ctx.profile.executeIfBlock(
        pos,
        block,
        clause.kind === "unlessBlock",
      );
    }
    case "ifEntity":
    case "unlessEntity": {
      const selector = tryFold(clause.arg, ctx);
      if (typeof selector !== "string") {
        ctx.error(
          `execute .${clause.kind}() argument must be a string literal`,
          toLoc(clause.arg),
        );
        return undefined;
      }
      return ctx.profile.executeIfEntity(
        selector,
        clause.kind === "unlessEntity",
      );
    }
    case "ifRaw":
    case "unlessRaw": {
      const raw = tryFold(clause.arg, ctx);
      if (typeof raw !== "string") {
        ctx.error(
          `execute .${clause.kind}() argument must be a string literal`,
          toLoc(clause.arg),
        );
        return undefined;
      }
      return `${clause.kind === "unlessRaw" ? "unless" : "if"} ${raw}`;
    }
    case "raw": {
      const raw = tryFold(clause.arg, ctx);
      if (typeof raw !== "string") {
        ctx.error("execute .raw() argument must be a string literal", toLoc(clause.arg));
        return undefined;
      }
      return raw;
    }
    case "storeResult":
    case "storeSuccess": {
      const spec = tryFold(clause.arg, ctx);
      if (typeof spec !== "string") {
        ctx.error(
          `execute .${clause.kind}() argument must be a string literal`,
          toLoc(clause.arg),
        );
        return undefined;
      }
      return `store ${clause.kind === "storeResult" ? "result" : "success"} ${spec}`;
    }
  }
}
