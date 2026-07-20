import type { IrModule } from "@mc-compiler/ir";
import type { CompileOptions, CompileResult, VirtualFiles } from "../types.js";
import { deriveNames, derivePrefix } from "../types.js";
import { CodegenContext } from "./context.js";
import { lowerStatement, lowerStatements } from "./statements/index.js";
import { analyzeFunctions } from "./statements/function-analysis.js";
import { analyzeClasses } from "./statements/class-analysis.js";
import { registerFunctionSignature } from "./statements/function-decl.js";
import {
  registerClassSignature,
  lowerClassDecl,
} from "./statements/class-decl.js";
import { packMeta } from "../emit/pack-meta.js";
import { functionTag } from "../emit/function-tags.js";
import { resolveProfile } from "../versions/index.js";
import type { VersionProfile } from "../versions/profile.js";
import { tryFold } from "./expression.js";

export function generatePacks(
  module: IrModule,
  options: CompileOptions,
): CompileResult {
  const prefix =
    options.prefix !== undefined && options.prefix.length > 0
      ? options.prefix
      : derivePrefix(options.packName);
  const names = deriveNames(options.namespace, prefix);
  const resolved = resolveProfile(options.targetVersion);
  if (!resolved.ok) {
    return {
      datapack: {},
      resourcepack: {},
      files: {},
      diagnostics: [{ severity: "error", message: resolved.error }],
      ok: false,
    };
  }
  const profile = resolved.profile;
  const ctx = new CodegenContext(
    names,
    profile,
    module.sourceFilename,
    options.assets,
  );

  for (const cls of module.classes) {
    registerClassSignature(ctx, cls);
  }

  for (const fn of module.functions) {
    if (fn.kind === "FunctionDecl") {
      registerFunctionSignature(ctx, fn);
    }
  }

  analyzeFunctions(module, ctx);
  analyzeClasses(module, ctx);

  registerTopLevelConsts(module, ctx);
  registerTopLevelStaticValues(module, ctx);

  for (const cls of module.classes) {
    lowerClassDecl(ctx, cls);
  }

  for (const fn of module.functions) {
    lowerStatement(ctx, fn, ctx.load);
  }

  for (const stmt of module.body) {
    if (stmt.kind === "TickHandler") {
      lowerStatements(ctx, stmt.body, ctx.tick);
    } else {
      lowerStatement(ctx, stmt, ctx.load);
    }
  }

  if (ctx.needsObjective) {
    ctx.load.unshift(profile.createObjective(names.objective));
  }

  const datapack = buildDatapack(ctx, options, profile);
  const resourcepack = buildResourcepack(ctx, options, profile);

  const files: VirtualFiles = {};
  const dpDir = options.packName;
  const rpDir = `${options.packName}_resources`;
  for (const [path, content] of Object.entries(datapack)) {
    files[`${dpDir}/${path}`] = content;
  }
  for (const [path, content] of Object.entries(resourcepack)) {
    files[`${rpDir}/${path}`] = content;
  }

  return {
    datapack,
    resourcepack,
    files,
    diagnostics: ctx.getDiagnostics(),
    ok: !ctx.hasErrors(),
  };
}

function buildDatapack(
  ctx: CodegenContext,
  options: CompileOptions,
  profile: VersionProfile,
): VirtualFiles {
  const ns = options.namespace;
  const files: VirtualFiles = {};

  files["pack.mcmeta"] = packMeta(options.description, profile);

  const fnDir = `data/${ns}/${profile.functionDir}`;

  files[`${fnDir}/load.mcfunction`] = renderFunction(ctx.load);
  files[`${fnDir}/tick.mcfunction`] = renderFunction(ctx.tick);

  for (const fn of ctx.getFunctions()) {
    files[`${fnDir}/${fn.name}.mcfunction`] = renderFunction(fn.commands);
  }

  const tagDir = `data/minecraft/${profile.functionTagDir}`;
  files[`${tagDir}/load.json`] = functionTag(ctx.names.loadFunction);
  files[`${tagDir}/tick.json`] = functionTag(ctx.names.tickFunction);

  for (const [path, content] of ctx.getResourceFiles()) {
    files[path] = content;
  }

  return files;
}

function buildResourcepack(
  ctx: CodegenContext,
  options: CompileOptions,
  profile: VersionProfile,
): VirtualFiles {
  const files: VirtualFiles = {};
  files["pack.mcmeta"] = packMeta(options.description, profile);
  files[`assets/${options.namespace}/.gitkeep`] = "";
  for (const [path, content] of ctx.getAssetFiles()) {
    files[path] = content;
  }
  const soundDefs = ctx.getSoundDefinitions();
  if (soundDefs.size > 0) {
    const byNamespace = new Map<
      string,
      Record<string, unknown>
    >();
    for (const { namespace, path, options: opts } of soundDefs.values()) {
      const ns = byNamespace.get(namespace) ?? {};
      ns[path] = {
        ...(opts as Record<string, unknown> | undefined),
      };
      byNamespace.set(namespace, ns);
    }
    for (const [ns, sounds] of byNamespace) {
      files[`assets/${ns}/sounds.json`] =
        JSON.stringify(sounds, null, 2) + "\n";
    }
  }
  return files;
}

function renderFunction(commands: readonly string[]): string {
  if (commands.length === 0) {
    return "# (empty)\n";
  }
  return commands.join("\n") + "\n";
}

function registerTopLevelConsts(module: IrModule, ctx: CodegenContext): void {
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 100) {
    changed = false;
    for (const stmt of module.body) {
      if (
        stmt.kind === "VariableDeclaration" &&
        stmt.declKind === "const" &&
        stmt.init !== undefined &&
        ctx.constValue(stmt.name) === undefined
      ) {
        const value = tryFold(stmt.init, ctx);
        if (value !== undefined) {
          ctx.defineConst(stmt.name, value);
          changed = true;
        }
      }
    }
  }
}

function registerTopLevelStaticValues(
  module: IrModule,
  ctx: CodegenContext,
): void {
  for (const stmt of module.body) {
    if (
      stmt.kind === "VariableDeclaration" &&
      stmt.declKind === "const" &&
      stmt.init !== undefined &&
      (stmt.init.kind === "Object" ||
        stmt.init.kind === "Array" ||
        stmt.init.kind === "Closure")
    ) {
      ctx.defineStaticValue(stmt.name, stmt.init);
    }
  }
}
