export interface ResolverFileSystem {
  fileExists(path: string): boolean;
  isDirectory(path: string): boolean;
  readFile(path: string): string | undefined;
  readFileBytes?(path: string): Uint8Array | undefined;
  realpath(path: string): string;
}

export interface ResolverPathApi {
  readonly sep: string;
  isAbsolute(p: string): boolean;
  join(...segments: string[]): string;
  resolve(...segments: string[]): string;
  dirname(p: string): string;
  basename(p: string): string;
  extname(p: string): string;
}

export type PathsMap = Readonly<Record<string, readonly string[]>>;

export interface ResolverOptions {
  conditions?: readonly string[];
  extensions?: readonly string[];
  tsExtensionMap?: Readonly<Record<string, readonly string[]>>;
  mainFields?: readonly string[];
  baseUrl?: string;
  paths?: PathsMap;
  moduleDirectories?: readonly string[];
  pathApi?: ResolverPathApi;
  preserveSymlinks?: boolean;
}

export interface ResolutionSuccess {
  readonly resolved: string;
  readonly kind: "relative" | "absolute" | "bare" | "internal" | "alias";
}

export interface ResolutionFailure {
  readonly resolved: undefined;
  readonly reason: string;
}

export type ResolutionResult = ResolutionSuccess | ResolutionFailure;

const DEFAULT_CONDITIONS: readonly string[] = [
  "types",
  "import",
  "module",
  "default",
];

const DEFAULT_EXTENSIONS: readonly string[] = [
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".d.ts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
];

const DEFAULT_TS_EXTENSION_MAP: Readonly<Record<string, readonly string[]>> = {
  ".js": [".ts", ".tsx", ".d.ts", ".js"],
  ".mjs": [".mts", ".d.mts", ".mjs"],
  ".cjs": [".cts", ".d.cts", ".cjs"],
  ".jsx": [".tsx", ".jsx"],
};

const DEFAULT_MAIN_FIELDS: readonly string[] = [
  "types",
  "typings",
  "module",
  "main",
];

const DEFAULT_MODULE_DIRECTORIES: readonly string[] = ["node_modules"];

export const posixPathApi: ResolverPathApi = {
  sep: "/",
  isAbsolute(p) {
    return p.startsWith("/");
  },
  join(...segments) {
    return normalizePosix(segments.join("/"));
  },
  resolve(...segments) {
    let resolved = "";
    let isAbsolute = false;
    for (let i = segments.length - 1; i >= 0 && !isAbsolute; i--) {
      const segment = segments[i]!;
      if (segment === "") continue;
      resolved = resolved === "" ? segment : `${segment}/${resolved}`;
      isAbsolute = segment.startsWith("/");
    }
    if (!isAbsolute) {
      resolved = resolved === "" ? "/" : `/${resolved}`;
    }
    const normalized = normalizePosix(resolved);
    return normalized === "" ? "/" : normalized;
  },
  dirname(p) {
    const idx = p.lastIndexOf("/");
    if (idx < 0) return ".";
    if (idx === 0) return "/";
    return p.slice(0, idx);
  },
  basename(p) {
    const idx = p.lastIndexOf("/");
    return idx < 0 ? p : p.slice(idx + 1);
  },
  extname(p) {
    const base = this.basename(p);
    const dot = base.lastIndexOf(".");
    return dot <= 0 ? "" : base.slice(dot);
  },
};

function normalizePosix(input: string): string {
  const isAbsolute = input.startsWith("/");
  const parts = input.split("/");
  const stack: string[] = [];
  for (const part of parts) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (stack.length > 0 && stack[stack.length - 1] !== "..") {
        stack.pop();
      } else if (!isAbsolute) {
        stack.push("..");
      }
      continue;
    }
    stack.push(part);
  }
  const joined = stack.join("/");
  return isAbsolute ? `/${joined}` : joined;
}

