import type {
  IrExpression,
  IrFunctionCall,
  IrFunctionDecl,
  IrModule,
  IrStatement,
} from "../ir/index.js";

interface MacroDef {
  params: string[];
  body: IrStatement[];
}

export function inlineMacros(module: IrModule): IrModule {
  const macros = collectMacros(module.functions);
  if (macros.size === 0) return module;

  expandMacroBodies(macros);

  const keptFunctions = module.functions
    .filter((fn) => !macros.has(fn.name))
    .map((fn) => ({ ...fn, body: inlineStatements(fn.body, macros) }));
  const body = inlineStatements(module.body, macros);

  return { ...module, body, functions: keptFunctions };
}

function collectMacros(
  functions: readonly IrFunctionDecl[],
): Map<string, MacroDef> {
  const macros = new Map<string, MacroDef>();
  for (const fn of functions) {
    if (fn.params.length === 0) continue;
    if (callsSelf(fn.name, fn.body)) continue;
    if (hasReturn(fn.body)) continue;
    if (hasVarDecl(fn.body)) continue;
    macros.set(fn.name, {
      params: fn.params.map((p) => p.name),
      body: fn.body,
    });
  }
  removeRecursiveMacros(macros);
  return macros;
}

function expandMacroBodies(macros: Map<string, MacroDef>): void {
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 1000) {
    changed = false;
    for (const [name, def] of macros) {
      const expanded = inlineStatements(def.body, macros, name);
      if (expanded !== def.body) {
        macros.set(name, { params: def.params, body: expanded });
        changed = true;
      }
    }
  }
}

function inlineStatements(
  statements: readonly IrStatement[],
  macros: Map<string, MacroDef>,
  self?: string,
): IrStatement[] {
  let changed = false;
  const out: IrStatement[] = [];
  for (const stmt of statements) {
    const inlined = inlineStatement(stmt, macros, self);
    if (inlined.changed) changed = true;
    for (const s of inlined.statements) out.push(s);
  }
  return changed ? out : (statements as IrStatement[]);
}

interface InlineResult {
  statements: IrStatement[];
  changed: boolean;
}

function inlineStatement(
  stmt: IrStatement,
  macros: Map<string, MacroDef>,
  self?: string,
): InlineResult {
  switch (stmt.kind) {
    case "FunctionCall": {
      const def = stmt.callee !== self ? macros.get(stmt.callee) : undefined;
      if (def === undefined) return { statements: [stmt], changed: false };
      const bindings = new Map<string, IrExpression>();
      def.params.forEach((p, i) => {
        const arg = stmt.args[i];
        if (arg !== undefined) bindings.set(p, arg);
      });
      const substituted = def.body.map((s) => substituteStatement(s, bindings));
      const expanded = inlineStatements(substituted, macros, self);
      return { statements: [...expanded], changed: true };
    }
    case "ExpressionStatement": {
      if (stmt.expression.kind === "FunctionCallExpr") {
        const callee = stmt.expression.callee;
        const def = callee !== self ? macros.get(callee) : undefined;
        if (def !== undefined) {
          const bindings = new Map<string, IrExpression>();
          def.params.forEach((p, i) => {
            const arg =
              stmt.expression.kind === "FunctionCallExpr"
                ? stmt.expression.args[i]
                : undefined;
            if (arg !== undefined) bindings.set(p, arg);
          });
          const substituted = def.body.map((s) =>
            substituteStatement(s, bindings),
          );
          const expanded = inlineStatements(substituted, macros, self);
          return { statements: [...expanded], changed: true };
        }
      }
      return { statements: [stmt], changed: false };
    }
    case "TickHandler": {
      const body = inlineStatements(stmt.body, macros, self);
      return { statements: [{ ...stmt, body }], changed: body !== stmt.body };
    }
    case "Block": {
      const body = inlineStatements(stmt.body, macros, self);
      return { statements: [{ ...stmt, body }], changed: body !== stmt.body };
    }
    case "Execute": {
      const run = inlineStatements(stmt.run, macros, self);
      return { statements: [{ ...stmt, run }], changed: run !== stmt.run };
    }
    case "If": {
      const consequent = inlineStatements(stmt.consequent, macros, self);
      const next: Extract<IrStatement, { kind: "If" }> = {
        ...stmt,
        consequent,
      };
      let changed = consequent !== stmt.consequent;
      if (stmt.alternate !== undefined) {
        const alternate = inlineStatements(stmt.alternate, macros, self);
        next.alternate = alternate;
        if (alternate !== stmt.alternate) changed = true;
      }
      return { statements: [next], changed };
    }
    case "While": {
      const body = inlineStatements(stmt.body, macros, self);
      return { statements: [{ ...stmt, body }], changed: body !== stmt.body };
    }
    case "For": {
      const body = inlineStatements(stmt.body, macros, self);
      const next: Extract<IrStatement, { kind: "For" }> = { ...stmt, body };
      return { statements: [next], changed: body !== stmt.body };
    }
    default:
      return { statements: [stmt], changed: false };
  }
}

