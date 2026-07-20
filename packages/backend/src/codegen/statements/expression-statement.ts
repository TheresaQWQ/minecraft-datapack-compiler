import type { IrExpression, IrStatement } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { toLoc } from "../loc.js";
import { tryFold, reportNoStringStorage } from "../expression.js";
import { numberVarName, materializeScore } from "./score.js";
import { emitUserCall } from "./function-call.js";
import { lowerMethodCall } from "./method-call.js";
import { resolveField } from "./class-member.js";
import { resolveClosure, inlineClosure } from "./closure.js";
import { lowerInstanceDecl } from "./instance-decl.js";

export function lowerExpressionStatement(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "ExpressionStatement" }>,
  out: string[],
): void {
  const expr = stmt.expression;
  if (expr.kind === "Update") {
    if (lowerUpdate(ctx, expr, out)) return;
  } else if (expr.kind === "Assign") {
    if (lowerAssign(ctx, expr, out)) return;
  } else if (expr.kind === "FunctionCallExpr") {
    emitUserCall(ctx, expr.callee, expr.args, out, expr);
    return;
  } else if (expr.kind === "MethodCall") {
    lowerMethodCall(ctx, expr, out);
    return;
  } else if (expr.kind === "New") {
    lowerInstanceDecl(ctx, `__anon_${ctx.freshId("inst")}`, expr, out);
    return;
  } else if (expr.kind === "Call") {
    const closure = resolveClosure(ctx, expr.callee);
    if (closure !== undefined) {
      inlineClosure(ctx, closure, expr.args, out);
      return;
    }
    if (expr.callee.kind === "Identifier") {
      emitUserCall(ctx, expr.callee.name, expr.args, out, expr);
      return;
    }
    return;
  }
  ctx.warn(`Top-level expression statement is not supported yet: ${expr.kind}`, toLoc(stmt));
}

function lowerUpdate(
  ctx: CodegenContext,
  expr: Extract<IrExpression, { kind: "Update" }>,
  out: string[],
): boolean {
  const name = numberVarName(ctx, expr.argument);
  if (name === undefined) return false;
  const delta = expr.operator === "++" ? 1 : -1;
  out.push(ctx.profile.addNumberVar(name, ctx.names.objective, delta));
  return true;
}

function lowerAssign(
  ctx: CodegenContext,
  expr: Extract<IrExpression, { kind: "Assign" }>,
  out: string[],
): boolean {
  const { operator, target, value } = expr;
  if (target.kind === "Member") {
    return lowerFieldAssign(ctx, operator, target, value, out);
  }
  if (target.kind !== "Identifier") return false;
  const kind = ctx.varKind(target.name);

  if (kind === "number") {
    const rhsVar = numberVarName(ctx, value);
    const rhsConst = tryFold(value, ctx);

    if (operator === "=") {
      if (typeof rhsConst === "number") {
        out.push(
          ctx.profile.setNumberVar(target.name, ctx.names.objective, rhsConst),
        );
        return true;
      }
      if (rhsVar !== undefined) {
        out.push(
          ctx.profile.operationNumberVar(
            target.name,
            ctx.names.objective,
            "=",
            rhsVar,
            ctx.names.objective,
          ),
        );
        return true;
      }
      const setup: string[] = [];
      const src = materializeScore(ctx, value, setup);
      if (src !== undefined) {
        out.push(...setup);
        out.push(
          ctx.profile.operationNumberVar(
            target.name,
            ctx.names.objective,
            "=",
            src,
            ctx.names.objective,
          ),
        );
        return true;
      }
      return false;
    }

    if (
      (operator === "+=" || operator === "-=") &&
      typeof rhsConst === "number"
    ) {
      const delta = operator === "+=" ? rhsConst : -rhsConst;
      out.push(
        ctx.profile.addNumberVar(target.name, ctx.names.objective, delta),
      );
      return true;
    }

    if (rhsVar !== undefined) {
      out.push(
        ctx.profile.operationNumberVar(
          target.name,
          ctx.names.objective,
          operator,
          rhsVar,
          ctx.names.objective,
        ),
      );
      return true;
    }
    return false;
  }

  if (kind === "string" && operator === "=") {
    const rhsConst = tryFold(value, ctx);
    if (
      typeof rhsConst === "string" ||
      typeof rhsConst === "boolean" ||
      rhsConst === null
    ) {
      const cmd = ctx.profile.setStringVar(
        ctx.names.storage,
        target.name,
        rhsConst,
      );
      if (cmd === undefined) {
        reportNoStringStorage(ctx, target.name, "variable", toLoc(target));
        return true;
      }
      out.push(cmd);
      return true;
    }
    if (value.kind === "Identifier" && ctx.varKind(value.name) === "string") {
      const cmd = ctx.profile.copyStorage(
        ctx.names.storage,
        target.name,
        value.name,
      );
      if (cmd !== undefined) out.push(cmd);
      return true;
    }
    if (value.kind === "FunctionCallExpr") {
      const ret = emitUserCall(ctx, value.callee, value.args, out, value);
      if (ret !== undefined && ret.kind === "string") {
        const cmd = ctx.profile.copyStorage(
          ctx.names.storage,
          target.name,
          ret.slot,
        );
        if (cmd !== undefined) out.push(cmd);
        return true;
      }
    }
  }
  return false;
}