interface ResolverContext {
  fs: ResolverFileSystem;
  path: ResolverPathApi;
  conditions: readonly string[];
  conditionSet: ReadonlySet<string>;
  extensions: readonly string[];
  tsExtensionMap: Readonly<Record<string, readonly string[]>>;
  mainFields: readonly string[];
  moduleDirectories: readonly string[];
  baseUrl: string | undefined;
  paths: PathsMap | undefined;
  preserveSymlinks: boolean;
  pkgCache: Map<string, PackageJson | null>;
}

interface PackageJson {
  name?: string;
  main?: string;
  module?: string;
  types?: string;
  typings?: string;
  exports?: unknown;
  imports?: unknown;
  [key: string]: unknown;
}

function createContext(
  fs: ResolverFileSystem,
  options: ResolverOptions,
): ResolverContext {
  const conditions = options.conditions ?? DEFAULT_CONDITIONS;
  return {
    fs,
    path: options.pathApi ?? posixPathApi,
    conditions,
    conditionSet: new Set(conditions),
    extensions: options.extensions ?? DEFAULT_EXTENSIONS,
    tsExtensionMap: options.tsExtensionMap ?? DEFAULT_TS_EXTENSION_MAP,
    mainFields: options.mainFields ?? DEFAULT_MAIN_FIELDS,
    moduleDirectories: options.moduleDirectories ?? DEFAULT_MODULE_DIRECTORIES,
    baseUrl: options.baseUrl,
    paths: options.paths,
    preserveSymlinks: options.preserveSymlinks ?? true,
    pkgCache: new Map(),
  };
}

export function resolveModule(
  specifier: string,
  importer: string,
  fs: ResolverFileSystem,
  options: ResolverOptions = {},
): ResolutionResult {
  const ctx = createContext(fs, options);
  const importerDir = ctx.path.dirname(importer);

  if (specifier.startsWith("#")) {
    const internal = resolveInternalImport(ctx, specifier, importerDir);
    if (internal) return success(ctx, internal, "internal");
    return failure(`Cannot resolve internal import "${specifier}"`);
  }

  if (ctx.path.isAbsolute(specifier)) {
    const found = loadAsFileOrDirectory(ctx, specifier);
    if (found) return success(ctx, found, "absolute");
    return failure(`Cannot resolve absolute path "${specifier}"`);
  }

  if (
    specifier === "." ||
    specifier === ".." ||
    specifier.startsWith("./") ||
    specifier.startsWith("../")
  ) {
    const target = ctx.path.resolve(importerDir, specifier);
    const found = loadAsFileOrDirectory(ctx, target);
    if (found) return success(ctx, found, "relative");
    return failure(`Cannot resolve relative module "${specifier}"`);
  }

  const aliased = resolveTsconfigPaths(ctx, specifier);
  if (aliased) return success(ctx, aliased, "alias");

  const bare = loadNodeModules(ctx, specifier, importerDir);
  if (bare) return success(ctx, bare, "bare");

  if (ctx.baseUrl) {
    const baseTarget = ctx.path.resolve(ctx.baseUrl, specifier);
    const found = loadAsFileOrDirectory(ctx, baseTarget);
    if (found) return success(ctx, found, "alias");
  }

  return failure(`Cannot find module "${specifier}"`);
}

function success(
  ctx: ResolverContext,
  resolved: string,
  kind: ResolutionSuccess["kind"],
): ResolutionSuccess {
  const finalPath = ctx.preserveSymlinks
    ? resolved
    : safeRealpath(ctx, resolved);
  return { resolved: finalPath, kind };
}

function failure(reason: string): ResolutionFailure {
  return { resolved: undefined, reason };
}

function safeRealpath(ctx: ResolverContext, p: string): string {
  try {
    return ctx.fs.realpath(p);
  } catch {
    return p;
  }
}

function loadAsFileOrDirectory(
  ctx: ResolverContext,
  target: string,
): string | undefined {
  return loadAsFile(ctx, target) ?? loadAsDirectory(ctx, target);
}

