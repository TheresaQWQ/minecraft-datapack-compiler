import type { Diagnostic } from "@mc-compiler/ir";
import { sha1Hex } from "./codegen/sha1.js";

export interface CompileOptions {
  namespace: string;
  description: string;
  packName: string;
  prefix?: string;
  targetVersion?: string;
  assets?: ReadonlyMap<string, Uint8Array>;
}

export type VirtualFileContent = string | Uint8Array;

export type VirtualFiles = Record<string, VirtualFileContent>;

export interface CompileResult {
  datapack: VirtualFiles;
  resourcepack: VirtualFiles;
  files: VirtualFiles;
  diagnostics: readonly Diagnostic[];
  ok: boolean;
}

export interface RuntimeNames {
  namespace: string;
  prefix: string;
  objective: string;
  storage: string;
  loadFunction: string;
  tickFunction: string;
}

export function derivePrefix(packName: string): string {
  const hash = sha1Hex(packName).slice(0, 8);
  const safe = packName.replace(/[^A-Za-z0-9_]/g, "_");
  return `${safe}_${hash}`;
}

export function deriveNames(
  namespace: string,
  prefix: string = namespace,
): RuntimeNames {
  return {
    namespace,
    prefix,
    objective: `${prefix}.vars`,
    storage: `${prefix}:vars`,
    loadFunction: `${namespace}:load`,
    tickFunction: `${namespace}:tick`,
  };
}
