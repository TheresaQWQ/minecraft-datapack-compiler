import traverse from "@babel/traverse";
import * as t from "@babel/types";
import type { File, Node, Program } from "@babel/types";
import {
  parseTypeScript,
  type ParseTsOptions,
  type SyntaxErrorInfo,
} from "./parse.js";

type MaybePromise<T> = T | Promise<T>;

export const STDLIB_MODULE = "@mc-compiler/stdlib";

export const BUILTIN_PREFIX = "__tsmc__";

export const ASSET_PREFIX = "__asset_";

export const RESOURCE_EXTENSIONS: ReadonlySet<string> = new Set([
  ".png",
  ".ogg",
  ".ttf",
  ".otf",
]);

export interface ModuleHost {
  resolve(
    specifier: string,
    importer: string,
  ): MaybePromise<string | undefined>;
  load(moduleId: string): MaybePromise<string | undefined>;
  loadBinary?(moduleId: string): MaybePromise<Uint8Array | undefined>;
}

export interface BundleOptions extends Omit<ParseTsOptions, "sourceFilename"> {}

export interface BundleDiagnostic extends SyntaxErrorInfo {
  moduleId: string;
}

export interface BundledAst {
  ast: File;
  entryExports: Readonly<Record<string, string>>;
  modules: readonly string[];
  assets: ReadonlyMap<string, Uint8Array>;
  assetRefs: ReadonlyMap<string, AssetRefMeta>;
}

export type BundleResult =
  | ({ ok: true; diagnostics: readonly BundleDiagnostic[] } & BundledAst)
  | { ok: false; diagnostics: readonly BundleDiagnostic[] };

interface ImportBinding {
  local: string;
  imported: string | "*";
  targetId: string;
  builtin?: boolean;
  assetId?: string;
}

interface LocalExport {
  exported: string;
  local: string;
}

interface ReExport {
  exported: string;
  imported: string;
  targetId: string;
}

interface ModuleRecord {
  id: string;
  ast: File;
  dependencies: Map<string, string>;
  imports: ImportBinding[];
  localExports: LocalExport[];
  reExports: ReExport[];
  exportAll: string[];
  ownBindings: Map<string, string>;
  exports: Map<string, string>;
  namespaceDeclarations: t.VariableDeclaration[];
}

