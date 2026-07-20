import type {
  ArrowFunctionExpression,
  BlockStatement,
  BreakStatement,
  CallExpression,
  ClassDeclaration,
  ClassMethod,
  ClassProperty,
  ContinueStatement,
  Expression,
  ExpressionStatement,
  ForStatement,
  FunctionDeclaration,
  FunctionExpression,
  Identifier,
  IfStatement,
  ObjectExpression,
  ObjectProperty,
  ReturnStatement,
  Statement,
  Super,
  VariableDeclaration,
  WhileStatement,
} from "@babel/types";
import * as t from "@babel/types";
import type {
  IrAssetRef,
  IrClassDecl,
  IrClassField,
  IrClassMethod,
  IrExpression,
  IrExecuteClause,
  IrFieldKind,
  IrFunctionDecl,
  IrParam,
  IrResourceCategory,
  IrSourceLocation,
  IrStatement,
} from "../../ir/index.js";
import { toIrLoc, type LoweringApi, type LoweringVisitors } from "../lower.js";
import {
  BUILTIN_TICK,
  BUILTIN_EXECUTE,
  EXECUTE_SUBCOMMANDS,
  SCOREBOARD_ACTIONS,
  DATA_ACTIONS,
  getCommandBuiltin,
  getCalleeName,
  getResourceBuiltin,
  getScoreboardAction,
  getDataAction,
  getSimpleCommandBuiltin,
  isExecuteRunCall,
  isTickCall,
  type CommandBuiltinName,
} from "../builtins.js";
import { lowerArguments } from "./expressions.js";

function locOf(node: { loc?: unknown } & Parameters<typeof toIrLoc>[0]): {
  loc?: IrSourceLocation;
} {
  const loc = toIrLoc(node as Parameters<typeof toIrLoc>[0]);
  return loc !== undefined ? { loc } : {};
}

function functionBodyStatements(
  fn: ArrowFunctionExpression | FunctionExpression,
  api: LoweringApi,
): IrStatement[] {
  if (fn.body.type === "BlockStatement") {
    return api.lowerStatements(fn.body.body);
  }
  if (fn.body.type === "CallExpression") {
    const wrapped: ExpressionStatement = {
      type: "ExpressionStatement",
      expression: fn.body,
    } as ExpressionStatement;
    return api.lowerStatements([wrapped]);
  }
  const expression = api.lowerExpression(fn.body);
  const stmt: IrStatement = { kind: "ExpressionStatement", expression };
  return [stmt];
}

function inferFieldKind(
  member: ClassProperty,
  defaultExpr: IrExpression | undefined,
  api: LoweringApi,
): IrFieldKind {
  const annotation = member.typeAnnotation;
  if (annotation != null && annotation.type === "TSTypeAnnotation") {
    const t = annotation.typeAnnotation.type;
    if (t === "TSNumberKeyword") return "number";
    if (t === "TSStringKeyword") return "string";
  }
  if (defaultExpr !== undefined) {
    if (defaultExpr.kind === "NumericLiteral") return "number";
    if (defaultExpr.kind === "StringLiteral" || defaultExpr.kind === "Template")
      return "string";
  }
  const fieldName =
    member.key.type === "Identifier" ? member.key.name : "<field>";
  api.ctx.warn(
    `Cannot infer type of field ${fieldName}; defaulting to number`,
    toIrLoc(member),
  );
  return "number";
}

function lowerParams(
  fn:
    | ArrowFunctionExpression
    | FunctionExpression
    | FunctionDeclaration
    | ClassMethod,
  api: LoweringApi,
): IrParam[] {
  const params: IrParam[] = [];
  for (const param of fn.params) {
    if (param.type === "Identifier") {
      params.push({ kind: "Param", name: param.name, ...locOf(param) });
    } else {
      api.ctx.warn("Destructuring / rest parameters are not supported yet", toIrLoc(param));
    }
  }
  return params;
}

function defineFunction(
  name: string,
  params: IrParam[],
  body: IrStatement[],
  loc: { loc?: IrSourceLocation },
  api: LoweringApi,
): null {
  const fn: IrFunctionDecl =
    loc.loc !== undefined
      ? { kind: "FunctionDecl", name, params, body, loc: loc.loc }
      : { kind: "FunctionDecl", name, params, body };
  api.ctx.defineFunction(fn);
  return null;
}

