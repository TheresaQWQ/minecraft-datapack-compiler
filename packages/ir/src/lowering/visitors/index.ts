import type { LoweringVisitors } from "../lower.js";
import { expressionVisitors } from "./expressions.js";
import { statementVisitors } from "./statements.js";

export const defaultVisitors: LoweringVisitors = {
  ...expressionVisitors,
  ...statementVisitors,
};

export { expressionVisitors } from "./expressions.js";
export { statementVisitors } from "./statements.js";