function lowerFieldAssign(
  ctx: CodegenContext,
  operator: string,
  target: Extract<IrExpression, { kind: "Member" }>,
  value: IrExpression,
  out: string[],
): boolean {
  const resolved = resolveField(ctx, target);
  if (resolved === undefined) {
    ctx.warn("Cannot resolve field assignment target (this.field / instance.field)", toLoc(target));
    return true;
  }
  const { varName, kind } = resolved;

  if (kind === "number") {
    const obj = ctx.names.objective;
    const rhsConst = tryFold(value, ctx);
    if (operator === "=" && typeof rhsConst === "number") {
      out.push(ctx.profile.setNumberVar(varName, obj, rhsConst));
      return true;
    }
    if (
      (operator === "+=" || operator === "-=") &&
      typeof rhsConst === "number"
    ) {
      const delta = operator === "+=" ? rhsConst : -rhsConst;
      out.push(ctx.profile.addNumberVar(varName, obj, delta));
      return true;
    }
    const setup: string[] = [];
    const src = materializeScore(ctx, value, setup);
    if (src === undefined) {
      ctx.warn(`Field ${varName} assignment right-hand side is not supported yet`, toLoc(value));
      return true;
    }
    out.push(...setup);
    const op =
      operator === "="
        ? "="
        : operator === "+="
          ? "+="
          : operator === "-="
            ? "-="
            : operator === "*="
              ? "*="
              : operator === "/="
                ? "/="
                : operator === "%="
                  ? "%="
                  : undefined;
    if (op === undefined) {
      ctx.warn(`Field ${varName} does not support operator ${operator}`, toLoc(value));
      return true;
    }
    out.push(ctx.profile.operationNumberVar(varName, obj, op, src, obj));
    return true;
  }

  if (operator !== "=") {
    ctx.warn(`String field ${varName} only supports = assignment`, toLoc(value));
    return true;
  }
  const rhsConst = tryFold(value, ctx);
  if (
    typeof rhsConst === "string" ||
    typeof rhsConst === "boolean" ||
    rhsConst === null
  ) {
    const cmd = ctx.profile.setStringVar(ctx.names.storage, varName, rhsConst);
    if (cmd !== undefined) out.push(cmd);
    return true;
  }
  if (value.kind === "Identifier" && ctx.varKind(value.name) === "string") {
    const cmd = ctx.profile.copyStorage(ctx.names.storage, varName, value.name);
    if (cmd !== undefined) out.push(cmd);
    return true;
  }
  ctx.warn(`Field ${varName} string assignment right-hand side is not supported yet`, toLoc(value));
  return true;
}
