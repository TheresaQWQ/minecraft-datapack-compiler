import type { IrStatement } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { toLoc } from "../loc.js";
import { lowerExpressionStatement } from "./expression-statement.js";
import { lowerVariable } from "./variable.js";
import { lowerCommand } from "./command.js";
import { lowerIf } from "./condition.js";
import { lowerExecute } from "./execute.js";
import { lowerScoreboard } from "./scoreboard.js";
import { lowerData } from "./data.js";
import { lowerSimpleCommand } from "./simple-command.js";
import { lowerFunctionDecl } from "./function-decl.js";
import { lowerFunctionCall } from "./function-call.js";
import { lowerReturn } from "./return.js";
import { lowerWhile, lowerFor, lowerBreak, lowerContinue } from "./loop.js";
import { emitResource } from "../../emit/resources.js";

export function lowerStatements(
  ctx: CodegenContext,
  body: readonly IrStatement[],
  out: string[],
): void {
  for (const stmt of body) {
    lowerStatement(ctx, stmt, out);
  }
}

export function lowerStatement(
  ctx: CodegenContext,
  stmt: IrStatement,
  out: string[],
): void {
  switch (stmt.kind) {
    case "VariableDeclaration":
      lowerVariable(ctx, stmt, out);
      return;

    case "Command":
      lowerCommand(ctx, stmt, out);
      return;

    case "If":
      lowerIf(ctx, stmt, out, lowerStatements);
      return;

    case "While":
      lowerWhile(ctx, stmt, out, lowerStatements);
      return;

    case "For":
      lowerFor(ctx, stmt, out, lowerStatements);
      return;

    case "Break":
      lowerBreak(ctx, stmt, out);
      return;

    case "Continue":
      lowerContinue(ctx, stmt, out);
      return;

    case "Return":
      lowerReturn(ctx, stmt, out);
      return;

    case "Execute":
      lowerExecute(ctx, stmt, out, lowerStatements);
      return;

    case "Scoreboard":
      lowerScoreboard(ctx, stmt, out);
      return;

    case "Data":
      lowerData(ctx, stmt, out);
      return;

    case "SimpleCommand":
      lowerSimpleCommand(ctx, stmt, out);
      return;

    case "Block":
      lowerStatements(ctx, stmt.body, out);
      return;

    case "TickHandler":
      lowerStatements(ctx, stmt.body, ctx.tick);
      return;

    case "ExpressionStatement":
      lowerExpressionStatement(ctx, stmt, out);
      return;

    case "FunctionDecl":
      lowerFunctionDecl(ctx, stmt);
      return;

    case "FunctionCall":
      lowerFunctionCall(ctx, stmt, out);
      return;

    case "ResourceDecl": {
      const file = emitResource(ctx, stmt);
      if (file !== undefined) {
        if (Array.isArray(file)) {
          for (const f of file) {
            if (f.kind === "datapack-json") {
              ctx.addResourceFile(f.path, f.content);
            } else {
              ctx.addAssetFile(f.path, f.content);
            }
          }
        } else if (file.kind === "datapack-json") {
          ctx.addResourceFile(file.path, file.content);
        } else {
          ctx.addAssetFile(file.path, file.content);
        }
      }
      return;
    }

    case "Unknown":
      ctx.warn(`Skipping unmodeled statement: ${stmt.astType}`, toLoc(stmt));
      return;
  }
}
