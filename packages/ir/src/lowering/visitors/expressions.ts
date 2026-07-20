import type {
  ArrayExpression,
  ArrowFunctionExpression,
  AssignmentExpression,
  BinaryExpression,
  BooleanLiteral,
  CallExpression,
  ConditionalExpression,
  Expression,
  FunctionExpression,
  Identifier,
  LogicalExpression,
  MemberExpression,
  NewExpression,
  NullLiteral,
  Node,
  NumericLiteral,
  ObjectExpression,
  StringLiteral,
  TemplateLiteral,
  ThisExpression,
  UnaryExpression,
  UpdateExpression,
} from "@babel/types";
import type {
  IrExpression,
  IrObjectProperty,
  IrParam,
  IrSourceLocation,
  IrStatement,
} from "../../ir/index.js";
import { toIrLoc, type LoweringApi, type LoweringVisitors } from "../lower.js";

function lowerClosureParams(
  fn: ArrowFunctionExpression | FunctionExpression,
  api: LoweringApi,
): IrParam[] {
  const params: IrParam[] = [];
  for (const param of fn.params) {
    if (param.type === "Identifier") {
      params.push({ kind: "Param", name: param.name, ...locOf(param) });
    } else {
      api.ctx.warn(
        "Closure destructuring / rest parameters are not supported yet",
        toIrLoc(param),
      );
    }
  }
  return params;
}

function lowerClosureBody(
  fn: ArrowFunctionExpression | FunctionExpression,
  api: LoweringApi,
): IrStatement[] {
  if (fn.body.type === "BlockStatement") {
    return api.lowerStatements(fn.body.body);
  }
  const expression = api.lowerExpression(fn.body);
  return [{ kind: "ExpressionStatement", expression }];
}

function locOf(node: Node): { loc?: IrSourceLocation } {
  const loc = toIrLoc(node);
  return loc !== undefined ? { loc } : {};
}

function keyToString(node: Expression, api: LoweringApi): string | undefined {
  switch (node.type) {
    case "Identifier":
      return node.name;
    case "StringLiteral":
      return node.value;
    case "NumericLiteral":
      return String(node.value);
    default:
      api.ctx.warn(`Unsupported object property key: ${node.type}`, toIrLoc(node));
      return undefined;
  }
}