function lowerTick(call: CallExpression, api: LoweringApi): IrStatement {
  const [callback] = call.arguments;
  if (
    callback === undefined ||
    (callback.type !== "ArrowFunctionExpression" &&
      callback.type !== "FunctionExpression")
  ) {
    api.ctx.error(`${BUILTIN_TICK}() requires a function callback as its argument`, toIrLoc(call));
    return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
  }
  const body = functionBodyStatements(callback, api);
  return { kind: "TickHandler", body, ...locOf(call) };
}

function lowerCommand(
  command: CommandBuiltinName,
  call: CallExpression,
  api: LoweringApi,
): IrStatement {
  const args = lowerArguments(call.arguments, api);
  return { kind: "Command", command, args, ...locOf(call) };
}

function lowerExecute(call: CallExpression, api: LoweringApi): IrStatement {
  const runArgs = call.arguments;
  const callback = runArgs[0];
  let run: IrStatement[];
  if (
    callback !== undefined &&
    runArgs.length === 1 &&
    (callback.type === "ArrowFunctionExpression" ||
      callback.type === "FunctionExpression")
  ) {
    run = functionBodyStatements(callback, api);
  } else if (
    callback !== undefined &&
    runArgs.length === 1 &&
    callback.type === "Identifier"
  ) {
    const callExpr: IrExpression = {
      kind: "Call",
      callee: api.lowerExpression(callback),
      args: [],
      ...locOf(callback),
    };
    run = [
      { kind: "ExpressionStatement", expression: callExpr, ...locOf(callback) },
    ];
  } else if (
    callback !== undefined &&
    runArgs.length === 1 &&
    callback.type === "MemberExpression"
  ) {
    const callExpr: IrExpression = {
      kind: "Call",
      callee: api.lowerExpression(callback),
      args: [],
      ...locOf(callback),
    };
    run = [
      { kind: "ExpressionStatement", expression: callExpr, ...locOf(callback) },
    ];
  } else {
    api.ctx.error(
      "execute(...).run() requires a function callback or function reference argument",
      toIrLoc(call),
    );
    return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
  }

  const clauses: IrExecuteClause[] = [];
  let node: Expression | Super = (call.callee as { object: Expression }).object;

  while (true) {
    if (node.type === "Super") {
      api.ctx.error("Unrecognized execute chain call", toIrLoc(node));
      return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
    }
    if (
      node.type === "CallExpression" &&
      getCalleeName(node) === BUILTIN_EXECUTE
    ) {
      if (node.arguments.length !== 0) {
        api.ctx.error("execute() takes no arguments", toIrLoc(node));
        return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
      }
      break;
    }
    if (
      node.type !== "CallExpression" ||
      node.callee.type !== "MemberExpression" ||
      node.callee.computed ||
      node.callee.property.type !== "Identifier"
    ) {
      api.ctx.error("Unrecognized execute chain call", toIrLoc(node));
      return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
    }
    const method = node.callee.property.name;
    if (!EXECUTE_SUBCOMMANDS.has(method) || method === "run") {
      api.ctx.error(`Unsupported execute subcommand: ${method}`, toIrLoc(node));
      return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
    }
    const clause = lowerExecuteClause(method, node, api);
    if (clause === undefined) {
      return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
    }
    clauses.push(clause);
    node = node.callee.object;
  }

  clauses.reverse();
  return { kind: "Execute", clauses, run, ...locOf(call) };
}

function lowerExecuteClause(
  method: string,
  call: CallExpression,
  api: LoweringApi,
): IrExecuteClause | undefined {
  if (method === "ifBlock" || method === "unlessBlock") {
    const [posArg, blockArg] = call.arguments;
    if (
      posArg === undefined ||
      blockArg === undefined ||
      !isExpressionArg(posArg) ||
      !isExpressionArg(blockArg)
    ) {
      api.ctx.error(
        `execute .${method}() requires both a position and a block argument`,
        toIrLoc(call),
      );
      return undefined;
    }
    return {
      kind: method,
      pos: api.lowerExpression(posArg),
      block: api.lowerExpression(blockArg),
    };
  }

  const [arg] = call.arguments;
  if (arg === undefined || !isExpressionArg(arg)) {
    api.ctx.error(`execute .${method}() requires one argument`, toIrLoc(call));
    return undefined;
  }
  const expr = api.lowerExpression(arg);
  if (method === "as" || method === "at" || method === "positioned") {
    return { kind: method, arg: expr };
  }
  if (method === "if" || method === "unless") {
    return { kind: method, test: expr };
  }
  if (method === "ifEntity" || method === "unlessEntity") {
    return { kind: method, arg: expr };
  }
  if (
    method === "ifRaw" ||
    method === "unlessRaw" ||
    method === "raw" ||
    method === "storeResult" ||
    method === "storeSuccess"
  ) {
    return { kind: method, arg: expr };
  }
  api.ctx.error(`Unsupported execute subcommand: ${method}`, toIrLoc(call));
  return undefined;
}

