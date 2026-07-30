// Types
export type {
  FieldType,
  FieldValue,
  SelectOption,
  FieldDef,
  ServiceDef,
  RuleDef,
  IntakeConfig,
  SubmissionConfig,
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
export {
  validateIntakeField,
  validateIntakeFields,
  isIntakeValid,
  buildSubmissionPayload,
  submitEstimate,
} from "./engine/submit";
export type { EstimateSubmissionPayload, SubmitEstimateOptions, SubmitEstimateResult } from "./engine/submit";
export { CycleError } from "./utils/topsort";
export { INFORMATIONAL_FIELD_TYPES, isInformationalFieldType } from "./utils/fieldTypes";

// Consumer widget
export { EstimatorWidget } from "./components/EstimatorWidget";
export type { EstimatorWidgetProps, EstimatorTheme } from "./components/EstimatorWidget";
export { FieldInput } from "./components/FieldInput";
export type { FieldInputProps } from "./components/FieldInput";
export { useEstimator } from "./hooks/useEstimator";
export type { UseEstimatorResult } from "./hooks/useEstimator";
export { useEstimatorSubmission } from "./hooks/useEstimatorSubmission";
export type { UseEstimatorSubmissionResult, UseEstimatorSubmissionOptions, SubmitStatus } from "./hooks/useEstimatorSubmission";

// Admin / visual builder
export { Builder } from "./components/admin/Builder";
export type { BuilderProps } from "./components/admin/Builder";
export { ServiceEditor } from "./components/admin/ServiceEditor";
export { FieldEditor } from "./components/admin/FieldEditor";
export { RuleEditor } from "./components/admin/RuleEditor";
export { FormulaEditor } from "./components/admin/FormulaEditor";
export { IntakeEditor } from "./components/admin/IntakeEditor";
export { SubmissionEditor } from "./components/admin/SubmissionEditor";

// Import "fcestimator/styles.css" in your app for default styling.