export const expressionVisitors: LoweringVisitors = {
  StringLiteral(node: StringLiteral): IrExpression {
    return { kind: "StringLiteral", value: node.value, ...locOf(node) };
  },

  NumericLiteral(node: NumericLiteral): IrExpression {
    return { kind: "NumericLiteral", value: node.value, ...locOf(node) };
  },

  BooleanLiteral(node: BooleanLiteral): IrExpression {
    return { kind: "BooleanLiteral", value: node.value, ...locOf(node) };
  },

  NullLiteral(node: NullLiteral): IrExpression {
    return { kind: "NullLiteral", ...locOf(node) };
  },

  Identifier(node: Identifier, api: LoweringApi): IrExpression {
    if (api.ctx.isAssetRef(node.name)) {
      const meta = api.ctx.getAssetRef(node.name)!;
      return {
        kind: "AssetRef",
        assetId: node.name,
        assetKind: meta.assetKind,
        ext: meta.ext,
        ...locOf(node),
      };
    }
    return { kind: "Identifier", name: node.name, ...locOf(node) };
  },

  ThisExpression(node: ThisExpression): IrExpression {
    return { kind: "This", ...locOf(node) };
  },

  ArrowFunctionExpression(
    node: ArrowFunctionExpression,
    api: LoweringApi,
  ): IrExpression {
    return {
      kind: "Closure",
      params: lowerClosureParams(node, api),
      body: lowerClosureBody(node, api),
      ...locOf(node),
    };
  },

  FunctionExpression(node: FunctionExpression, api: LoweringApi): IrExpression {
    return {
      kind: "Closure",
      params: lowerClosureParams(node, api),
      body: lowerClosureBody(node, api),
      ...locOf(node),
    };
  },

  NewExpression(node: NewExpression, api: LoweringApi): IrExpression {
    if (
      node.callee.type === "Identifier" &&
      api.ctx.isClassName(node.callee.name)
    ) {
      const args = lowerArguments(node.arguments, api);
      return {
        kind: "New",
        className: node.callee.name,
        args,
        ...locOf(node),
      };
    }
    const calleeName =
      node.callee.type === "Identifier" ? node.callee.name : node.callee.type;
    api.ctx.warn(`new ${calleeName} is not supported yet (unknown class)`, toIrLoc(node));
    return {
      kind: "UnknownExpression",
      astType: "NewExpression",
      ...locOf(node),
    };
  },

  MemberExpression(node: MemberExpression, api: LoweringApi): IrExpression {
    const object =
      node.object.type === "Super"
        ? ({ kind: "UnknownExpression", astType: "Super" } as IrExpression)
        : api.lowerExpression(node.object);

    if (!node.computed) {
      const name =
        node.property.type === "Identifier" ? node.property.name : undefined;
      const property: IrExpression =
        name !== undefined
          ? { kind: "StringLiteral", value: name }
          : { kind: "UnknownExpression", astType: node.property.type };
      return {
        kind: "Member",
        object,
        property,
        computed: false,
        ...locOf(node),
      };
    }

    const property = api.lowerExpression(node.property as Expression);
    return { kind: "Member", object, property, computed: true, ...locOf(node) };
  },

  CallExpression(node: CallExpression, api: LoweringApi): IrExpression {
    if (
      node.callee.type === "Identifier" &&
      api.ctx.isFunctionName(node.callee.name)
    ) {
      const args = lowerArguments(node.arguments, api);
      return {
        kind: "FunctionCallExpr",
        callee: node.callee.name,
        args,
        ...locOf(node),
      };
    }
    if (
      node.callee.type === "MemberExpression" &&
      !node.callee.computed &&
      node.callee.object.type === "Identifier" &&
      node.callee.property.type === "Identifier" &&
      api.ctx.instanceClass(node.callee.object.name) !== undefined
    ) {
      const args = lowerArguments(node.arguments, api);
      return {
        kind: "MethodCall",
        instance: node.callee.object.name,
        method: node.callee.property.name,
        args,
        ...locOf(node),
      };
    }
    if (
      node.callee.type === "MemberExpression" &&
      !node.callee.computed &&
      node.callee.object.type === "ThisExpression" &&
      node.callee.property.type === "Identifier"
    ) {
      const args = lowerArguments(node.arguments, api);
      return {
        kind: "MethodCall",
        instance: "this",
        method: node.callee.property.name,
        args,
        ...locOf(node),
      };
    }
    const callee =
      node.callee.type === "Super" ||
      node.callee.type === "V8IntrinsicIdentifier"
        ? ({
            kind: "UnknownExpression",
            astType: node.callee.type,
          } as IrExpression)
        : api.lowerExpression(node.callee as Expression);
    const args = lowerArguments(node.arguments, api);
    return { kind: "Call", callee, args, ...locOf(node) };
  },

  UnaryExpression(node: UnaryExpression, api: LoweringApi): IrExpression {
    return {
      kind: "Unary",
      operator: node.operator,
      argument: api.lowerExpression(node.argument),
      prefix: node.prefix,
      ...locOf(node),
    };
  },

  UpdateExpression(node: UpdateExpression, api: LoweringApi): IrExpression {
    return {
      kind: "Update",
      operator: node.operator,
      argument: api.lowerExpression(node.argument),
      prefix: node.prefix,
      ...locOf(node),
    };
  },

  AssignmentExpression(
    node: AssignmentExpression,
    api: LoweringApi,
  ): IrExpression {
    const target =
      node.left.type === "Identifier" || node.left.type === "MemberExpression"
        ? api.lowerExpression(node.left as Expression)
        : ({
            kind: "UnknownExpression",
            astType: node.left.type,
          } as IrExpression);
    const op = node.operator;
    if (
      op !== "=" &&
      op !== "+=" &&
      op !== "-=" &&
      op !== "*=" &&
      op !== "/=" &&
      op !== "%="
    ) {
      return {
        kind: "UnknownExpression",
        astType: `Assign(${op})`,
        ...locOf(node),
      };
    }
    return {
      kind: "Assign",
      operator: op,
      target,
      value: api.lowerExpression(node.right),
      ...locOf(node),
    };
  },

  BinaryExpression(node: BinaryExpression, api: LoweringApi): IrExpression {
    const left =
      node.left.type === "PrivateName"
        ? ({
            kind: "UnknownExpression",
            astType: "PrivateName",
          } as IrExpression)
        : api.lowerExpression(node.left);
    return {
      kind: "Binary",
      operator: node.operator,
      left,
      right: api.lowerExpression(node.right),
      ...locOf(node),
    };
  },

  LogicalExpression(node: LogicalExpression, api: LoweringApi): IrExpression {
    return {
      kind: "Logical",
      operator: node.operator,
      left: api.lowerExpression(node.left),
      right: api.lowerExpression(node.right),
      ...locOf(node),
    };
  },

  ConditionalExpression(
    node: ConditionalExpression,
    api: LoweringApi,
  ): IrExpression {
    return {
      kind: "Conditional",
      test: api.lowerExpression(node.test),
      consequent: api.lowerExpression(node.consequent),
      alternate: api.lowerExpression(node.alternate),
      ...locOf(node),
    };
  },

  TemplateLiteral(node: TemplateLiteral, api: LoweringApi): IrExpression {
    const quasis = node.quasis.map((q) => q.value.cooked ?? q.value.raw);
    const expressions: IrExpression[] = [];
    for (const expr of node.expressions) {
      if (expr.type.startsWith("TS")) {
        expressions.push({ kind: "UnknownExpression", astType: expr.type });
      } else {
        expressions.push(api.lowerExpression(expr as Expression));
      }
    }
    return { kind: "Template", quasis, expressions, ...locOf(node) };
  },

  ObjectExpression(node: ObjectExpression, api: LoweringApi): IrExpression {
    const properties: IrObjectProperty[] = [];
    for (const prop of node.properties) {
      if (prop.type !== "ObjectProperty") {
        api.ctx.warn(`Unsupported object member: ${prop.type}`, toIrLoc(prop));
        continue;
      }
      if (prop.computed) {
        api.ctx.warn("Computed property keys are not supported", toIrLoc(prop));
        continue;
      }
      const key = keyToString(prop.key as Expression, api);
      if (key === undefined) continue;
      if (prop.value.type === "Identifier" || isExpression(prop.value.type)) {
        properties.push({
          key,
          value: api.lowerExpression(prop.value as Expression),
        });
      } else {
        api.ctx.warn(`Unsupported property value: ${prop.value.type}`, toIrLoc(prop));
      }
    }
    return { kind: "Object", properties, ...locOf(node) };
  },

  ArrayExpression(node: ArrayExpression, api: LoweringApi): IrExpression {
    const elements: IrExpression[] = [];
    for (const el of node.elements) {
      if (el === null) {
        elements.push({ kind: "UnknownExpression", astType: "Hole" });
      } else if (el.type === "SpreadElement") {
        api.ctx.warn("Array spread elements are not supported", toIrLoc(el));
        elements.push({ kind: "UnknownExpression", astType: "SpreadElement" });
      } else {
        elements.push(api.lowerExpression(el));
      }
    }
    return { kind: "Array", elements, ...locOf(node) };
  },
};

function lowerArguments(
  args: CallExpression["arguments"],
  api: LoweringApi,
): IrExpression[] {
  const out: IrExpression[] = [];
  for (const arg of args) {
    if (arg.type === "SpreadElement") {
      api.ctx.warn("Spread arguments are not supported", toIrLoc(arg));
      out.push({ kind: "UnknownExpression", astType: "SpreadElement" });
    } else if (arg.type === "ArgumentPlaceholder") {
      api.ctx.warn("Argument placeholders are not supported", toIrLoc(arg));
      out.push({ kind: "UnknownExpression", astType: "ArgumentPlaceholder" });
    } else {
      out.push(api.lowerExpression(arg));
    }
  }
  return out;
}

function isExpression(type: string): boolean {
  return !type.startsWith("TS") && type !== "PrivateName";
}

export { lowerArguments };