export async function bundleTypeScript(
  entryId: string,
  host: ModuleHost,
  options: BundleOptions = {},
): Promise<BundleResult> {
  const diagnostics: BundleDiagnostic[] = [];
  const records = new Map<string, ModuleRecord>();
  const order: string[] = [];
  const visiting = new Set<string>();
  const assets = new Map<string, Uint8Array>();
  const assetRefs = new Map<string, AssetRefMeta>();

  const visit = async (moduleId: string): Promise<void> => {
    if (records.has(moduleId)) return;
    if (visiting.has(moduleId)) return;
    visiting.add(moduleId);

    if (isAssetModuleId(moduleId)) {
      const bytes = host.loadBinary
        ? await host.loadBinary(moduleId)
        : undefined;
      if (bytes === undefined) {
        diagnostics.push(
          errorDiagnostic(
            moduleId,
            `Unable to load binary asset: ${moduleId}`,
          ),
        );
        visiting.delete(moduleId);
        return;
      }
      const assetId = assetIdFor(moduleId);
      assets.set(assetId, bytes);
      const dot = moduleId.lastIndexOf(".");
      const ext = dot > 0 ? moduleId.slice(dot).toLowerCase() : "";
      assetRefs.set(assetId, { assetId, ext });
      records.set(moduleId, {
        id: moduleId,
        ast: t.file(t.program([])),
        dependencies: new Map(),
        imports: [],
        localExports: [],
        reExports: [],
        exportAll: [],
        ownBindings: new Map(),
        exports: new Map(),
        namespaceDeclarations: [],
      });
      visiting.delete(moduleId);
      order.push(moduleId);
      return;
    }

    const code = await host.load(moduleId);
    if (code === undefined) {
      diagnostics.push(
        errorDiagnostic(moduleId, `Unable to load module: ${moduleId}`),
      );
      visiting.delete(moduleId);
      return;
    }

    const parsed = parseTypeScript(code, {
      ...options,
      sourceFilename: moduleId,
    });
    if (!parsed.ok) {
      diagnostics.push(
        ...parsed.errors.map((error) => ({ ...error, moduleId })),
      );
      visiting.delete(moduleId);
      return;
    }

    const dependencySpecifiers = collectDependencySpecifiers(
      parsed.ast.program,
    );
    const dependencies = new Map<string, string>();
    for (const specifier of dependencySpecifiers) {
      if (specifier === STDLIB_MODULE) continue;
      const targetId = await host.resolve(specifier, moduleId);
      if (targetId === undefined) {
        const sourceNode = findImportSourceNode(parsed.ast.program, specifier);
        diagnostics.push(
          sourceNode !== undefined
            ? nodeDiagnostic(
                moduleId,
                sourceNode,
                `Unable to resolve module "${specifier}"`,
              )
            : errorDiagnostic(
                moduleId,
                `Unable to resolve module "${specifier}"`,
              ),
        );
        continue;
      }
      dependencies.set(specifier, targetId);
      await visit(targetId);
    }

    records.set(moduleId, {
      id: moduleId,
      ast: parsed.ast,
      dependencies,
      imports: [],
      localExports: [],
      reExports: [],
      exportAll: [],
      ownBindings: new Map(),
      exports: new Map(),
      namespaceDeclarations: [],
    });
    visiting.delete(moduleId);
    order.push(moduleId);
  };

  await visit(entryId);
  if (hasErrors(diagnostics) || !records.has(entryId)) {
    return { ok: false, diagnostics };
  }

  order.forEach((moduleId, index) => {
    const record = records.get(moduleId)!;
    normalizeModuleDeclarations(record, diagnostics, index);
    renameOwnBindings(record, index, diagnostics);
  });

  resolveExports(records, order, diagnostics);
  linkImports(records, order, diagnostics);

  if (hasErrors(diagnostics)) {
    return { ok: false, diagnostics };
  }

  const body = order.flatMap((moduleId) => {
    const record = records.get(moduleId)!;
    return [...record.namespaceDeclarations, ...record.ast.program.body];
  });
  const ast = t.file(t.program(body, [], "module"));
  const entryExports = Object.fromEntries(records.get(entryId)!.exports);

  return { ok: true, ast, entryExports, modules: order, assets, assetRefs, diagnostics };
}

function collectDependencySpecifiers(program: Program): Set<string> {
  const result = new Set<string>();
  for (const node of program.body) {
    if (
      (t.isImportDeclaration(node) ||
        t.isExportNamedDeclaration(node) ||
        t.isExportAllDeclaration(node)) &&
      node.source
    ) {
      result.add(node.source.value);
    }
  }
  return result;
}

function findImportSourceNode(
  program: Program,
  specifier: string,
): Node | undefined {
  for (const node of program.body) {
    if (
      (t.isImportDeclaration(node) ||
        t.isExportNamedDeclaration(node) ||
        t.isExportAllDeclaration(node)) &&
      node.source &&
      node.source.value === specifier
    ) {
      return node.source;
    }
  }
  return undefined;
}