function lowerScoreboard(
  action: string,
  call: CallExpression,
  api: LoweringApi,
): IrStatement {
  if (!SCOREBOARD_ACTIONS.has(action)) {
    api.ctx.error(`Unsupported scoreboard action: ${action}`, toIrLoc(call));
    return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
  }
  const args = lowerArguments(call.arguments, api);
  return { kind: "Scoreboard", action, args, ...locOf(call) };
}

function lowerData(
  action: string,
  call: CallExpression,
  api: LoweringApi,
): IrStatement {
  if (!DATA_ACTIONS.has(action)) {
    api.ctx.error(`Unsupported data action: ${action}`, toIrLoc(call));
    return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
  }
  const args = lowerArguments(call.arguments, api);
  return { kind: "Data", action, args, ...locOf(call) };
}

function lowerSimpleCommand(
  name: string,
  call: CallExpression,
  api: LoweringApi,
): IrStatement {
  const args = lowerArguments(call.arguments, api);
  return { kind: "SimpleCommand", name, args, ...locOf(call) };
}

const PURE_JSON_RESOURCE_CATEGORIES: ReadonlySet<IrResourceCategory> =
  new Set(["model", "blockstate", "item_model"]);
const PURE_BINARY_RESOURCE_CATEGORIES: ReadonlySet<IrResourceCategory> =
  new Set(["texture", "sound"]);
const MIXED_RESOURCE_CATEGORIES: ReadonlySet<IrResourceCategory> = new Set([
  "font",
]);

interface ResourceIdInfo {
  value: string;
  expr?: IrExpression;
}

function lowerResource(
  category: IrResourceCategory,
  call: CallExpression,
  api: LoweringApi,
): IrStatement {
  const name = getCalleeName(call) ?? "defineResource";
  const [idArg, defArg, optsArg] = call.arguments;
  if (idArg === undefined || !isExpressionArg(idArg)) {
    api.ctx.error(
      `${name}() first argument must be a resource id`,
      toIrLoc(call),
    );
    return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
  }
  const idInfo: ResourceIdInfo =
    idArg.type === "StringLiteral"
      ? { value: idArg.value }
      : { value: "", expr: api.lowerExpression(idArg) };
  if (defArg === undefined || !isExpressionArg(defArg)) {
    api.ctx.error(
      `${name}() requires a second argument as the resource definition`,
      toIrLoc(call),
    );
    return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
  }

  if (PURE_BINARY_RESOURCE_CATEGORIES.has(category)) {
    return lowerBinaryResource(category, name, idInfo, defArg, optsArg, call, api);
  }
  if (MIXED_RESOURCE_CATEGORIES.has(category)) {
    return lowerMixedResource(category, name, idInfo, defArg, call, api);
  }
  return lowerJsonResource(category, idInfo, defArg, call, api);
}

function idFields(idInfo: ResourceIdInfo): { id: string; idExpr?: IrExpression } {
  return idInfo.expr !== undefined
    ? { id: idInfo.value, idExpr: idInfo.expr }
    : { id: idInfo.value };
}

function lowerJsonResource(
  category: IrResourceCategory,
  idInfo: ResourceIdInfo,
  defArg: Expression,
  call: CallExpression,
  api: LoweringApi,
): IrStatement {
  return {
    kind: "ResourceDecl",
    category,
    ...idFields(idInfo),
    json: api.lowerExpression(defArg),
    ...locOf(call),
  };
}

function lowerBinaryResource(
  category: IrResourceCategory,
  name: string,
  idInfo: ResourceIdInfo,
  defArg: Expression,
  optsArg: CallExpression["arguments"][number] | undefined,
  call: CallExpression,
  api: LoweringApi,
): IrStatement {
  const asset =
    defArg.type === "Identifier" && api.ctx.isAssetRef(defArg.name)
      ? lowerAssetHandle(defArg, name, call, api)
      : undefined;
  const decl: IrStatement =
    asset !== undefined
      ? {
          kind: "ResourceDecl",
          category,
          ...idFields(idInfo),
          asset,
          ...locOf(call),
        }
      : {
          kind: "ResourceDecl",
          category,
          ...idFields(idInfo),
          assetExpr: api.lowerExpression(defArg),
          ...locOf(call),
        };
  if (category === "sound" && optsArg !== undefined && isExpressionArg(optsArg)) {
    (decl as { json?: IrExpression }).json = api.lowerExpression(optsArg);
  }
  return decl;
}