function loadAsFile(ctx: ResolverContext, target: string): string | undefined {
  if (ctx.fs.fileExists(target)) return target;

  const ext = ctx.path.extname(target);
  const mapped = ctx.tsExtensionMap[ext];
  if (mapped) {
    const withoutExt = target.slice(0, target.length - ext.length);
    for (const candidateExt of mapped) {
      const candidate = withoutExt + candidateExt;
      if (ctx.fs.fileExists(candidate)) return candidate;
    }
  }

  for (const candidateExt of ctx.extensions) {
    const candidate = target + candidateExt;
    if (ctx.fs.fileExists(candidate)) return candidate;
  }

  return undefined;
}

function loadAsDirectory(
  ctx: ResolverContext,
  dir: string,
): string | undefined {
  if (!ctx.fs.isDirectory(dir)) return undefined;

  const pkgPath = ctx.path.join(dir, "package.json");
  const pkg = readPackageJson(ctx, pkgPath);
  if (pkg) {
    if (pkg.exports !== undefined) {
      const viaExports = resolveExports(ctx, dir, pkg.exports, ".");
      if (viaExports) return viaExports;
    }

    const mainTarget = pickMainField(ctx, pkg);
    if (mainTarget) {
      const full = ctx.path.resolve(dir, mainTarget);
      const found = loadAsFile(ctx, full) ?? loadIndex(ctx, full);
      if (found) return found;
    }
  }

  return loadIndex(ctx, dir);
}

function loadIndex(ctx: ResolverContext, dir: string): string | undefined {
  for (const ext of ctx.extensions) {
    const candidate = ctx.path.join(dir, `index${ext}`);
    if (ctx.fs.fileExists(candidate)) return candidate;
  }
  return undefined;
}