function normalizeModuleDeclarations(
  record: ModuleRecord,
  diagnostics: BundleDiagnostic[],
  moduleIndex: number,
): void {
  const body: Program["body"] = [];
  let defaultIndex = 0;

  for (const node of record.ast.program.body) {
    if (t.isImportDeclaration(node)) {
      if (node.source.value === STDLIB_MODULE) {
        for (const specifier of node.specifiers) {
          if (t.isImportSpecifier(specifier)) {
            record.imports.push({
              local: specifier.local.name,
              imported: moduleExportName(specifier.imported),
              targetId: STDLIB_MODULE,
              builtin: true,
            });
          } else {
            diagnostics.push(
              nodeDiagnostic(
                record.id,
                specifier,
                `"${STDLIB_MODULE}" only supports named imports`,
              ),
            );
          }
        }
        body.push(node);
        continue;
      }
      const targetId = resolveTarget(
        record,
        node.source.value,
        diagnostics,
        node,
      );
      if (!targetId) continue;
      if (isAssetModuleId(targetId)) {
        const assetId = assetIdFor(targetId);
        for (const specifier of node.specifiers) {
          if (t.isImportDefaultSpecifier(specifier)) {
            record.imports.push({
              local: specifier.local.name,
              imported: "default",
              targetId,
              assetId,
            });
          } else {
            diagnostics.push(
              nodeDiagnostic(
                record.id,
                specifier,
                `Binary asset imports only support default imports (import x from "${node.source.value}")`,
              ),
            );
          }
        }
        body.push(node);
        continue;
      }
      for (const specifier of node.specifiers) {
        if (t.isImportNamespaceSpecifier(specifier)) {
          record.imports.push({
            local: specifier.local.name,
            imported: "*",
            targetId,
          });
        } else if (t.isImportDefaultSpecifier(specifier)) {
          record.imports.push({
            local: specifier.local.name,
            imported: "default",
            targetId,
          });
        } else {
          record.imports.push({
            local: specifier.local.name,
            imported: moduleExportName(specifier.imported),
            targetId,
          });
        }
      }
      body.push(node);
      continue;
    }

    if (t.isExportAllDeclaration(node)) {
      const targetId = resolveTarget(
        record,
        node.source.value,
        diagnostics,
        node,
      );
      if (targetId) record.exportAll.push(targetId);
      continue;
    }

    if (t.isExportNamedDeclaration(node)) {
      if (node.declaration) {
        body.push(node.declaration);
        for (const local of declarationBindingNames(node.declaration)) {
          record.localExports.push({ exported: local, local });
        }
      } else if (node.source) {
        const targetId = resolveTarget(
          record,
          node.source.value,
          diagnostics,
          node,
        );
        if (!targetId) continue;
        for (const specifier of node.specifiers) {
          if (t.isExportSpecifier(specifier)) {
            record.reExports.push({
              exported: moduleExportName(specifier.exported),
              imported: moduleExportName(specifier.local),
              targetId,
            });
          } else if (t.isExportNamespaceSpecifier(specifier)) {
            diagnostics.push(
              nodeDiagnostic(
                record.id,
                node,
                "`export * as name` is not supported yet",
              ),
            );
          }
        }
      } else {
        for (const specifier of node.specifiers) {
          if (t.isExportSpecifier(specifier)) {
            record.localExports.push({
              exported: moduleExportName(specifier.exported),
              local: moduleExportName(specifier.local),
            });
          }
        }
      }
      continue;
    }

    if (t.isExportDefaultDeclaration(node)) {
      const declaration = node.declaration;
      if (
        (t.isFunctionDeclaration(declaration) ||
          t.isClassDeclaration(declaration)) &&
        declaration.id
      ) {
        body.push(declaration);
        record.localExports.push({
          exported: "default",
          local: declaration.id.name,
        });
      } else {
        const local = `__mc_default_${moduleIndex}_${defaultIndex++}`;
        const expression = t.isExpression(declaration)
          ? declaration
          : t.toExpression(
              declaration as t.FunctionDeclaration | t.ClassDeclaration,
            );
        body.push(
          t.variableDeclaration("const", [
            t.variableDeclarator(t.identifier(local), expression),
          ]),
        );
        record.localExports.push({ exported: "default", local });
      }
      continue;
    }

    body.push(node);
  }

  record.ast.program.body = body;
}

