import { readFileSync, statSync, realpathSync } from "node:fs";
import {
  isAbsolute,
  join,
  resolve as resolvePath,
  dirname,
  basename,
  extname,
} from "node:path";
import {
  createModuleHost,
  STDLIB_MODULE,
  type ModuleHost,
  type ResolverFileSystem,
  type ResolverPathApi,
  type PathsMap,
} from "@mc-compiler/parser";

const nodeFileSystem: ResolverFileSystem = {
  fileExists(path) {
    try {
      return statSync(path).isFile();
    } catch {
      return false;
    }
  },
  isDirectory(path) {
    try {
      return statSync(path).isDirectory();
    } catch {
      return false;
    }
  },
  readFile(path) {
    try {
      return readFileSync(path, "utf8");
    } catch {
      return undefined;
    }
  },
  readFileBytes(path) {
    try {
      return new Uint8Array(readFileSync(path));
    } catch {
      return undefined;
    }
  },
  realpath(path) {
    try {
      return realpathSync(path);
    } catch {
      return path;
    }
  },
};

const nodePathApi: ResolverPathApi = {
  sep: "/",
  isAbsolute,
  join,
  resolve: resolvePath,
  dirname,
  basename,
  extname,
};

export interface FsHostOptions {
  conditions?: readonly string[];
  baseUrl?: string;
  paths?: PathsMap;
  preserveSymlinks?: boolean;
}

export function createFsHost(options: FsHostOptions = {}): ModuleHost {
  const conditions = options.conditions
    ? [...options.conditions, "types", "import", "module", "default"]
    : undefined;

  return createModuleHost(nodeFileSystem, {
    pathApi: nodePathApi,
    preserveSymlinks: options.preserveSymlinks ?? false,
    ...(conditions ? { conditions } : {}),
    ...(options.baseUrl !== undefined ? { baseUrl: options.baseUrl } : {}),
    ...(options.paths !== undefined ? { paths: options.paths } : {}),
    onResolveFailure(specifier) {
      if (specifier === STDLIB_MODULE) return STDLIB_MODULE;
      return undefined;
    },
  });
}

export function readTsconfigPaths(tsconfigPath: string): {
  baseUrl?: string;
  paths?: PathsMap;
} {
  const raw = nodeFileSystem.readFile(tsconfigPath);
  if (raw === undefined) return {};

  let parsed: {
    compilerOptions?: { baseUrl?: string; paths?: Record<string, string[]> };
  };
  try {
    parsed = JSON.parse(stripJsonComments(raw)) as typeof parsed;
  } catch {
    return {};
  }

  const compilerOptions = parsed.compilerOptions;
  if (!compilerOptions) return {};

  const configDir = dirname(tsconfigPath);
  const result: { baseUrl?: string; paths?: PathsMap } = {};
  if (typeof compilerOptions.baseUrl === "string") {
    result.baseUrl = resolvePath(configDir, compilerOptions.baseUrl);
  }
  if (compilerOptions.paths && typeof compilerOptions.paths === "object") {
    result.paths = compilerOptions.paths;
  }
  return result;
}

function stripJsonComments(input: string): string {
  let out = "";
  let inString = false;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    const next = input[i + 1];
    if (inLineComment) {
      if (ch === "\n") {
        inLineComment = false;
        out += ch;
      }
      continue;
    }
    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inString) {
      out += ch;
      if (ch === "\\") {
        out += next ?? "";
        i++;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === "/" && next === "/") {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    out += ch;
  }
  return out;
}