function pickMainField(
  ctx: ResolverContext,
  pkg: PackageJson,
): string | undefined {
  for (const field of ctx.mainFields) {
    const value = pkg[field];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return undefined;
}

function loadNodeModules(
  ctx: ResolverContext,
  specifier: string,
  fromDir: string,
): string | undefined {
  const { packageName, subpath } = parseBareSpecifier(specifier);
  if (!packageName) return undefined;

  for (const modulesDir of nodeModulesPaths(ctx, fromDir)) {
    const pkgDir = ctx.path.join(modulesDir, packageName);
    if (!ctx.fs.isDirectory(pkgDir)) continue;

    const pkgPath = ctx.path.join(pkgDir, "package.json");
    const pkg = readPackageJson(ctx, pkgPath);

    if (pkg?.exports !== undefined) {
      const viaExports = resolveExports(ctx, pkgDir, pkg.exports, subpath);
      if (viaExports) return viaExports;
      continue;
    }

    if (subpath === ".") {
      const found = loadAsDirectory(ctx, pkgDir);
      if (found) return found;
    } else {
      const target = ctx.path.resolve(pkgDir, subpath);
      const found = loadAsFileOrDirectory(ctx, target);
      if (found) return found;
    }
  }

  return undefined;
}

function nodeModulesPaths(ctx: ResolverContext, fromDir: string): string[] {
  const paths: string[] = [];
  let dir = fromDir;
  for (;;) {
    const base = ctx.path.basename(dir);
    if (base !== "node_modules") {
      for (const modulesDir of ctx.moduleDirectories) {
        paths.push(ctx.path.join(dir, modulesDir));
      }
    }
    const parent = ctx.path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return paths;
}

function parseBareSpecifier(specifier: string): {
  packageName: string | undefined;
  subpath: string;
} {
  if (specifier.length === 0 || specifier.startsWith("/")) {
    return { packageName: undefined, subpath: "." };
  }

  let sliceIndex: number;
  if (specifier.startsWith("@")) {
    const firstSlash = specifier.indexOf("/");
    if (firstSlash < 0) return { packageName: undefined, subpath: "." };
    const secondSlash = specifier.indexOf("/", firstSlash + 1);
    sliceIndex = secondSlash < 0 ? specifier.length : secondSlash;
  } else {
    const firstSlash = specifier.indexOf("/");
    sliceIndex = firstSlash < 0 ? specifier.length : firstSlash;
  }

  const packageName = specifier.slice(0, sliceIndex);
  const rest = specifier.slice(sliceIndex);
  const subpath = rest.length === 0 ? "." : `.${rest}`;
  return { packageName, subpath };
}

function readPackageJson(
  ctx: ResolverContext,
  pkgPath: string,
): PackageJson | null {
  const cached = ctx.pkgCache.get(pkgPath);
  if (cached !== undefined) return cached;

  const raw = ctx.fs.readFile(pkgPath);
  if (raw === undefined) {
    ctx.pkgCache.set(pkgPath, null);
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as PackageJson;
    ctx.pkgCache.set(pkgPath, parsed);
    return parsed;
  } catch {
    ctx.pkgCache.set(pkgPath, null);
    return null;
  }
}

function resolveExports(
  ctx: ResolverContext,
  pkgDir: string,
  exportsField: unknown,
  subpath: string,
): string | undefined {
  if (
    typeof exportsField === "string" ||
    Array.isArray(exportsField) ||
    isConditionsObject(exportsField)
  ) {
    if (subpath !== ".") return undefined;
    const target = resolveExportTarget(ctx, exportsField);
    if (target) return finalizeExportTarget(ctx, pkgDir, target);
    return undefined;
  }

  if (!isPlainObject(exportsField)) return undefined;

  const map = exportsField as Record<string, unknown>;

  if (Object.prototype.hasOwnProperty.call(map, subpath)) {
    const target = resolveExportTarget(ctx, map[subpath]);
    if (target) return finalizeExportTarget(ctx, pkgDir, target);
    return undefined;
  }

  const matched = matchExportsWildcard(ctx, map, subpath);
  if (matched) return finalizeExportTarget(ctx, pkgDir, matched);

  return undefined;
}

function matchExportsWildcard(
  ctx: ResolverContext,
  map: Record<string, unknown>,
  subpath: string,
): string | undefined {
  let bestKey: string | undefined;
  let bestPrefixLen = -1;
  let bestStarValue = "";

  for (const key of Object.keys(map)) {
    const starIndex = key.indexOf("*");
    if (starIndex < 0) continue;
    const prefix = key.slice(0, starIndex);
    const suffix = key.slice(starIndex + 1);
    if (!subpath.startsWith(prefix)) continue;
    if (suffix.length > 0 && !subpath.endsWith(suffix)) continue;
    if (subpath.length < prefix.length + suffix.length) continue;
    if (prefix.length > bestPrefixLen) {
      bestPrefixLen = prefix.length;
      bestKey = key;
      bestStarValue = subpath.slice(
        prefix.length,
        subpath.length - suffix.length,
      );
    }
  }

  if (bestKey === undefined) return undefined;
  const target = resolveExportTarget(ctx, map[bestKey]);
  if (target === undefined) return undefined;
  return target.replace(/\*/g, bestStarValue);
}

function resolveExportTarget(
  ctx: ResolverContext,
  target: unknown,
): string | undefined {
  if (typeof target === "string") {
    return target.startsWith("./") || target === "." ? target : `./${target}`;
  }

  if (Array.isArray(target)) {
    for (const entry of target) {
      const resolved = resolveExportTarget(ctx, entry);
      if (resolved) return resolved;
    }
    return undefined;
  }

  if (isPlainObject(target)) {
    const map = target as Record<string, unknown>;
    for (const condition of Object.keys(map)) {
      if (condition === "default" || ctx.conditionSet.has(condition)) {
        const resolved = resolveExportTarget(ctx, map[condition]);
        if (resolved) return resolved;
      }
    }
    return undefined;
  }

  return undefined;
}

function finalizeExportTarget(
  ctx: ResolverContext,
  pkgDir: string,
  target: string,
): string | undefined {
  const full = ctx.path.resolve(pkgDir, target);
  if (ctx.fs.fileExists(full)) return full;
  return loadAsFile(ctx, full) ?? loadIndex(ctx, full);
}

function resolveInternalImport(
  ctx: ResolverContext,
  specifier: string,
  fromDir: string,
): string | undefined {
  const pkgInfo = findNearestPackage(ctx, fromDir);
  if (!pkgInfo) return undefined;
  const { pkg, dir } = pkgInfo;
  if (!isPlainObject(pkg.imports)) return undefined;

  const map = pkg.imports as Record<string, unknown>;

  if (Object.prototype.hasOwnProperty.call(map, specifier)) {
    const target = resolveExportTarget(ctx, map[specifier]);
    if (target) return resolveInternalTarget(ctx, dir, target);
    return undefined;
  }

  const matched = matchExportsWildcard(ctx, map, specifier);
  if (matched) return resolveInternalTarget(ctx, dir, matched);

  return undefined;
}

function resolveInternalTarget(
  ctx: ResolverContext,
  pkgDir: string,
  target: string,
): string | undefined {
  if (target.startsWith("./") || target === ".") {
    const full = ctx.path.resolve(pkgDir, target);
    return loadAsFileOrDirectory(ctx, full);
  }

  return loadNodeModules(ctx, target, pkgDir);
}

function findNearestPackage(
  ctx: ResolverContext,
  fromDir: string,
): { pkg: PackageJson; dir: string } | undefined {
  let dir = fromDir;
  for (;;) {
    const pkgPath = ctx.path.join(dir, "package.json");
    const pkg = readPackageJson(ctx, pkgPath);
    if (pkg) return { pkg, dir };
    const parent = ctx.path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}

function resolveTsconfigPaths(
  ctx: ResolverContext,
  specifier: string,
): string | undefined {
  const paths = ctx.paths;
  if (!paths) return undefined;
  const base = ctx.baseUrl;

  let bestPattern: string | undefined;
  let bestPrefixLen = -1;
  let bestStar = "";
  let exactTargets: readonly string[] | undefined;

  for (const pattern of Object.keys(paths)) {
    const starIndex = pattern.indexOf("*");
    if (starIndex < 0) {
      if (pattern === specifier) {
        exactTargets = paths[pattern];
        bestPattern = pattern;
        bestPrefixLen = Number.POSITIVE_INFINITY;
      }
      continue;
    }
    const prefix = pattern.slice(0, starIndex);
    const suffix = pattern.slice(starIndex + 1);
    if (!specifier.startsWith(prefix)) continue;
    if (suffix.length > 0 && !specifier.endsWith(suffix)) continue;
    if (specifier.length < prefix.length + suffix.length) continue;
    if (prefix.length > bestPrefixLen) {
      bestPrefixLen = prefix.length;
      bestPattern = pattern;
      bestStar = specifier.slice(
        prefix.length,
        specifier.length - suffix.length,
      );
      exactTargets = undefined;
    }
  }

  if (bestPattern === undefined) return undefined;
  const targets = exactTargets ?? paths[bestPattern] ?? [];
  for (const template of targets) {
    const substituted = template.replace(/\*/g, bestStar);
    const full = base
      ? ctx.path.resolve(base, substituted)
      : ctx.path.isAbsolute(substituted)
        ? substituted
        : undefined;
    if (!full) continue;
    const found = loadAsFileOrDirectory(ctx, full);
    if (found) return found;
  }
  return undefined;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isConditionsObject(value: unknown): boolean {
  if (!isPlainObject(value)) return false;
  const keys = Object.keys(value);
  if (keys.length === 0) return false;
  return keys.every((k) => !k.startsWith("."));
}
