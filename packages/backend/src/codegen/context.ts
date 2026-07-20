import type {
  Diagnostic,
  DiagnosticSeverity,
  IrArray,
  IrClassDecl,
  IrClosure,
  IrObject,
  IrSourceLocation,
} from "@mc-compiler/ir";
import type { RuntimeNames } from "../types.js";
import type { VersionProfile } from "../versions/profile.js";
import type { ConstValue } from "./expression.js";

export type VarKind = "number" | "string" | "unknown";

export type StaticValue = IrObject | IrArray | IrClosure;

export interface EmittedFunction {
  name: string;
  commands: string[];
}

export interface FunctionInfo {
  functionId: string;
  fnName: string;
  params: readonly string[];
  paramKinds?: readonly VarKind[];
  returnKind?: VarKind;
  recursive?: boolean;
}

export interface FunctionScope {
  name: string;
  recursive: boolean;
  readonly locals: Map<string, VarKind>;
  readonly order: string[];
}

export interface ClassFieldInfo {
  name: string;
  kind: VarKind;
}

export interface ClassMethodInfo {
  userName: string;
  name: string;
  params: readonly string[];
}

export interface ClassInfo {
  name: string;
  fields: ClassFieldInfo[];
  methods: Map<string, ClassMethodInfo>;
  decl: IrClassDecl;
}

export interface InstanceInfo {
  className: string;
}

export interface LoopContext {
  flag: string;
}

export class CodegenContext {
  readonly names: RuntimeNames;
  readonly profile: VersionProfile;

  readonly load: string[] = [];
  readonly tick: string[] = [];
  private readonly functions: EmittedFunction[] = [];
  private readonly userFunctions = new Map<string, FunctionInfo>();

  private readonly resourceFiles = new Map<string, string>();

  private readonly assetFiles = new Map<string, string | Uint8Array>();

  private readonly assets: ReadonlyMap<string, Uint8Array> | undefined;

  private readonly soundDefinitions = new Map<
    string,
    { namespace: string; path: string; options: unknown }
  >();

  private readonly symbols = new Map<string, VarKind>();
  private readonly consts = new Map<string, ConstValue>();
  private readonly staticValues: Map<string, StaticValue>[] = [new Map()];
  private readonly diagnostics: Diagnostic[] = [];
  private idCounter = 0;

  readonly sourceFilename: string | undefined;

  private readonly classes = new Map<string, ClassInfo>();
  private readonly instances = new Map<string, InstanceInfo>();
  currentInstance: { varName: string; className: string } | undefined =
    undefined;
  currentClassName: string | undefined = undefined;

  needsObjective = false;

  needsStorage = false;

  private readonly scopeStack: FunctionScope[] = [];

  liveAcross: Map<object, Set<string>> | undefined = undefined;

  private readonly loopStack: LoopContext[] = [];

  constructor(
    names: RuntimeNames,
    profile: VersionProfile,
    sourceFilename?: string,
    assets?: ReadonlyMap<string, Uint8Array>,
  ) {
    this.names = names;
    this.profile = profile;
    this.sourceFilename = sourceFilename;
    this.assets = assets;
  }

  declareVar(name: string, kind: VarKind): void {
    this.symbols.set(name, kind);
    if (kind === "number") {
      this.needsObjective = true;
    }
    if (kind === "string") {
      this.needsStorage = true;
    }
    const scope = this.currentScope();
    if (scope !== undefined) {
      if (!scope.locals.has(name)) {
        scope.order.push(name);
      }
      scope.locals.set(name, kind);
    }
  }

  varKind(name: string): VarKind | undefined {
    return this.symbols.get(name);
  }

  defineConst(name: string, value: ConstValue): void {
    this.consts.set(name, value);
  }

  undefineConst(name: string): void {
    this.consts.delete(name);
  }

  constValue(name: string): ConstValue | undefined {
    return this.consts.get(name);
  }

  
  pushStaticScope(): void {
    this.staticValues.push(new Map());
  }

  
  popStaticScope(): void {
    if (this.staticValues.length > 1) {
      this.staticValues.pop();
    }
  }

  
  defineStaticValue(name: string, value: StaticValue): void {
    this.staticValues[this.staticValues.length - 1]!.set(name, value);
  }

  
  getStaticValue(name: string): StaticValue | undefined {
    for (let i = this.staticValues.length - 1; i >= 0; i--) {
      const value = this.staticValues[i]!.get(name);
      if (value !== undefined) return value;
    }
    return undefined;
  }

  freshId(prefix = "anon"): string {
    return `${prefix.toLowerCase()}_${this.idCounter++}`;
  }

  addFunction(name: string, commands: string[]): string {
    this.functions.push({ name, commands });
    return `${this.names.namespace}:${name}`;
  }

