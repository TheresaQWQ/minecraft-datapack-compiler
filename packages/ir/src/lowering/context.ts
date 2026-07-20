import type {
  IrAssetKind,
  IrClassDecl,
  IrFunctionDecl,
  IrSourceLocation,
} from "../ir/index.js";

export type DiagnosticSeverity = "error" | "warning" | "info";

export interface Diagnostic {
  severity: DiagnosticSeverity;
  message: string;
  loc?: IrSourceLocation;
}

export class LoweringContext {
  readonly sourceFilename: string | undefined;
  private readonly diagnostics: Diagnostic[] = [];
  private idCounter = 0;

  private readonly functionDecls: IrFunctionDecl[] = [];
  private readonly functionNames: Set<string> = new Set();

  private readonly classDecls: IrClassDecl[] = [];
  private readonly classNames: Set<string> = new Set();
  private readonly instanceVars: Map<string, string> = new Map();

  constructor(sourceFilename?: string) {
    this.sourceFilename = sourceFilename;
  }

  report(
    severity: DiagnosticSeverity,
    message: string,
    loc?: IrSourceLocation,
  ): void {
    const finalLoc =
      loc !== undefined
        ? loc
        : this.sourceFilename !== undefined
          ? { filename: this.sourceFilename, line: 0, column: 0 }
          : undefined;
    this.diagnostics.push(
      finalLoc !== undefined
        ? { severity, message, loc: finalLoc }
        : { severity, message },
    );
  }

  error(message: string, loc?: IrSourceLocation): void {
    this.report("error", message, loc);
  }

  warn(message: string, loc?: IrSourceLocation): void {
    this.report("warning", message, loc);
  }

  freshId(prefix = "tmp"): string {
    return `${prefix}${this.idCounter++}`;
  }

  hasErrors(): boolean {
    return this.diagnostics.some((d) => d.severity === "error");
  }

  getDiagnostics(): readonly Diagnostic[] {
    return this.diagnostics;
  }

  defineFunction(fn: IrFunctionDecl): void {
    this.functionDecls.push(fn);
    this.functionNames.add(fn.name);
  }

  registerFunctionName(name: string): void {
    this.functionNames.add(name);
  }

  isFunctionName(name: string): boolean {
    return this.functionNames.has(name);
  }

  getFunctions(): readonly IrFunctionDecl[] {
    return this.functionDecls;
  }

  defineClass(cls: IrClassDecl): void {
    this.classDecls.push(cls);
    this.classNames.add(cls.name);
  }

  registerClassName(name: string): void {
    this.classNames.add(name);
  }

  isClassName(name: string): boolean {
    return this.classNames.has(name);
  }

  getClasses(): readonly IrClassDecl[] {
    return this.classDecls;
  }

  registerInstance(varName: string, className: string): void {
    this.instanceVars.set(varName, className);
  }

  instanceClass(varName: string): string | undefined {
    return this.instanceVars.get(varName);
  }

  private readonly assetRefs = new Map<
    string,
    { assetKind: IrAssetKind; ext: string }
  >();

  registerAssetRef(
    name: string,
    assetKind: IrAssetKind,
    ext: string,
  ): void {
    this.assetRefs.set(name, { assetKind, ext });
  }

  isAssetRef(name: string): boolean {
    return this.assetRefs.has(name);
  }

  getAssetRef(
    name: string,
  ): { assetKind: IrAssetKind; ext: string } | undefined {
    return this.assetRefs.get(name);
  }
}
