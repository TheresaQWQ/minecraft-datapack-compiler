import type {
  IrClassDecl,
  IrClassMethod,
  IrExpression,
  IrModule,
  IrStatement,
} from "@mc-compiler/ir";
import type { CodegenContext, VarKind } from "../context.js";
import { findRecursive, scanParamUsage } from "./function-analysis.js";
import { methodUserName } from "./class-decl.js";

export function analyzeClasses(module: IrModule, ctx: CodegenContext): void {
  for (const cls of module.classes) {
    for (const method of cls.methods) {
      const userName = methodUserName(cls.name, method.name);

      const returnKind = inferMethodReturnKind(method, cls);
      if (returnKind !== undefined) {
        ctx.setFunctionReturnKind(userName, returnKind);
      }

      const usage = new Map<string, VarKind>();
      for (const p of method.params) usage.set(p.name, "unknown");
      scanParamUsage(method.body, usage);
      const kinds = method.params.map((p) => {
        const u = usage.get(p.name);
        return u === "number" || u === "string" ? u : "number";
      });
      ctx.setFunctionParamKinds(userName, kinds);
    }

    const edges = new Map<string, Set<string>>();
    for (const method of cls.methods) {
      const callees = new Set<string>();
      collectThisMethodCalls(method.body, cls, callees);
      edges.set(methodUserName(cls.name, method.name), callees);
    }
    const recursive = findRecursive(edges);
    for (const name of recursive) ctx.markRecursive(name);
  }
}

function inferMethodReturnKind(
  method: IrClassMethod,
  cls: IrClassDecl,
): VarKind | undefined {
  let result: VarKind | undefined;
  const merge = (k: VarKind): void => {
    if (result === undefined) result = k;
    else if (result === "string" || k === "string") result = "string";
  };
  const visit = (stmts: readonly IrStatement[]): void => {
    for (const stmt of stmts) {
      switch (stmt.kind) {
        case "Return":
          if (stmt.argument !== undefined)
            merge(returnExprKind(stmt.argument, cls));
          break;
        case "If":
          visit(stmt.consequent);
          if (stmt.alternate !== undefined) visit(stmt.alternate);
          break;
        case "While":
        case "For":
        case "Block":
          visit(stmt.body);
          break;
        default:
          break;
      }
    }
  };
  visit(method.body);
  return result;
}

function returnExprKind(expr: IrExpression, cls: IrClassDecl): VarKind {
  if (
    expr.kind === "Member" &&
    !expr.computed &&
    expr.object.kind === "This" &&
    expr.property.kind === "StringLiteral"
  ) {
    const fieldName = expr.property.value;
    const field = cls.fields.find((f) => f.name === fieldName);
    if (field !== undefined) return field.fieldKind as VarKind;
  }
  return simpleExprKind(expr);
}

function simpleExprKind(expr: IrExpression): VarKind {
  switch (expr.kind) {
    case "NumericLiteral":
      return "number";
    case "StringLiteral":
    case "Template":
    case "BooleanLiteral":
    case "NullLiteral":
      return "string";
    case "Binary":
      if (
        expr.operator === "+" &&
        (simpleExprKind(expr.left) === "string" ||
          simpleExprKind(expr.right) === "string")
      )
        return "string";
      return "number";
    default:
      return "number";
  }
}

function collectThisMethodCalls(
  stmts: readonly IrStatement[],
  cls: IrClassDecl,
  out: Set<string>,
): void {
  const visitExpr = (expr: IrExpression): void => {
    if (expr.kind === "MethodCall") {
      if (
        expr.instance === "this" &&
        cls.methods.some((m) => m.name === expr.method)
      ) {
        out.add(methodUserName(cls.name, expr.method));
      }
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
    } else if (expr.kind === "Call" || expr.kind === "FunctionCallExpr") {
      for (const a of expr.args) visitExpr(a);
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