function substituteStatement(
  stmt: IrStatement,
  bindings: Map<string, IrExpression>,
): IrStatement {
  switch (stmt.kind) {
    case "ExpressionStatement":
      return { ...stmt, expression: substitute(stmt.expression, bindings) };
    case "FunctionCall": {
      const replacement = bindings.get(stmt.callee);
      const callee =
        replacement !== undefined && replacement.kind === "Identifier"
          ? replacement.name
          : stmt.callee;
      return {
        ...stmt,
        callee,
        args: stmt.args.map((a) => substitute(a, bindings)),
      };
    }
    case "Scoreboard":
    case "Data":
    case "SimpleCommand":
    case "Command":
      return { ...stmt, args: stmt.args.map((a) => substitute(a, bindings)) };
    case "Execute":
      return {
        ...stmt,
        clauses: stmt.clauses.map((c) => substituteClause(c, bindings)),
        run: stmt.run.map((s) => substituteStatement(s, bindings)),
      };
    case "If": {
      const next: Extract<IrStatement, { kind: "If" }> = {
        ...stmt,
        test: substitute(stmt.test, bindings),
        consequent: stmt.consequent.map((s) =>
          substituteStatement(s, bindings),
        ),
      };
      if (stmt.alternate !== undefined) {
        next.alternate = stmt.alternate.map((s) =>
          substituteStatement(s, bindings),
        );
      }
      return next;
    }
    case "Block":
      return {
        ...stmt,
        body: stmt.body.map((s) => substituteStatement(s, bindings)),
      };
    case "While":
      return {
        ...stmt,
        test: substitute(stmt.test, bindings),
        body: stmt.body.map((s) => substituteStatement(s, bindings)),
      };
    case "TickHandler":
      return {
        ...stmt,
        body: stmt.body.map((s) => substituteStatement(s, bindings)),
      };
    default:
      return stmt;
  }
}

function substituteClause(
  clause: import("../ir/index.js").IrExecuteClause,
  bindings: Map<string, IrExpression>,
): import("../ir/index.js").IrExecuteClause {
  switch (clause.kind) {
    case "as":
    case "at":
    case "positioned":
    case "ifEntity":
    case "unlessEntity":
    case "ifRaw":
    case "unlessRaw":
    case "raw":
    case "storeResult":
    case "storeSuccess":
      return { ...clause, arg: substitute(clause.arg, bindings) };
    case "if":
    case "unless":
      return { ...clause, test: substitute(clause.test, bindings) };
    case "ifBlock":
    case "unlessBlock":
      return {
        ...clause,
        pos: substitute(clause.pos, bindings),
        block: substitute(clause.block, bindings),
      };
    default:
      return clause;
  }
}

