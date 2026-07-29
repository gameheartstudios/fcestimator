// Types
export type {
  FieldType,
  SelectOption,
  FieldDef,
  ServiceDef,
  RuleDef,
  EstimatorConfig,
  EstimatorState,
  ServiceResult,
  RuleResult,
  EstimateResult,
} from "./types";

// Engine
export { evaluateExpr, evaluateNumeric, parseExpr, extractIdentifiers, extractServiceRefs, ExprError } from "./engine/expr";
export { calculateEstimate, createDefaultState } from "./engine/calculator";
export { validateConfig, isConfigValid } from "./engine/validate";
export type { ValidationIssue } from "./engine/validate";
export { CycleError } from "./utils/topsort";

// Consumer widget
export { EstimatorWidget } from "./components/EstimatorWidget";
export type { EstimatorWidgetProps, EstimatorTheme } from "./components/EstimatorWidget";
export { FieldInput } from "./components/FieldInput";
export { useEstimator } from "./hooks/useEstimator";
export type { UseEstimatorResult } from "./hooks/useEstimator";

// Admin / visual builder
export { Builder } from "./components/admin/Builder";
export type { BuilderProps } from "./components/admin/Builder";
export { ServiceEditor } from "./components/admin/ServiceEditor";
export { FieldEditor } from "./components/admin/FieldEditor";
export { RuleEditor } from "./components/admin/RuleEditor";
export { FormulaEditor } from "./components/admin/FormulaEditor";

// Import "fcestimator/styles.css" in your app for default styling.