function renameOwnBindings(
  record: ModuleRecord,
  moduleIndex: number,
  diagnostics: BundleDiagnostic[],
): void {
  traverse(record.ast, {
    Program(path) {
      for (const [name, binding] of Object.entries(path.scope.bindings)) {
        if (binding.kind === "module") continue;

        if (name.startsWith(BUILTIN_PREFIX)) {
          diagnostics.push(
            nodeWarning(
              record.id,
              binding.identifier,
              `Identifier "${name}" uses the builtin reserved prefix "${BUILTIN_PREFIX}" and will shadow the same-named builtin stdlib function`,
            ),
          );
          record.ownBindings.set(name, name);
          continue;
        }

        const renamed = `__mc_${moduleIndex}_${sanitizeIdentifier(name)}`;
        record.ownBindings.set(name, renamed);
        path.scope.rename(name, renamed);
      }
      path.stop();
    },
  });
}

function resolveExports(
  records: Map<string, ModuleRecord>,
  order: readonly string[],
  diagnostics: BundleDiagnostic[],
): void {
  const maxPasses = Math.max(1, order.length * 2);
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;
    for (const moduleId of order) {
      const record = records.get(moduleId)!;
      for (const item of record.localExports) {
        const binding = resolveLocalBinding(record, item.local, records);
        if (binding && record.exports.get(item.exported) !== binding) {
          record.exports.set(item.exported, binding);
          changed = true;
        }
      }
      for (const item of record.reExports) {
        const binding = records.get(item.targetId)?.exports.get(item.imported);
        if (binding && record.exports.get(item.exported) !== binding) {
          record.exports.set(item.exported, binding);
          changed = true;
        }
      }
      for (const targetId of record.exportAll) {
        for (const [name, binding] of records.get(targetId)?.exports ?? []) {
          if (name !== "default" && !record.exports.has(name)) {
            record.exports.set(name, binding);
            changed = true;
          }
        }
      }
    }
    if (!changed) break;
  }

  for (const moduleId of order) {
    const record = records.get(moduleId)!;
    for (const item of record.localExports) {
      if (!record.exports.has(item.exported)) {
        diagnostics.push(
          errorDiagnostic(
            moduleId,
            `Cannot find binding "${item.local}" for export "${item.exported}"`,
          ),
        );
      }
    }
    for (const item of record.reExports) {
      if (!record.exports.has(item.exported)) {
        diagnostics.push(
          errorDiagnostic(
            moduleId,
            `Target module does not export "${item.imported}"`,
          ),
        );
      }
    }
  }
}

function resolveLocalBinding(
  record: ModuleRecord,
  local: string,
  records: Map<string, ModuleRecord>,
): string | undefined {
  const own = record.ownBindings.get(local);
  if (own) return own;
  const imported = record.imports.find((item) => item.local === local);
  if (!imported || imported.imported === "*") return undefined;
  if (imported.builtin) return `${BUILTIN_PREFIX}${imported.imported}`;
  return records.get(imported.targetId)?.exports.get(imported.imported);
}