function lowerMixedResource(
  category: IrResourceCategory,
  name: string,
  idInfo: ResourceIdInfo,
  defArg: Expression,
  call: CallExpression,
  api: LoweringApi,
): IrStatement {
  if (defArg.type !== "ObjectExpression") {
    api.ctx.error(
      `${name}() definition must be an object literal for mixed resources`,
      toIrLoc(call),
    );
    return { kind: "Unknown", astType: "CallExpression", ...locOf(call) };
  }
  const assets: Record<string, IrAssetRef> = {};
  const jsonProperties: { key: string; value: IrExpression }[] = [];
  for (const prop of defArg.properties) {
    if (prop.type !== "ObjectProperty") {
      api.ctx.warn(
        `${name}() ignoring non-object property in definition`,
        toIrLoc(prop),
      );
      continue;
    }
    const key = prop.key.type === "Identifier" ? prop.key.name : prop.key.type === "StringLiteral" ? prop.key.value : undefined;
    if (key === undefined) {
      api.ctx.warn(
        `${name}() ignoring property with unsupported key`,
        toIrLoc(prop),
      );
      continue;
    }
    if (key === "files" && prop.value.type === "ObjectExpression") {
      for (const fileProp of prop.value.properties) {
        if (fileProp.type !== "ObjectProperty") continue;
        const fileKey = fileProp.key.type === "Identifier" ? fileProp.key.name : fileProp.key.type === "StringLiteral" ? fileProp.key.value : undefined;
        if (fileKey === undefined) continue;        if (!t.isExpression(fileProp.value)) continue;        const fileAsset = lowerAssetHandle(fileProp.value, name, call, api);
        if (fileAsset !== undefined) {
          assets[fileKey] = fileAsset;
        }
      }
      continue;
    }
    if (!t.isExpression(prop.value)) {
      api.ctx.warn(
        `${name}() ignoring non-expression property value`,
        toIrLoc(prop),
      );
      continue;
    }
    jsonProperties.push({ key, value: api.lowerExpression(prop.value) });
  }
  return {
    kind: "ResourceDecl",
    category,
    ...idFields(idInfo),
    json: {
      kind: "Object",
      properties: jsonProperties,
      ...locOf(defArg),
    },
    assets,
    ...locOf(call),
  };
}

function lowerAssetHandle(
  arg: Expression,
  name: string,
  call: CallExpression,
  api: LoweringApi,
): IrAssetRef | undefined {
  if (arg.type !== "Identifier" || !api.ctx.isAssetRef(arg.name)) {
    api.ctx.error(
      `${name}() requires an imported binary asset handle as argument`,
      toIrLoc(call),
    );
    return undefined;
  }
  const meta = api.ctx.getAssetRef(arg.name)!;
  return {
    kind: "AssetRef",
    assetId: arg.name,
    assetKind: meta.assetKind,
    ext: meta.ext,
  };
}

function isExpressionArg(
  arg: CallExpression["arguments"][number],
): arg is Expression {
  return arg.type !== "SpreadElement" && arg.type !== "ArgumentPlaceholder";
}

function tryLowerUserFunctionCall(
  call: CallExpression,
  api: LoweringApi,
  loc: { loc?: IrSourceLocation },
): IrStatement | undefined {
  const calleeName = getCalleeName(call);
  if (calleeName === undefined || !api.ctx.isFunctionName(calleeName)) {
    return undefined;
  }
  const args = lowerArguments(call.arguments, api);
  return { kind: "FunctionCall", callee: calleeName, args, ...loc };
}