function substitute(
  expr: IrExpression,
  bindings: Map<string, IrExpression>,
): IrExpression {
  switch (expr.kind) {
    case "Identifier": {
      const replacement = bindings.get(expr.name);
      return replacement ?? expr;
    }
    case "Member":
      return {
        ...expr,
        object: substitute(expr.object, bindings),
        property: substitute(expr.property, bindings),
      };
    case "Call":
      return {
        ...expr,
        callee: substitute(expr.callee, bindings),
        args: expr.args.map((a) => substitute(a, bindings)),
      };
    case "FunctionCallExpr": {
      const replacement = bindings.get(expr.callee);
      const callee =
        replacement !== undefined && replacement.kind === "Identifier"
          ? replacement.name
          : expr.callee;
      return {
        ...expr,
        callee,
        args: expr.args.map((a) => substitute(a, bindings)),
      };
    }
    case "Unary":
      return { ...expr, argument: substitute(expr.argument, bindings) };
    case "Update":
      return { ...expr, argument: substitute(expr.argument, bindings) };
    case "Binary":
      return {
        ...expr,
        left: substitute(expr.left, bindings),
        right: substitute(expr.right, bindings),
      };
    case "Logical":
      return {
        ...expr,
        left: substitute(expr.left, bindings),
        right: substitute(expr.right, bindings),
      };
    case "Assign":
      return {
        ...expr,
        target: substitute(expr.target, bindings),
        value: substitute(expr.value, bindings),
      };
    case "Conditional":
      return {
        ...expr,
        test: substitute(expr.test, bindings),
        consequent: substitute(expr.consequent, bindings),
        alternate: substitute(expr.alternate, bindings),
      };
    case "Template":
      return {
        ...expr,
        expressions: expr.expressions.map((e) => substitute(e, bindings)),
      };
    case "Array":
      return {
        ...expr,
        elements: expr.elements.map((e) => substitute(e, bindings)),
      };
    case "Object":
      return {
        ...expr,
        properties: expr.properties.map((p) => ({
          ...p,
          value: substitute(p.value, bindings),
        })),
      };
    default:
      return expr;
  }
}

function callsSelf(name: string, body: readonly IrStatement[]): boolean {
  return collectCallees(body).has(name);
}

function collectCallees(body: readonly IrStatement[]): Set<string> {
  const callees = new Set<string>();
  const visitStmt = (stmt: IrStatement): void => {
    switch (stmt.kind) {
      case "FunctionCall":
        callees.add(stmt.callee);
        break;
      case "ExpressionStatement":
        if (stmt.expression.kind === "FunctionCallExpr")
          callees.add(stmt.expression.callee);
        break;
      case "TickHandler":
      case "Block":
      case "While":
        stmt.body.forEach(visitStmt);
        break;
      case "Execute":
        stmt.run.forEach(visitStmt);
        break;
      case "If":
        stmt.consequent.forEach(visitStmt);
        stmt.alternate?.forEach(visitStmt);
        break;
      case "For":
        stmt.body.forEach(visitStmt);
        break;
      default:
        break;
    }
  };
  body.forEach(visitStmt);
  return callees;
}

function hasReturn(body: readonly IrStatement[]): boolean {
  return anyStatement(body, (s) => s.kind === "Return");
}

function hasVarDecl(body: readonly IrStatement[]): boolean {
  return anyStatement(body, (s) => s.kind === "VariableDeclaration");
}

function anyStatement(
  body: readonly IrStatement[],
  pred: (s: IrStatement) => boolean,
): boolean {
  for (const stmt of body) {
    if (pred(stmt)) return true;
    switch (stmt.kind) {
      case "TickHandler":
      case "Block":
      case "While":
        if (anyStatement(stmt.body, pred)) return true;
        break;
      case "Execute":
        if (anyStatement(stmt.run, pred)) return true;
        break;
      case "If":
        if (anyStatement(stmt.consequent, pred)) return true;
        if (stmt.alternate !== undefined && anyStatement(stmt.alternate, pred))
          return true;
        break;
      case "For":
        if (anyStatement(stmt.body, pred)) return true;
        break;
      default:
        break;
    }
  }
  return false;
}

function removeRecursiveMacros(macros: Map<string, MacroDef>): void {
  const names = new Set(macros.keys());
  const edges = new Map<string, Set<string>>();
  for (const [name, def] of macros) {
    const callees = new Set<string>();
    for (const c of collectCallees(def.body)) {
      if (names.has(c)) callees.add(c);
    }
    edges.set(name, callees);
  }
  const inCycle = new Set<string>();
  for (const start of names) {
    const stack = [start];
    const seen = new Set<string>();
    while (stack.length > 0) {
      const cur = stack.pop()!;
      for (const next of edges.get(cur) ?? []) {
        if (next === start) {
          inCycle.add(start);
          break;
        }
        if (!seen.has(next)) {
          seen.add(next);
          stack.push(next);
        }
      }
    }
  }
  for (const name of inCycle) macros.delete(name);
}