  addFunctionRaw(id: string, commands: string[]): string {
    this.functions.push({ name: id, commands });
    return `${this.names.namespace}:${id}`;
  }

  getFunctions(): readonly EmittedFunction[] {
    return this.functions;
  }

  reserveUserFunction(
    name: string,
    params: readonly string[],
    fnName: string,
    functionId: string,
  ): void {
    this.userFunctions.set(name, { functionId, fnName, params });
  }

  emitReservedFunction(name: string, commands: string[]): void {
    const info = this.userFunctions.get(name);
    if (info === undefined) {
      this.error(`Internal error: function ${name} emitted without prior reservation`);
      return;
    }
    this.functions.push({ name: info.fnName, commands });
  }

  setFunctionReturnKind(name: string, returnKind: VarKind): void {
    const info = this.userFunctions.get(name);
    if (info !== undefined) {
      this.userFunctions.set(name, { ...info, returnKind });
    }
  }

  setFunctionParamKinds(name: string, paramKinds: readonly VarKind[]): void {
    const info = this.userFunctions.get(name);
    if (info !== undefined) {
      this.userFunctions.set(name, { ...info, paramKinds });
    }
  }

  markRecursive(name: string): void {
    const info = this.userFunctions.get(name);
    if (info !== undefined) {
      this.userFunctions.set(name, { ...info, recursive: true });
    }
  }

  enterFunctionScope(name: string, recursive: boolean): FunctionScope {
    const scope: FunctionScope = {
      name,
      recursive,
      locals: new Map(),
      order: [],
    };
    this.scopeStack.push(scope);
    return scope;
  }

  exitFunctionScope(): void {
    const scope = this.scopeStack.pop();
    if (scope === undefined) return;
    for (const name of scope.order) {
      this.symbols.delete(name);
    }
  }

  currentScope(): FunctionScope | undefined {
    return this.scopeStack[this.scopeStack.length - 1];
  }

  enterLoop(flag: string): LoopContext {
    const loop: LoopContext = { flag };
    this.loopStack.push(loop);
    return loop;
  }

  exitLoop(): void {
    this.loopStack.pop();
  }

  currentLoop(): LoopContext | undefined {
    return this.loopStack[this.loopStack.length - 1];
  }

  get returnScore(): string {
    this.needsObjective = true;
    return "#ret";
  }

  get returnStorage(): string {
    this.needsStorage = true;
    return "__ret";
  }

  stackPath(fnName: string): string {
    this.needsStorage = true;
    return `__stack.${fnName.replace(/[^a-zA-Z0-9_]/g, "_")}`;
  }

  getUserFunction(name: string): FunctionInfo | undefined {
    return this.userFunctions.get(name);
  }

  defineClass(info: ClassInfo): void {
    this.classes.set(info.name, info);
  }

  getClass(name: string): ClassInfo | undefined {
    return this.classes.get(name);
  }

  getClassDecl(name: string): IrClassDecl | undefined {
    return this.classes.get(name)?.decl;
  }

  defineInstance(varName: string, className: string): void {
    this.instances.set(varName, { className });
  }

  getInstance(varName: string): InstanceInfo | undefined {
    return this.instances.get(varName);
  }

  instanceFieldVar(instVar: string, field: string): string {
    return `${instVar}_${field}`;
  }

  thisSlot(className: string, field: string): string {
    return `${className.toLowerCase()}_this_${field}`;
  }

  addResourceFile(path: string, content: string): void {
    if (this.resourceFiles.has(path)) {
      this.error(`Datapack resource file path conflict: ${path}`);
      return;
    }
    this.resourceFiles.set(path, content);
  }

  getResourceFiles(): ReadonlyMap<string, string> {
    return this.resourceFiles;
  }

  getAsset(assetId: string): Uint8Array | undefined {
    return this.assets?.get(assetId);
  }

  addAssetFile(path: string, content: string | Uint8Array): void {
    if (this.assetFiles.has(path)) {
      this.error(`Resourcepack asset file path conflict: ${path}`);
      return;
    }
    this.assetFiles.set(path, content);
  }

  getAssetFiles(): ReadonlyMap<string, string | Uint8Array> {
    return this.assetFiles;
  }

  registerSound(
    namespace: string,
    path: string,
    options: unknown,
  ): void {
    this.soundDefinitions.set(`${namespace}:${path}`, {
      namespace,
      path,
      options,
    });
  }

  getSoundDefinitions(): ReadonlyMap<
    string,
    { namespace: string; path: string; options: unknown }
  > {
    return this.soundDefinitions;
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

  getDiagnostics(): readonly Diagnostic[] {
    return this.diagnostics;
  }

  hasErrors(): boolean {
    return this.diagnostics.some((d) => d.severity === "error");
  }
}
