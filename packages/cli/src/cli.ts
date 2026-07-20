import { readFile, mkdir, writeFile, rm } from "node:fs/promises";
import { resolve as resolvePath, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { bundleTypeScript } from "@mc-compiler/parser";
import { compileToIr } from "@mc-compiler/ir";
import {
  compileToPacks,
  latest,
  latestPackFormat,
  type CompileOptions,
} from "@mc-compiler/backend";

import type { TsmcConfig, TsmcConfigInPackageJson } from "./types.js";
import { createFsHost, readTsconfigPaths } from "./host.js";
import { info, success, warn, error, stage, detail, fatal } from "./log.js";

const HELP = `
tsmc — TypeScript → Minecraft datapack compiler

Usage:
  tsmc [options]

Options:
  --root <dir>       Project root directory containing package.json (default: .)
  --output <dir>     Output directory, overrides config (default: ./dist)
  --format <fmt>     Target pack_format, overrides config (default: latest)
  --namespace <ns>   Datapack namespace, overrides config
  --pack-name <name> Pack folder name, overrides config
  --description <d>  Pack description, overrides config
  --prefix <pfx>     Scoreboard/storage prefix, overrides config
  -h, --help         Show this help message

The compiler reads the "tsmc" field from package.json:

  {
    "name": "my-pack",
    "tsmc": {
      "entry": "src/index.ts",
      "namespace": "mypack",
      "description": "My datapack",
      "packName": "my_pack",
      "output": "./dist",
      "prefix": "optional_custom_prefix",
      "format": "48"
    }
  }

Pipeline: parser (bundle) → ir (compileToIr) → backend (compileToPacks)
`.trim();

function die(message: string): never {
  fatal(message);
}

interface CliArgs {
  root: string;
  help: boolean;
  overrides: Partial<TsmcConfig>;
}

function parseArgs(argv: string[]): CliArgs {
  const overrides: Partial<TsmcConfig> = {};
  let root = ".";
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    switch (arg) {
      case "-h":
      case "--help":
        help = true;
        break;
      case "--root":
        root = argv[++i] ?? die("--root requires a value");
        break;
      case "--output":
        overrides.output = argv[++i] ?? die("--output requires a value");
        break;
      case "--format":
        overrides.format = argv[++i] ?? die("--format requires a value");
        break;
      case "--namespace":
        overrides.namespace = argv[++i] ?? die("--namespace requires a value");
        break;
      case "--pack-name":
        overrides.packName = argv[++i] ?? die("--pack-name requires a value");
        break;
      case "--description":
        overrides.description =
          argv[++i] ?? die("--description requires a value");
        break;
      case "--prefix":
        overrides.prefix = argv[++i] ?? die("--prefix requires a value");
        break;
      default:
        die(`Unknown argument: ${arg}`);
    }
  }

  return { root, help, overrides };
}

async function loadConfig(
  configPath: string,
  overrides: Partial<TsmcConfig>,
): Promise<TsmcConfig> {
  let raw: string;
  try {
    raw = await readFile(configPath, "utf8");
  } catch {
    die(`Cannot read package.json at: ${configPath}`);
  }

  let pkg: TsmcConfigInPackageJson;
  try {
    pkg = JSON.parse(raw!) as TsmcConfigInPackageJson;
  } catch (e) {
    die(`Failed to parse JSON in ${configPath}: ${(e as Error).message}`);
  }

  const tsmc = pkg.tsmc;
  if (!tsmc) {
    die(`No "tsmc" field found in ${configPath}.`);
  }

  const merged: Partial<TsmcConfig> = { ...tsmc, ...overrides };

  const required: (keyof TsmcConfig)[] = [
    "entry",
    "namespace",
    "description",
    "packName",
  ];
  const missing = required.filter((k) => !merged[k]);
  if (missing.length > 0) {
    die(`Missing required config field(s): ${missing.join(", ")}`);
  }

  return {
    entry: merged.entry!,
    namespace: merged.namespace!,
    description: merged.description!,
    packName: merged.packName!,
    ...(merged.prefix !== undefined ? { prefix: merged.prefix } : {}),
    output: merged.output ?? "./dist",
    ...(merged.format !== undefined ? { format: merged.format } : {}),
  };
}

function formatLocation(loc: {
  filename?: string | undefined;
  moduleId?: string | undefined;
  line?: number | undefined;
  column?: number | undefined;
}): string {
  const file = loc.moduleId ?? loc.filename;
  const hasFile = file !== undefined && file.length > 0;
  const hasLine = loc.line !== undefined && loc.line > 0;
  const hasColumn = loc.column !== undefined && loc.column > 0;
  if (hasFile && hasLine && hasColumn) {
    return ` (${file}:${loc.line}:${loc.column})`;
  }
  if (hasFile && hasLine) {
    return ` (${file}:${loc.line})`;
  }
  if (hasFile) {
    return ` (${file})`;
  }
  if (hasLine && hasColumn) {
    return ` (line ${loc.line}:${loc.column})`;
  }
  if (hasLine) {
    return ` (line ${loc.line})`;
  }
  return "";
}

