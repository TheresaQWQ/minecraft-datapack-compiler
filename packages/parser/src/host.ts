import type { ModuleHost } from "./bundle.js";
import {
  resolveModule,
  type ResolverFileSystem,
  type ResolverOptions,
} from "./resolver.js";

export interface CreateModuleHostOptions extends ResolverOptions {
  onResolveFailure?: (
    specifier: string,
    importer: string,
    reason: string,
  ) => string | undefined;
}

export function createModuleHost(
  fs: ResolverFileSystem,
  options: CreateModuleHostOptions = {},
): ModuleHost {
  const { onResolveFailure, ...resolverOptions } = options;
  return {
    resolve(specifier: string, importer: string): string | undefined {
      const result = resolveModule(specifier, importer, fs, resolverOptions);
      if (result.resolved !== undefined) return result.resolved;
      return onResolveFailure?.(specifier, importer, result.reason);
    },
    load(moduleId: string): string | undefined {
      return fs.readFile(moduleId);
    },
    loadBinary(moduleId: string): Uint8Array | undefined {
      return fs.readFileBytes?.(moduleId);
    },
  };
}
