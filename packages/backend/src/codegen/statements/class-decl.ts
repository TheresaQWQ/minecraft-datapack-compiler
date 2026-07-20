import type { IrClassDecl } from "@mc-compiler/ir";
import type {
  ClassFieldInfo,
  ClassInfo,
  ClassMethodInfo,
  CodegenContext,
  VarKind,
} from "../context.js";
import { lowerStatements } from "./index.js";
import { computeLiveAcrossCalls } from "./liveness.js";

export function methodUserName(className: string, method: string): string {
  return `${className}#${method}`;
}

function sanitize(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
}

export function registerClassSignature(
  ctx: CodegenContext,
  cls: IrClassDecl,
): void {
  const fields: ClassFieldInfo[] = cls.fields.map((f) => ({
    name: f.name,
    kind: f.fieldKind as VarKind,
  }));

  const methods = new Map<string, ClassMethodInfo>();
  for (const method of cls.methods) {
    const userName = methodUserName(cls.name, method.name);
    const fnName = ctx.freshId(
      `m_${sanitize(cls.name)}_${sanitize(method.name)}`,
    );
    const fnId = `${ctx.names.namespace}:${fnName}`;
    ctx.reserveUserFunction(
      userName,
      method.params.map((p) => p.name),
      fnName,
      fnId,
    );
    methods.set(method.name, {
      userName,
      name: method.name,
      params: method.params.map((p) => p.name),
    });
  }

  const info: ClassInfo = { name: cls.name, fields, methods, decl: cls };
  ctx.defineClass(info);
}

export function lowerClassDecl(ctx: CodegenContext, cls: IrClassDecl): void {
  for (const method of cls.methods) {
    const userName = methodUserName(cls.name, method.name);
    const info = ctx.getUserFunction(userName);
    const recursive = info?.recursive === true;

    ctx.enterFunctionScope(userName, recursive);
    const prevClass = ctx.currentClassName;
    const prevInstance = ctx.currentInstance;
    ctx.currentClassName = cls.name;
    ctx.currentInstance = undefined;

    const prevLive = ctx.liveAcross;
    ctx.liveAcross = recursive
      ? computeLiveAcrossCalls(method.body)
      : undefined;

    const paramKinds = info?.paramKinds;
    method.params.forEach((param, i) => {
      ctx.declareVar(param.name, paramKinds?.[i] ?? "unknown");
    });

    const fnBody: string[] = [];
    lowerStatements(ctx, method.body, fnBody);
    ctx.emitReservedFunction(userName, fnBody);

    ctx.liveAcross = prevLive;
    ctx.currentClassName = prevClass;
    ctx.currentInstance = prevInstance;
    ctx.exitFunctionScope();
  }
}
