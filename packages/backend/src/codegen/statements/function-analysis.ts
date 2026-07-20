import type {
  IrExpression,
  IrFunctionDecl,
  IrModule,
  IrStatement,
} from "@mc-compiler/ir";
import type { CodegenContext, VarKind } from "../context.js";

export function analyzeFunctions(module: IrModule, ctx: CodegenContext): void {
  const funcs = module.functions;
  const byName = new Map<string, IrFunctionDecl>();
  for (const fn of funcs) byName.set(fn.name, fn);

  const returnKindCache = new Map<string, VarKind | undefined>();

  for (const fn of funcs) {
    const kind = resolveReturnKind(fn.name, byName, returnKindCache);
    if (kind !== undefined) {
      ctx.setFunctionReturnKind(fn.name, kind);
    }
  }

  const callArgKinds = collectCallArgKinds(
    funcs,
    module.body,
    byName,
    returnKindCache,
  );
  for (const fn of funcs) {
    const kinds = inferParamKinds(
      fn,
      byName,
      returnKindCache,
      callArgKinds.get(fn.name),
    );
    ctx.setFunctionParamKinds(fn.name, kinds);
  }

  const edges = new Map<string, Set<string>>();
  for (const fn of funcs) {
    const callees = new Set<string>();
    collectCallees(fn.body, byName, callees);
    edges.set(fn.name, callees);
  }

  const recursive = findRecursive(edges);
  for (const name of recursive) {
    ctx.markRecursive(name);
  }
}

function resolveReturnKind(
  name: string,
  byName: Map<string, IrFunctionDecl>,
  cache: Map<string, VarKind | undefined>,
): VarKind | undefined {
  if (cache.has(name)) return cache.get(name);
  const fn = byName.get(name);
  if (fn === undefined) return undefined;
  cache.set(name, undefined);
  const kind = inferReturnKind(fn.body, byName, cache);
  cache.set(name, kind);
  return kind;
}

function inferParamKinds(
  fn: IrFunctionDecl,
  byName: Map<string, IrFunctionDecl>,
  cache: Map<string, VarKind | undefined>,
  argKinds: (VarKind | undefined)[] | undefined,
): VarKind[] {
  const usage = new Map<string, VarKind>();
  for (const p of fn.params) usage.set(p.name, "unknown");
  scanParamUsage(fn.body, usage);

  return fn.params.map((p, i) => {
    const u = usage.get(p.name);
    if (u === "number" || u === "string") return u;
    const a = argKinds?.[i];
    if (a === "number" || a === "string") return a;
    return "number";
  });
}

export function scanParamUsage(
  stmts: readonly IrStatement[],
  usage: Map<string, VarKind>,
): void {
  const markNumber = (name: string): void => {
    if (usage.has(name) && usage.get(name) !== "string")
      usage.set(name, "number");
  };
  const markString = (name: string): void => {
    if (usage.has(name)) usage.set(name, "string");
  };
  const visitExpr = (expr: IrExpression): void => {
    switch (expr.kind) {
      case "Binary": {
        if (isArithmeticOp(expr.operator)) {
          identNumber(expr.left, markNumber);
          identNumber(expr.right, markNumber);
        } else if (
          expr.operator === "<" ||
          expr.operator === "<=" ||
          expr.operator === ">" ||
          expr.operator === ">="
        ) {
          identNumber(expr.left, markNumber);
          identNumber(expr.right, markNumber);
        } else if (
          expr.operator === "===" ||
          expr.operator === "==" ||
          expr.operator === "!==" ||
          expr.operator === "!="
        ) {
          const other =
            expr.left.kind === "Identifier" ? expr.right : expr.left;
          const id = expr.left.kind === "Identifier" ? expr.left : expr.right;
          if (id.kind === "Identifier") {
            if (other.kind === "StringLiteral") markString(id.name);
            else if (other.kind === "NumericLiteral") markNumber(id.name);
          }
        }
        visitExpr(expr.left);
        visitExpr(expr.right);
        break;
      }
      case "Template":
        for (const e of expr.expressions) visitExpr(e);
        break;
      case "Unary":
        identNumber(expr.argument, markNumber);
        visitExpr(expr.argument);
        break;
      case "Update":
        identNumber(expr.argument, markNumber);
        break;
      case "Assign":
        visitExpr(expr.value);
        break;
      case "Logical":
        visitExpr(expr.left);
        visitExpr(expr.right);
        break;
      case "Conditional":
        visitExpr(expr.test);
        visitExpr(expr.consequent);
        visitExpr(expr.alternate);
        break;
      case "FunctionCallExpr":
      case "Call":
        for (const a of expr.args) visitExpr(a);
        break;
      default:
        break;
    }
  };
  const visit = (list: readonly IrStatement[]): void => {
    for (const stmt of list) {
      switch (stmt.kind) {
        case "Return":
          if (stmt.argument !== undefined) visitExpr(stmt.argument);
          break;
        case "ExpressionStatement":
          visitExpr(stmt.expression);
          break;
        case "VariableDeclaration":
          if (stmt.init !== undefined) visitExpr(stmt.init);
          break;
        case "If":
          visitExpr(stmt.test);
          visit(stmt.consequent);
          if (stmt.alternate !== undefined) visit(stmt.alternate);
          break;
        case "While":
          visitExpr(stmt.test);
          visit(stmt.body);
          break;
        case "For":
          if (stmt.init !== undefined) visit([stmt.init]);
          if (stmt.test !== undefined) visitExpr(stmt.test);
          if (stmt.update !== undefined) visitExpr(stmt.update);
          visit(stmt.body);
          break;
        case "Block":
          visit(stmt.body);
          break;
        default:
          break;
      }
    }
  };
  visit(stmts);
}