export const statementVisitors: LoweringVisitors = {
  ExpressionStatement(
    node: ExpressionStatement,
    api: LoweringApi,
  ): IrStatement {
    const expr = node.expression;
    if (expr.type === "CallExpression") {
      if (isTickCall(expr)) {
        return lowerTick(expr, api);
      }
      const command = getCommandBuiltin(expr);
      if (command !== undefined) {
        return lowerCommand(command, expr, api);
      }
      if (isExecuteRunCall(expr)) {
        return lowerExecute(expr, api);
      }
      const scoreboardAction = getScoreboardAction(expr);
      if (scoreboardAction !== undefined) {
        return lowerScoreboard(scoreboardAction, expr, api);
      }
      const dataAction = getDataAction(expr);
      if (dataAction !== undefined) {
        return lowerData(dataAction, expr, api);
      }
      const simpleCommand = getSimpleCommandBuiltin(expr);
      if (simpleCommand !== undefined) {
        return lowerSimpleCommand(simpleCommand, expr, api);
      }
      const resource = getResourceBuiltin(expr);
      if (resource !== undefined) {
        return lowerResource(resource, expr, api);
      }
      const userCall = tryLowerUserFunctionCall(expr, api, locOf(node));
      if (userCall !== undefined) {
        return userCall;
      }
    }
    return {
      kind: "ExpressionStatement",
      expression: api.lowerExpression(expr as Expression),
      ...locOf(node),
    };
  },

  ReturnStatement(node: ReturnStatement, api: LoweringApi): IrStatement {
    const arg = node.argument;
    if (arg != null && arg.type === "CallExpression") {
      const userCall = tryLowerUserFunctionCall(arg, api, locOf(node));
      if (userCall !== undefined) {
        return userCall;
      }
    }
    if (arg == null) {
      return { kind: "Return", ...locOf(node) };
    }
    return {
      kind: "Return",
      argument: api.lowerExpression(arg),
      ...locOf(node),
    };
  },

  BlockStatement(node: BlockStatement, api: LoweringApi): IrStatement {
    return {
      kind: "Block",
      body: api.lowerStatements(node.body),
      ...locOf(node),
    };
  },

  VariableDeclaration(
    node: VariableDeclaration,
    api: LoweringApi,
  ): IrStatement | null {
    const declarators = node.declarations;
    if (declarators.length !== 1) {
      api.ctx.warn("Declaring multiple variables in one statement is not supported yet", toIrLoc(node));
      return {
        kind: "Unknown",
        astType: "VariableDeclaration",
        ...locOf(node),
      };
    }
    const decl = declarators[0]!;
    if (decl.id.type !== "Identifier") {
      api.ctx.warn("Destructuring declarations are not supported yet", toIrLoc(node));
      return {
        kind: "Unknown",
        astType: "VariableDeclaration",
        ...locOf(node),
      };
    }
    const init = decl.init;
    if (
      init != null &&
      (init.type === "ArrowFunctionExpression" ||
        init.type === "FunctionExpression")
    ) {
      api.ctx.registerFunctionName(decl.id.name);
      const params = lowerParams(init, api);
      const body = functionBodyStatements(init, api);
      return defineFunction(decl.id.name, params, body, locOf(node), api);
    }
    if (
      init != null &&
      init.type === "NewExpression" &&
      init.callee.type === "Identifier" &&
      api.ctx.isClassName(init.callee.name)
    ) {
      api.ctx.registerInstance(decl.id.name, init.callee.name);
    }
    const initExpr: IrExpression | undefined =
      init != null ? api.lowerExpression(init) : undefined;
    return {
      kind: "VariableDeclaration",
      declKind:
        node.kind === "const" ? "const" : node.kind === "let" ? "let" : "var",
      name: decl.id.name,
      ...(initExpr !== undefined ? { init: initExpr } : {}),
      ...locOf(node),
    };
  },

  ClassDeclaration(
    node: ClassDeclaration,
    api: LoweringApi,
  ): IrStatement | null {
    if (node.id == null) {
      api.ctx.warn("Anonymous class declarations are not supported yet", toIrLoc(node));
      return { kind: "Unknown", astType: "ClassDeclaration", ...locOf(node) };
    }
    if (node.superClass != null) {
      api.ctx.warn("Class inheritance (extends) is not supported yet", toIrLoc(node));
    }
    const className = node.id.name;
    api.ctx.registerClassName(className);
    const fields: IrClassField[] = [];
    const methods: IrClassMethod[] = [];
    let ctor: IrClassMethod | undefined;

    for (const member of node.body.body) {
      if (member.type === "ClassProperty") {
        if (member.static) {
          api.ctx.warn("Static fields (static) are not supported yet", toIrLoc(member));
          continue;
        }
        if (member.key.type !== "Identifier") {
          api.ctx.warn("Non-identifier field names are not supported yet", toIrLoc(member));
          continue;
        }
        const fieldName = member.key.name;
        const defaultExpr =
          member.value != null
            ? api.lowerExpression(member.value as Expression)
            : undefined;
        const fieldKind = inferFieldKind(member, defaultExpr, api);
        fields.push({
          name: fieldName,
          fieldKind,
          ...(defaultExpr !== undefined ? { default: defaultExpr } : {}),
        });
      } else if (member.type === "ClassMethod") {
        if (member.static) {
          api.ctx.warn("Static methods (static) are not supported yet", toIrLoc(member));
          continue;
        }
        if (member.kind === "get" || member.kind === "set") {
          api.ctx.warn("getter/setter are not supported yet", toIrLoc(member));
          continue;
        }
        if (member.key.type !== "Identifier") {
          api.ctx.warn("Non-identifier method names are not supported yet", toIrLoc(member));
          continue;
        }
        const params = lowerParams(member, api);
        const body = api.lowerStatements(member.body.body);
        const isConstructor = member.kind === "constructor";
        const method: IrClassMethod = {
          name: isConstructor ? "constructor" : member.key.name,
          params,
          body,
          isConstructor,
        };
        if (isConstructor) {
          ctor = method;
        } else {
          methods.push(method);
        }
      } else {
        api.ctx.warn(`Unsupported class member: ${member.type}`, toIrLoc(member));
      }
    }

    const cls: IrClassDecl = {
      kind: "ClassDecl",
      name: className,
      fields,
      methods,
      ...(ctor !== undefined ? { ctor } : {}),
      ...locOf(node),
    };
    api.ctx.defineClass(cls);
    return null;
  },

  FunctionDeclaration(
    node: FunctionDeclaration,
    api: LoweringApi,
  ): IrStatement | null {
    if (node.id == null) {
      api.ctx.warn("Anonymous function declarations are not supported yet", toIrLoc(node));
      return {
        kind: "Unknown",
        astType: "FunctionDeclaration",
        ...locOf(node),
      };
    }
    const id = node.id;
    api.ctx.registerFunctionName(id.name);
    const params = lowerParams(node, api);
    const body = api.lowerStatements(node.body.body);
    return defineFunction(id.name, params, body, locOf(node), api);
  },

  IfStatement(node: IfStatement, api: LoweringApi): IrStatement {
    const consequent = branchStatements(node.consequent, api);
    const alternate =
      node.alternate != null
        ? branchStatements(node.alternate, api)
        : undefined;
    return {
      kind: "If",
      test: api.lowerExpression(node.test),
      consequent,
      ...(alternate !== undefined ? { alternate } : {}),
      ...locOf(node),
    };
  },

  WhileStatement(node: WhileStatement, api: LoweringApi): IrStatement {
    return {
      kind: "While",
      test: api.lowerExpression(node.test),
      body: branchStatements(node.body, api),
      ...locOf(node),
    };
  },

  ForStatement(node: ForStatement, api: LoweringApi): IrStatement {
    let init: IrStatement | undefined;
    if (node.init != null) {
      if (node.init.type === "VariableDeclaration") {
        const ir = api.lowerStatement(node.init);
        if (ir !== null) init = ir;
      } else {
        init = {
          kind: "ExpressionStatement",
          expression: api.lowerExpression(node.init as Expression),
        };
      }
    }
    const test = node.test != null ? api.lowerExpression(node.test) : undefined;
    const update =
      node.update != null ? api.lowerExpression(node.update) : undefined;
    return {
      kind: "For",
      ...(init !== undefined ? { init } : {}),
      ...(test !== undefined ? { test } : {}),
      ...(update !== undefined ? { update } : {}),
      body: branchStatements(node.body, api),
      ...locOf(node),
    };
  },

  BreakStatement(node: BreakStatement, api: LoweringApi): IrStatement {
    if (node.label != null) {
      api.ctx.warn("Labeled break is not supported yet", toIrLoc(node));
    }
    return { kind: "Break", ...locOf(node) };
  },

  ContinueStatement(node: ContinueStatement, api: LoweringApi): IrStatement {
    if (node.label != null) {
      api.ctx.warn("Labeled continue is not supported yet", toIrLoc(node));
    }
    return { kind: "Continue", ...locOf(node) };
  },
};

function branchStatements(node: Statement, api: LoweringApi): IrStatement[] {
  if (node.type === "BlockStatement") {
    return api.lowerStatements(node.body);
  }
  const ir = api.lowerStatement(node);
  return ir !== null ? [ir] : [];
}
