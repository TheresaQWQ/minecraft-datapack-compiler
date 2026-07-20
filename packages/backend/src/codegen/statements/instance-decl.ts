import type {
  IrClassMethod,
  IrExpression,
  IrNew,
  IrSourceLocation,
} from "@mc-compiler/ir";
import type { CodegenContext, VarKind } from "../context.js";
import { tryFold } from "../expression.js";
import { toLoc } from "../loc.js";
import { lowerStatements } from "./index.js";
import { materializeScore } from "./score.js";
import { bindStaticArg } from "./arg-binding.js";

export function lowerInstanceDecl(
  ctx: CodegenContext,
  instVar: string,
  neu: IrNew,
  out: string[],
): void {
  const cls = ctx.getClass(neu.className);
  if (cls === undefined) {
    ctx.warn(`Instantiating unknown class: ${neu.className}`, toLoc(neu));
    return;
  }
  ctx.defineInstance(instVar, neu.className);

  for (const field of cls.fields) {
    const varName = ctx.instanceFieldVar(instVar, field.name);
    ctx.declareVar(varName, field.kind);
    const decl = cls.decl.fields.find((f) => f.name === field.name);
    const defaultExpr = decl?.default;
    if (defaultExpr !== undefined) {
      initField(ctx, varName, field.kind, defaultExpr, out);
    } else if (field.kind === "number") {
      out.push(ctx.profile.setNumberVar(varName, ctx.names.objective, 0));
    }
  }

  if (cls.decl.ctor !== undefined) {
    inlineConstructor(
      ctx,
      instVar,
      neu.className,
      cls.decl.ctor,
      neu.args,
      out,
      toLoc(neu),
    );
  }
}

function initField(
  ctx: CodegenContext,
  varName: string,
  kind: VarKind,
  expr: IrExpression,
  out: string[],
): void {
  if (kind === "number") {
    const setup: string[] = [];
    const src = materializeScore(ctx, expr, setup);
    if (src === undefined) {
      ctx.warn(`Field ${varName} default value cannot be evaluated`, toLoc(expr));
      return;
    }
    out.push(...setup);
    out.push(
      ctx.profile.operationNumberVar(
        varName,
        ctx.names.objective,
        "=",
        src,
        ctx.names.objective,
      ),
    );
    return;
  }
  const folded = tryFold(expr, ctx);
  if (
    typeof folded === "string" ||
    typeof folded === "boolean" ||
    folded === null
  ) {
    const cmd = ctx.profile.setStringVar(ctx.names.storage, varName, folded);
    if (cmd !== undefined) out.push(cmd);
    return;
  }
  ctx.warn(`Field ${varName} default value type is not supported yet`, toLoc(expr));
}

function inlineConstructor(
  ctx: CodegenContext,
  instVar: string,
  className: string,
  ctor: IrClassMethod,
  args: readonly IrExpression[],
  out: string[],
  neuLoc: IrSourceLocation | undefined,
): void {
  const prevInstance = ctx.currentInstance;
  const prevClass = ctx.currentClassName;
  ctx.currentInstance = { varName: instVar, className };
  ctx.currentClassName = undefined;

  ctx.enterFunctionScope(`ctor_${instVar}`, false);
  ctx.pushStaticScope();

  ctor.params.forEach((param, i) => {
    const arg = args[i];
    if (arg === undefined) {
      ctx.warn(`Constructor parameter ${param.name} is missing an argument`, neuLoc);
      return;
    }
    bindStaticArg(ctx, param.name, arg, out);
  });

  lowerStatements(ctx, ctor.body, out);

  ctx.popStaticScope();
  ctx.exitFunctionScope();
  ctx.currentInstance = prevInstance;
  ctx.currentClassName = prevClass;
}