function identNumber(expr: IrExpression, mark: (name: string) => void): void {
  if (expr.kind === "Identifier") mark(expr.name);
}

function collectCallArgKinds(
  funcs: readonly IrFunctionDecl[],
  moduleBody: readonly IrStatement[],
  byName: Map<string, IrFunctionDecl>,
  cache: Map<string, VarKind | undefined>,
): Map<string, (VarKind | undefined)[]> {
  const result = new Map<string, (VarKind | undefined)[]>();
  const record = (callee: string, args: readonly IrExpression[]): void => {
    const existing = result.get(callee) ?? [];
    args.forEach((a, i) => {
      const k = exprKind(a, byName, cache);
      if (existing[i] === undefined) existing[i] = k;
    });
    result.set(callee, existing);
  };
  const visitExpr = (expr: IrExpression): void => {
    if (expr.kind === "FunctionCallExpr") {
      record(expr.callee, expr.args);
      for (const a of expr.args) visitExpr(a);
    } else if (expr.kind === "Binary" || expr.kind === "Logical") {
      visitExpr(expr.left);
      visitExpr(expr.right);
    } else if (expr.kind === "Unary" || expr.kind === "Update") {
      visitExpr(expr.argument);
    } else if (expr.kind === "Assign") {
      visitExpr(expr.value);
    } else if (expr.kind === "Conditional") {
      visitExpr(expr.test);
      visitExpr(expr.consequent);
      visitExpr(expr.alternate);
    } else if (expr.kind === "Template") {
      for (const e of expr.expressions) visitExpr(e);
    } else if (expr.kind === "Call") {
      for (const a of expr.args) visitExpr(a);
    }
  };
  const visit = (list: readonly IrStatement[]): void => {
    for (const stmt of list) {
      switch (stmt.kind) {
        case "FunctionCall":
          record(stmt.callee, stmt.args);
          for (const a of stmt.args) visitExpr(a);
          break;
        case "Return":
          if (stmt.argument !== undefined) visitExpr(stmt.argument);
          break;
        case "ExpressionStatement":
          visitExpr(stmt.expression);
          break;
        case "VariableDeclaration":
          if (stmt.init !== undefined) visitExpr(stmt.init);
          break;
        case "If":
          visitExpr(stmt.test);
          visit(stmt.consequent);
          if (stmt.alternate !== undefined) visit(stmt.alternate);
          break;
        case "While":
          visitExpr(stmt.test);
          visit(stmt.body);
          break;
        case "For":
          if (stmt.init !== undefined) visit([stmt.init]);
          if (stmt.test !== undefined) visitExpr(stmt.test);
          if (stmt.update !== undefined) visitExpr(stmt.update);
          visit(stmt.body);
          break;
        case "Block":
          visit(stmt.body);
          break;
        default:
          break;
      }
    }
  };
  for (const fn of funcs) visit(fn.body);
  visit(moduleBody);
  return result;
}

function inferReturnKind(
  body: readonly IrStatement[],
  byName: Map<string, IrFunctionDecl>,
  cache: Map<string, VarKind | undefined>,
): VarKind | undefined {
  let result: VarKind | undefined;
  const visit = (stmts: readonly IrStatement[]): void => {
    for (const stmt of stmts) {
      switch (stmt.kind) {
        case "Return": {
          if (stmt.argument !== undefined) {
            const k = exprKind(stmt.argument, byName, cache);
            result = mergeKind(result, k);
          }
          break;
        }
        case "If":
          visit(stmt.consequent);
          if (stmt.alternate !== undefined) visit(stmt.alternate);
          break;
        case "While":
          visit(stmt.body);
          break;
        case "For":
          visit(stmt.body);
          break;
        case "Block":
          visit(stmt.body);
          break;
        default:
          break;
      }
    }
  };
  visit(body);
  return result;
}

function mergeKind(a: VarKind | undefined, b: VarKind): VarKind {
  if (a === undefined) return b;
  if (a === "string" || b === "string") return "string";
  if (a === "unknown") return b;
  return a;
}

