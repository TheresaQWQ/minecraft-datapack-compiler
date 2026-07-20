import type { IrStatement } from "@mc-compiler/ir";
import type { CodegenContext } from "../context.js";
import { lowerStatements } from "./index.js";
import { computeLiveAcrossCalls } from "./liveness.js";

export function registerFunctionSignature(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "FunctionDecl" }>,
): void {
  const { name, params } = stmt;
  const fnName = ctx.freshId(`fn_${sanitizeFnName(name)}`);
  const fnId = `${ctx.names.namespace}:${fnName}`;
  ctx.reserveUserFunction(
    name,
    params.map((p) => p.name),
    fnName,
    fnId,
  );
}

export function lowerFunctionDecl(
  ctx: CodegenContext,
  stmt: Extract<IrStatement, { kind: "FunctionDecl" }>,
): void {
  const { name, params, body } = stmt;
  const info = ctx.getUserFunction(name);
  const recursive = info?.recursive === true;

  ctx.enterFunctionScope(name, recursive);

  const prevLive = ctx.liveAcross;
  ctx.liveAcross = recursive ? computeLiveAcrossCalls(body) : undefined;

  const paramKinds = info?.paramKinds;
  params.forEach((param, i) => {
    ctx.declareVar(param.name, paramKinds?.[i] ?? "unknown");
  });

  const fnBody: string[] = [];
  lowerStatements(ctx, body, fnBody);

  ctx.emitReservedFunction(name, fnBody);

  ctx.liveAcross = prevLive;
  ctx.exitFunctionScope();
}

function sanitizeFnName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
}
