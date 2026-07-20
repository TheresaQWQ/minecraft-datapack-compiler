import type { IrExpression, IrStatement } from "@mc-compiler/ir";

export type LiveAcrossMap = Map<object, Set<string>>;

export function computeLiveAcrossCalls(
  body: readonly IrStatement[],
): LiveAcrossMap {
  const map: LiveAcrossMap = new Map();
  const live = new Set<string>();
  visitStatements(body, live, map);
  return map;
}

function visitStatements(
  stmts: readonly IrStatement[],
  live: Set<string>,
  map: LiveAcrossMap,
): void {
  for (let i = stmts.length - 1; i >= 0; i--) {
    visitStatement(stmts[i]!, live, map);
  }
}

function visitStatement(
  stmt: IrStatement,
  live: Set<string>,
  map: LiveAcrossMap,
): void {
  switch (stmt.kind) {
    case "VariableDeclaration": {
      live.delete(stmt.name);
      if (stmt.init !== undefined) {
        visitExpr(stmt.init, live, map);
      }
      break;
    }
    case "ExpressionStatement": {
      const expr = stmt.expression;
      if (expr.kind === "Assign" && expr.target.kind === "Identifier") {
        if (expr.operator === "=") live.delete(expr.target.name);
        else live.add(expr.target.name);
        visitExpr(expr.value, live, map);
      } else if (
        expr.kind === "Update" &&
        expr.argument.kind === "Identifier"
      ) {
        live.add(expr.argument.name);
      } else {
        visitExpr(expr, live, map);
      }
      break;
    }
    case "Return": {
      if (stmt.argument !== undefined) visitExpr(stmt.argument, live, map);
      break;
    }
    case "FunctionCall": {
      map.set(stmt, new Set(live));
      for (let i = stmt.args.length - 1; i >= 0; i--) {
        visitExpr(stmt.args[i]!, live, map);
      }
      break;
    }
    case "If": {
      const consequent = new Set(live);
      visitStatements(stmt.consequent, consequent, map);
      const alternate = new Set(live);
      if (stmt.alternate !== undefined)
        visitStatements(stmt.alternate, alternate, map);
      live.clear();
      for (const v of consequent) live.add(v);
      for (const v of alternate) live.add(v);
      visitExpr(stmt.test, live, map);
      break;
    }
    case "While": {
      const body = new Set(live);
      visitStatements(stmt.body, body, map);
      for (const v of body) live.add(v);
      const body2 = new Set(live);
      visitStatements(stmt.body, body2, map);
      for (const v of body2) live.add(v);
      visitExpr(stmt.test, live, map);
      break;
    }
    case "For": {
      const body = new Set(live);
      if (stmt.update !== undefined) visitExpr(stmt.update, body, map);
      visitStatements(stmt.body, body, map);
      for (const v of body) live.add(v);
      if (stmt.test !== undefined) visitExpr(stmt.test, live, map);
      if (stmt.init !== undefined) visitStatement(stmt.init, live, map);
      break;
    }
    case "Block": {
      visitStatements(stmt.body, live, map);
      break;
    }
    default:
      break;
  }
}

function visitExpr(
  expr: IrExpression,
  live: Set<string>,
  map: LiveAcrossMap,
): void {
  switch (expr.kind) {
    case "Identifier":
      live.add(expr.name);
      break;
    case "FunctionCallExpr": {
      map.set(expr, new Set(live));
      for (let i = expr.args.length - 1; i >= 0; i--) {
        visitExpr(expr.args[i]!, live, map);
      }
      break;
    }
    case "Call":
      for (let i = expr.args.length - 1; i >= 0; i--) {
        visitExpr(expr.args[i]!, live, map);
      }
      break;
    case "Binary":
    case "Logical":
      visitExpr(expr.right, live, map);
      visitExpr(expr.left, live, map);
      break;
    case "Unary":
      visitExpr(expr.argument, live, map);
      break;
    case "Update":
      if (expr.argument.kind === "Identifier") live.add(expr.argument.name);
      else visitExpr(expr.argument, live, map);
      break;
    case "Assign":
      visitExpr(expr.value, live, map);
      if (expr.target.kind === "Identifier") {
        if (expr.operator === "=") live.delete(expr.target.name);
        else live.add(expr.target.name);
      } else {
        visitExpr(expr.target, live, map);
      }
      break;
    case "Conditional":
      visitExpr(expr.alternate, live, map);
      visitExpr(expr.consequent, live, map);
      visitExpr(expr.test, live, map);
      break;
    case "Template":
      for (let i = expr.expressions.length - 1; i >= 0; i--) {
        visitExpr(expr.expressions[i]!, live, map);
      }
      break;
    case "Member":
      if (expr.computed) visitExpr(expr.property, live, map);
      visitExpr(expr.object, live, map);
      break;
    case "Array":
      for (let i = expr.elements.length - 1; i >= 0; i--) {
        visitExpr(expr.elements[i]!, live, map);
      }
      break;
    case "Object":
      for (let i = expr.properties.length - 1; i >= 0; i--) {
        visitExpr(expr.properties[i]!.value, live, map);
      }
      break;
    default:
      break;
  }
}