function exprKind(
  expr: IrExpression,
  byName: Map<string, IrFunctionDecl>,
  cache: Map<string, VarKind | undefined>,
): VarKind {
  switch (expr.kind) {
    case "NumericLiteral":
      return "number";
    case "StringLiteral":
    case "Template":
      return "string";
    case "BooleanLiteral":
    case "NullLiteral":
      return "string";
    case "Binary": {
      if (isArithmeticOp(expr.operator)) {
        const l = exprKind(expr.left, byName, cache);
        const r = exprKind(expr.right, byName, cache);
        if (expr.operator === "+" && (l === "string" || r === "string"))
          return "string";
        return "number";
      }
      return "number";
    }
    case "FunctionCallExpr": {
      const k = resolveReturnKind(expr.callee, byName, cache);
      return k ?? "number";
    }
    default:
      return "number";
  }
}

function isArithmeticOp(op: string): boolean {
  return op === "+" || op === "-" || op === "*" || op === "/" || op === "%";
}

function collectCallees(
  stmts: readonly IrStatement[],
  byName: Map<string, IrFunctionDecl>,
  out: Set<string>,
): void {
  for (const stmt of stmts) {
    switch (stmt.kind) {
      case "FunctionCall":
        if (byName.has(stmt.callee)) out.add(stmt.callee);
        collectCalleesInArgs(stmt.args, byName, out);
        break;
      case "Return":
        if (stmt.argument !== undefined)
          collectCalleesInExpr(stmt.argument, byName, out);
        break;
      case "ExpressionStatement":
        collectCalleesInExpr(stmt.expression, byName, out);
        break;
      case "VariableDeclaration":
        if (stmt.init !== undefined)
          collectCalleesInExpr(stmt.init, byName, out);
        break;
      case "If":
        collectCalleesInExpr(stmt.test, byName, out);
        collectCallees(stmt.consequent, byName, out);
        if (stmt.alternate !== undefined)
          collectCallees(stmt.alternate, byName, out);
        break;
      case "While":
        collectCalleesInExpr(stmt.test, byName, out);
        collectCallees(stmt.body, byName, out);
        break;
      case "For":
        if (stmt.init !== undefined) collectCallees([stmt.init], byName, out);
        if (stmt.test !== undefined)
          collectCalleesInExpr(stmt.test, byName, out);
        if (stmt.update !== undefined)
          collectCalleesInExpr(stmt.update, byName, out);
        collectCallees(stmt.body, byName, out);
        break;
      case "Block":
        collectCallees(stmt.body, byName, out);
        break;
      default:
        break;
    }
  }
}

function collectCalleesInArgs(
  args: readonly IrExpression[],
  byName: Map<string, IrFunctionDecl>,
  out: Set<string>,
): void {
  for (const a of args) collectCalleesInExpr(a, byName, out);
}

function collectCalleesInExpr(
  expr: IrExpression,
  byName: Map<string, IrFunctionDecl>,
  out: Set<string>,
): void {
  switch (expr.kind) {
    case "FunctionCallExpr":
      if (byName.has(expr.callee)) out.add(expr.callee);
      collectCalleesInArgs(expr.args, byName, out);
      break;
    case "Binary":
      collectCalleesInExpr(expr.left, byName, out);
      collectCalleesInExpr(expr.right, byName, out);
      break;
    case "Logical":
      collectCalleesInExpr(expr.left, byName, out);
      collectCalleesInExpr(expr.right, byName, out);
      break;
    case "Unary":
    case "Update":
      collectCalleesInExpr(expr.argument, byName, out);
      break;
    case "Assign":
      collectCalleesInExpr(expr.target, byName, out);
      collectCalleesInExpr(expr.value, byName, out);
      break;
    case "Conditional":
      collectCalleesInExpr(expr.test, byName, out);
      collectCalleesInExpr(expr.consequent, byName, out);
      collectCalleesInExpr(expr.alternate, byName, out);
      break;
    case "Template":
      for (const e of expr.expressions) collectCalleesInExpr(e, byName, out);
      break;
    case "Call":
      collectCalleesInArgs(expr.args, byName, out);
      break;
    default:
      break;
  }
}

export function findRecursive(edges: Map<string, Set<string>>): Set<string> {
  const recursive = new Set<string>();
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  let counter = 0;

  const strongconnect = (v: string): void => {
    index.set(v, counter);
    low.set(v, counter);
    counter++;
    stack.push(v);
    onStack.add(v);

    for (const w of edges.get(v) ?? []) {
      if (!index.has(w)) {
        strongconnect(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (onStack.has(w)) {
        low.set(v, Math.min(low.get(v)!, index.get(w)!));
      }
    }

    if (low.get(v) === index.get(v)) {
      const component: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        component.push(w);
      } while (w !== v);

      if (component.length > 1) {
        for (const n of component) recursive.add(n);
      } else {
        const n = component[0]!;
        if ((edges.get(n) ?? new Set()).has(n)) {
          recursive.add(n);
        }
      }
    }
  };

  for (const v of edges.keys()) {
    if (!index.has(v)) strongconnect(v);
  }
  return recursive;
}
