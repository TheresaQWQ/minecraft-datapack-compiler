import type {
  IrExpression,
  IrFunctionCall,
  IrFunctionDecl,
  IrModule,
  IrStatement,
} from "../ir/index.js";

interface AliasRule {
  target: string;
  params: string[];
  args: IrExpression[];
}

export function inlineReturnAliases(module: IrModule): IrModule {
  const aliases = collectAliases(module.functions);
  if (aliases.size === 0) return module;

  const keptFunctions = module.functions
    .filter((fn) => !aliases.has(fn.name))
    .map((fn) => ({ ...fn, body: rewriteStatements(fn.body, aliases) }));

  const body = rewriteStatements(module.body, aliases);

  return { ...module, body, functions: keptFunctions };
}

function collectAliases(
  functions: readonly IrFunctionDecl[],
): Map<string, AliasRule> {
  const raw = new Map<string, AliasRule>();

  for (const fn of functions) {
    if (fn.body.length !== 1) continue;
    const only = fn.body[0]!;
    if (only.kind !== "FunctionCall") continue;
    if (fn.params.length === 0) continue;
    raw.set(fn.name, {
      target: only.callee,
      params: fn.params.map((p) => p.name),
      args: only.args,
    });
  }

  const resolved = new Map<string, AliasRule>();
  for (const [name] of raw) {
    const rule = resolveChain(name, raw);
    if (rule !== undefined) resolved.set(name, rule);
  }
  return resolved;
}

function resolveChain(
  name: string,
  raw: Map<string, AliasRule>,
): AliasRule | undefined {
  const seen = new Set<string>([name]);
  let rule = raw.get(name)!;

  while (raw.has(rule.target)) {
    if (seen.has(rule.target)) return undefined;
    seen.add(rule.target);
    const next = raw.get(rule.target)!;
    const bindings = new Map<string, IrExpression>();
    next.params.forEach((p, i) => {
      const arg = rule.args[i];
      if (arg !== undefined) bindings.set(p, arg);
    });
    rule = {
      target: next.target,
      params: rule.params,
      args: next.args.map((a) => substitute(a, bindings)),
    };
  }
  return rule;
}

function rewriteStatements(
  statements: readonly IrStatement[],
  aliases: Map<string, AliasRule>,
): IrStatement[] {
  return statements.map((stmt) => rewriteStatement(stmt, aliases));
}

function rewriteStatement(
  stmt: IrStatement,
  aliases: Map<string, AliasRule>,
): IrStatement {
  switch (stmt.kind) {
    case "FunctionCall": {
      const rule = aliases.get(stmt.callee);
      if (rule === undefined) return stmt;
      return applyAlias(stmt, rule);
    }
    case "TickHandler":
      return { ...stmt, body: rewriteStatements(stmt.body, aliases) };
    case "Block":
      return { ...stmt, body: rewriteStatements(stmt.body, aliases) };
    case "If": {
      const consequent = rewriteStatements(stmt.consequent, aliases);
      const next: IrStatement = { ...stmt, consequent };
      if (stmt.alternate !== undefined) {
        (next as Extract<IrStatement, { kind: "If" }>).alternate =
          rewriteStatements(stmt.alternate, aliases);
      }
      return next;
    }
    case "Execute":
      return { ...stmt, run: rewriteStatements(stmt.run, aliases) };
    case "While":
      return { ...stmt, body: rewriteStatements(stmt.body, aliases) };
    case "For": {
      const next: Extract<IrStatement, { kind: "For" }> = {
        ...stmt,
        body: rewriteStatements(stmt.body, aliases),
      };
      if (stmt.init !== undefined) {
        next.init = rewriteStatement(stmt.init, aliases);
      }
      return next;
    }
    default:
      return stmt;
  }
}

function applyAlias(call: IrFunctionCall, rule: AliasRule): IrFunctionCall {
  const bindings = new Map<string, IrExpression>();
  rule.params.forEach((p, i) => {
    const arg = call.args[i];
    if (arg !== undefined) bindings.set(p, arg);
  });
  const args = rule.args.map((a) => substitute(a, bindings));
  return { ...call, callee: rule.target, args };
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
    case "FunctionCallExpr":
      return { ...expr, args: expr.args.map((a) => substitute(a, bindings)) };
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