function linkImports(
  records: Map<string, ModuleRecord>,
  order: readonly string[],
  diagnostics: BundleDiagnostic[],
): void {
  for (const moduleId of order) {
    const record = records.get(moduleId)!;
    traverse(record.ast, {
      Program(path) {
        for (const imported of record.imports) {
          const binding = path.scope.getBinding(imported.local);
          if (!binding) continue;

          if (imported.builtin) {
            path.scope.rename(
              imported.local,
              `${BUILTIN_PREFIX}${imported.imported as string}`,
            );
            continue;
          }

          if (imported.assetId !== undefined) {
            path.scope.rename(imported.local, imported.assetId);
            continue;
          }

          if (imported.imported === "*") {
            const namespaceName = `__mc_namespace_${sanitizeIdentifier(moduleId)}_${sanitizeIdentifier(imported.local)}`;
            path.scope.rename(imported.local, namespaceName);
            const properties = [
              ...(records.get(imported.targetId)?.exports ?? []),
            ].map(([name, target]) =>
              t.objectProperty(exportNameNode(name), t.identifier(target)),
            );
            record.namespaceDeclarations.push(
              t.variableDeclaration("const", [
                t.variableDeclarator(
                  t.identifier(namespaceName),
                  t.objectExpression(properties),
                ),
              ]),
            );
            continue;
          }

          const target = records
            .get(imported.targetId)
            ?.exports.get(imported.imported);
          if (!target) {
            diagnostics.push(
              errorDiagnostic(
                moduleId,
                `Module "${imported.targetId}" does not export "${imported.imported}"`,
              ),
            );
            continue;
          }
          path.scope.rename(imported.local, target);
        }
        path.stop();
      },
    });

    record.ast.program.body = record.ast.program.body.filter(
      (node) => !t.isImportDeclaration(node) && !t.isExportDeclaration(node),
    );
  }
}

function resolveTarget(
  record: ModuleRecord,
  specifier: string,
  diagnostics: BundleDiagnostic[],
  node: Node,
): string | undefined {
  const targetId = record.dependencies.get(specifier);
  if (!targetId)
    diagnostics.push(
      nodeDiagnostic(
        record.id,
        node,
        `Unable to resolve module "${specifier}"`,
      ),
    );
  return targetId;
}

function declarationBindingNames(declaration: t.Declaration): string[] {
  if (
    t.isFunctionDeclaration(declaration) ||
    t.isClassDeclaration(declaration)
  ) {
    return declaration.id ? [declaration.id.name] : [];
  }
  if (t.isVariableDeclaration(declaration)) {
    return declaration.declarations.flatMap((item) =>
      Object.keys(t.getBindingIdentifiers(item.id)),
    );
  }
  return Object.keys(t.getBindingIdentifiers(declaration, true));
}

function moduleExportName(node: t.Identifier | t.StringLiteral): string {
  return t.isIdentifier(node) ? node.name : node.value;
}

function exportNameNode(name: string): t.Identifier | t.StringLiteral {
  return t.isValidIdentifier(name) ? t.identifier(name) : t.stringLiteral(name);
}

function sanitizeIdentifier(value: string): string {
  const sanitized = value.replace(/[^a-zA-Z0-9_$]/g, "_");
  return /^[a-zA-Z_$]/.test(sanitized) ? sanitized : `_${sanitized}`;
}

function errorDiagnostic(moduleId: string, message: string): BundleDiagnostic {
  return { moduleId, message, line: 0, column: 0, severity: "error" };
}

function nodeDiagnostic(
  moduleId: string,
  node: Node,
  message: string,
): BundleDiagnostic {
  return {
    moduleId,
    message,
    line: node.loc?.start.line ?? 0,
    column: node.loc?.start.column ?? 0,
    severity: "error",
  };
}

function nodeWarning(
  moduleId: string,
  node: Node,
  message: string,
): BundleDiagnostic {
  return {
    moduleId,
    message,
    line: node.loc?.start.line ?? 0,
    column: node.loc?.start.column ?? 0,
    severity: "warning",
  };
}

function hasErrors(diagnostics: readonly BundleDiagnostic[]): boolean {
  return diagnostics.some((d) => (d.severity ?? "error") === "error");
}

function isAssetModuleId(moduleId: string): boolean {
  const dot = moduleId.lastIndexOf(".");
  if (dot <= 0) return false;
  const ext = moduleId.slice(dot).toLowerCase();
  return RESOURCE_EXTENSIONS.has(ext);
}

function assetIdFor(moduleId: string): string {
  return `${ASSET_PREFIX}${sanitizeIdentifier(moduleId)}`;
}

export interface AssetRefMeta {
  assetId: string;
  ext: string;
}
