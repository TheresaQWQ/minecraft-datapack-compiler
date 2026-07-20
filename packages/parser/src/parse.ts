import { parse as babelParse } from "@babel/parser";
import type { ParserOptions, ParseError } from "@babel/parser";
import type { File } from "@babel/types";

export interface ParseTsOptions {
  jsx?: boolean;
  sourceType?: "module" | "script";
  sourceFilename?: string;
  extraPlugins?: NonNullable<ParserOptions["plugins"]>;
}

export interface ParseSuccess {
  ok: true;
  ast: File;
}

export interface ParseFailure {
  ok: false;
  errors: SyntaxErrorInfo[];
}

export type DiagnosticSeverity = "error" | "warning";

export interface SyntaxErrorInfo {
  message: string;
  line: number;
  column: number;
  severity?: DiagnosticSeverity;
}

export type ParseResult = ParseSuccess | ParseFailure;

function buildOptions(options: ParseTsOptions): ParserOptions {
  const plugins: NonNullable<ParserOptions["plugins"]> = [
    options.jsx ? ["typescript", {}] : "typescript",
  ];
  if (options.jsx) {
    plugins.push("jsx");
  }
  if (options.extraPlugins) {
    plugins.push(...options.extraPlugins);
  }

  const parserOptions: ParserOptions = {
    sourceType: options.sourceType ?? "module",
    plugins,
    errorRecovery: true,
    ...(options.sourceFilename !== undefined
      ? { sourceFilename: options.sourceFilename }
      : {}),
  };

  return parserOptions;
}

function toErrorInfo(error: ParseError): SyntaxErrorInfo {
  const { loc, reasonCode, message } = error as ParseError & {
    reasonCode?: string;
    message: string;
    loc?: { line?: number; column?: number };
  };
  return {
    message: reasonCode ? `${reasonCode}: ${message}` : message,
    line: loc?.line ?? 0,
    column: loc?.column ?? 0,
  };
}

export function parseTypeScript(
  code: string,
  options: ParseTsOptions = {},
): ParseResult {
  try {
    const ast = babelParse(code, buildOptions(options));

    if (ast.errors.length > 0) {
      return {
        ok: false,
        errors: ast.errors.map(toErrorInfo),
      };
    }

    return { ok: true, ast };
  } catch (error) {
    if (isParseError(error)) {
      return { ok: false, errors: [toErrorInfo(error)] };
    }
    return {
      ok: false,
      errors: [{ message: String(error), line: 0, column: 0 }],
    };
  }
}

export function parseTypeScriptOrThrow(
  code: string,
  options: ParseTsOptions = {},
): File {
  const result = parseTypeScript(code, options);
  if (!result.ok) {
    const detail = result.errors
      .map((e) => `  (${e.line}:${e.column}) ${e.message}`)
      .join("\n");
    throw new SyntaxError(`Parser Error: \n${detail}`);
  }
  return result.ast;
}

function isParseError(error: unknown): error is ParseError {
  return (
    typeof error === "object" &&
    error !== null &&
    "loc" in error &&
    "message" in error
  );
}