interface PrintableDiagnostic {
  severity?: string;
  message: string;
  loc?: { filename?: string; line?: number; column?: number };
  moduleId?: string;
  line?: number;
  column?: number;
}

function printDiagnostics(
  diagnostics: readonly PrintableDiagnostic[],
  stageName: string,
): boolean {
  let hasError = false;
  for (const d of diagnostics) {
    const sev = d.severity ?? "error";
    const at = formatLocation({
      filename: d.loc?.filename,
      moduleId: d.moduleId,
      line: d.loc?.line ?? d.line,
      column: d.loc?.column ?? d.column,
    });
    if (sev === "error") {
      hasError = true;
      error(`  [${sev}] ${d.message}${at}`);
    } else {
      warn(`  [${sev}] ${d.message}${at}`);
    }
  }
  if (hasError) {
    error(`${stageName} failed with ${diagnostics.length} diagnostic(s)`);
  }
  return hasError;
}

async function writeFiles(
  files: Record<string, string | Uint8Array>,
  outputDir: string,
): Promise<number> {
  await rm(outputDir, { recursive: true, force: true });

  let count = 0;
  for (const [rel, content] of Object.entries(files)) {
    const full = resolvePath(outputDir, rel);
    await mkdir(dirname(full), { recursive: true });
    if (typeof content === "string") {
      await writeFile(full, content, "utf8");
    } else {
      await writeFile(full, content);
    }
    count++;
  }
  return count;
}

export async function runCli(
  argv: string[] = process.argv.slice(2),
  cwd: string = process.cwd(),
): Promise<number> {
  const { root: rootFlag, help, overrides } = parseArgs(argv);

  if (help) {
    console.log(HELP);
    return 0;
  }

  const rootDir = resolvePath(cwd, rootFlag);
  const configPath = resolvePath(rootDir, "package.json");
  const config = await loadConfig(configPath, overrides);

  const outputDir = resolvePath(rootDir, config.output!);
  const entryPath = resolvePath(rootDir, config.entry);

  info(`config: ${relative(cwd, configPath) || configPath}`);
  info(`entry:  ${relative(cwd, entryPath) || entryPath}`);

  const formatInfo =
    config.format ??
    `${latest().format} (latest, pack_format ${latestPackFormat()})`;
  info(`target: format ${formatInfo}`);
  info(`output: ${relative(cwd, outputDir) || outputDir}`);

  stage("stage 1/3: bundle (parser)");
  const tsconfig = readTsconfigPaths(resolvePath(rootDir, "tsconfig.json"));
  const host = createFsHost({
    ...(tsconfig.baseUrl !== undefined ? { baseUrl: tsconfig.baseUrl } : {}),
    ...(tsconfig.paths !== undefined ? { paths: tsconfig.paths } : {}),
  });
  const bundled = await bundleTypeScript(entryPath, host);
  if (!bundled.ok) {
    printDiagnostics(bundled.diagnostics, "bundle");
    return 1;
  }
  if (bundled.diagnostics.length > 0) {
    printDiagnostics(bundled.diagnostics, "bundle");
  }
  detail(`bundled ${bundled.modules.length} module(s):`);
  for (const id of bundled.modules) {
    detail(`  - ${relative(cwd, id) || id}`);
  }

  stage("stage 2/3: lowering (ir)");
  const assetRefs = new Map<string, { ext: string }>();
  for (const [assetId, meta] of bundled.assetRefs) {
    assetRefs.set(assetId, { ext: meta.ext });
  }
  const lowered = compileToIr(bundled.ast, {
    sourceFilename: entryPath,
    assetRefs,
  });
  if (!lowered.ok) {
    printDiagnostics(lowered.diagnostics, "lowering");
    return 1;
  }
  detail(`IR module: ${lowered.module.body.length} top-level node(s)`);

  stage("stage 3/3: codegen (backend)");
  const compileOptions: CompileOptions = {
    namespace: config.namespace,
    description: config.description,
    packName: config.packName,
    ...(config.prefix !== undefined ? { prefix: config.prefix } : {}),
    ...(config.format !== undefined ? { targetVersion: config.format } : {}),
    ...(bundled.assets.size > 0 ? { assets: bundled.assets } : {}),
  };
  const packs = compileToPacks(lowered.module, compileOptions);

  if (packs.diagnostics.length > 0) {
    printDiagnostics(packs.diagnostics, "codegen");
  }
  if (!packs.ok) {
    error("codegen failed with errors");
    return 1;
  }

  info("writing files...");
  const count = await writeFiles(packs.files, outputDir);
  info(`wrote ${count} file(s) to ${relative(cwd, outputDir) || outputDir}`);

  for (const rel of Object.keys(packs.files)) {
    detail(`- ${rel}`);
  }

  success("compilation succeeded");
  return 0;
}

const invokedScript =
  process.argv[1] !== undefined
    ? resolvePath(fileURLToPath(import.meta.url))
    : undefined;
const entryScript =
  process.argv[1] !== undefined ? resolvePath(process.argv[1]) : undefined;

if (
  invokedScript !== undefined &&
  entryScript !== undefined &&
  invokedScript === entryScript
) {
  runCli().then((code) => process.exit(code));
}
