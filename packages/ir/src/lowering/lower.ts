import type { Expression, File, Node, Statement } from "@babel/types";
import { LoweringContext, type Diagnostic } from "./context.js";
import type {
  IrAssetKind,
  IrExpression,
  IrModule,
  IrNode,
  IrSourceLocation,
  IrStatement,
  IrUnknown,
  IrUnknownExpression,
} from "../ir/index.js";

export interface LoweringApi {
  readonly ctx: LoweringContext;
  lowerStatement(node: Statement): IrStatement | null;
  lowerStatements(nodes: Statement[]): IrStatement[];
  lowerExpression(node: Expression): IrExpression;
}

export type NodeLowerer<N extends Node = Node> = (
  node: N,
  api: LoweringApi,
) => IrNode | null;

export type LoweringVisitors = {
  [K in Node["type"]]?: NodeLowerer<Extract<Node, { type: K }>>;
};

export interface LoweringResult {
  module: IrModule;
  diagnostics: readonly Diagnostic[];
  ok: boolean;
}

export function toIrLoc(node: Node): IrSourceLocation | undefined {
  const loc = node.loc;
  const start = loc?.start;
  if (!start) return undefined;
  return {
    line: start.line,
    column: start.column,
    ...(loc.filename !== undefined ? { filename: loc.filename } : {}),
  };
}

function unknownStatement(node: Node): IrUnknown {
  const loc = toIrLoc(node);
  return loc !== undefined
    ? { kind: "Unknown", astType: node.type, loc }
    : { kind: "Unknown", astType: node.type };
}

function unknownExpression(node: Node): IrUnknownExpression {
  const loc = toIrLoc(node);
  return loc !== undefined
    ? { kind: "UnknownExpression", astType: node.type, loc }
    : { kind: "UnknownExpression", astType: node.type };
}

export class Lowerer implements LoweringApi {
  private readonly visitors: LoweringVisitors;
  private context: LoweringContext;
  private readonly assetRefs: ReadonlyMap<
    string,
    { assetKind: IrAssetKind; ext: string }
  > | undefined;

  constructor(
    visitors: LoweringVisitors = {},
    assetRefs?: ReadonlyMap<string, { assetKind: IrAssetKind; ext: string }>,
  ) {
    this.visitors = visitors;
    this.context = new LoweringContext();
    this.assetRefs = assetRefs;
  }

  get ctx(): LoweringContext {
    return this.context;
  }

  on<K extends Node["type"]>(
    type: K,
    lowerer: NodeLowerer<Extract<Node, { type: K }>>,
  ): this {
    (this.visitors as Record<string, NodeLowerer>)[type] =
      lowerer as NodeLowerer;
    return this;
  }

  lowerStatement(node: Statement): IrStatement | null {
    const visitor = this.visitors[node.type] as NodeLowerer | undefined;
    if (visitor) {
      return visitor(node, this) as IrStatement | null;
    }
    this.context.warn(`Unhandled statement: ${node.type}`, toIrLoc(node));
    return unknownStatement(node);
  }

  lowerStatements(nodes: Statement[]): IrStatement[] {
    const out: IrStatement[] = [];
    for (const node of nodes) {
      const ir = this.lowerStatement(node);
      if (ir !== null) {
        out.push(ir);
      }
    }
    return out;
  }

  lowerExpression(node: Expression): IrExpression {
    const visitor = this.visitors[node.type] as NodeLowerer | undefined;
    if (visitor) {
      return visitor(node, this) as IrExpression;
    }
    this.context.warn(`Unhandled expression: ${node.type}`, toIrLoc(node));
    return unknownExpression(node);
  }

  lowerFile(file: File, sourceFilename?: string): LoweringResult {
    this.context = new LoweringContext(sourceFilename);
    if (this.assetRefs !== undefined) {
      for (const [name, meta] of this.assetRefs) {
        this.context.registerAssetRef(name, meta.assetKind, meta.ext);
      }
    }

    hoistFunctionNames(file.program.body, this.context);

    const body = this.lowerStatements(file.program.body);

    const module: IrModule = {
      kind: "Module",
      body,
      functions: [...this.context.getFunctions()],
      classes: [...this.context.getClasses()],
      ...(sourceFilename !== undefined ? { sourceFilename } : {}),
    };

    return {
      module,
      diagnostics: this.context.getDiagnostics(),
      ok: !this.context.hasErrors(),
    };
  }
}

function hoistFunctionNames(body: Statement[], ctx: LoweringContext): void {
  for (const stmt of body) {
    if (stmt.type === "FunctionDeclaration" && stmt.id != null) {
      ctx.registerFunctionName(stmt.id.name);
    } else if (stmt.type === "ClassDeclaration" && stmt.id != null) {
      ctx.registerClassName(stmt.id.name);
    } else if (stmt.type === "VariableDeclaration") {
      for (const decl of stmt.declarations) {
        if (
          decl.id.type === "Identifier" &&
          decl.init != null &&
          (decl.init.type === "ArrowFunctionExpression" ||
            decl.init.type === "FunctionExpression")
        ) {
          ctx.registerFunctionName(decl.id.name);
        }
      }
    }
  }
}
