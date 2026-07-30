/**
 * Core configuration schema for the estimator.
 * This is the shape produced by the visual builder and consumed by the widget.
 * It's plain JSON-serializable data, so configs can be saved/loaded/exported freely.
 */

export type FieldType = "number" | "boolean" | "select" | "multiselect" | "text" | "textarea" | "email" | "tel";

export type FieldValue = number | boolean | string | string[];

export interface SelectOption {
  value: string;
  label: string;
  /** Optional numeric weight usable inside formulas via value(fieldId) for selects that carry a price modifier */
  weight?: number;
}

export interface FieldDef {
  id: string; // must be a valid identifier: letters, numbers, underscore, starting with a letter
  label: string;
  type: FieldType;
  help?: string;
  default?: FieldValue;
  min?: number; // number fields
  max?: number; // number fields
  step?: number; // number fields
  options?: SelectOption[]; // select / multiselect fields
  required?: boolean;
  /** text / textarea / email / tel fields only */
  placeholder?: string;
}

export interface ServiceDef {
  id: string; // valid identifier, referenced by other services via svc("id")
  name: string;
  description?: string;
  /** Shown as an optional toggle the user can enable/disable. Defaults to true (always included) when omitted. */
  optional?: boolean;
  enabledByDefault?: boolean;
  /**
   * When true, this service is fully excluded from the customer-facing
   * EstimatorWidget — no section, no fields, no amount line — while still
   * contributing normally to the subtotal/total. Use this for costs the
   * business sets (e.g. materials, vendor fees) that customers shouldn't
   * see broken out. Visible as usual in the admin Builder.
   */
  hiddenFromCustomer?: boolean;
  fields: FieldDef[];
  /**
   * A formula expression evaluated with each field id in scope, plus global
   * variables, plus svc("otherId") to reference another service's computed amount.
   * Must evaluate to a number (the service's price contribution).
   */
  formula: string;
  /** Explicit list of service ids this formula depends on, for dependency ordering & cycle detection. */
  dependsOn?: string[];
}

export interface RuleDef {
  id: string;
  label: string;
  description?: string;
  /** Boolean expression. Has access to the same scope as service formulas, plus `total` (running subtotal) and `services`. */
  condition: string;
  /**
   * Expression that computes the *new* total given the current one.
   * `total` is in scope. E.g. "total * 0.9" for a 10% discount, or "total + 250" for a rush fee.
   */
  effect: string;
}

/**
 * A once-per-config section for information that isn't tied to any single
 * service (e.g. name, email, phone, notes). Rendered once, near the estimate
 * and submit button. Reuses FieldDef — fields placed here are automatically
 * excluded from formula scope the same way any field a formula doesn't
 * reference would be, since only ServiceDef.fields ever enter formula scope.
 */
export interface IntakeConfig {
  title?: string;
  description?: string;
  fields: FieldDef[];
}

/**
 * Configures the "Get Estimate" submission button. The widget POSTs a JSON
 * payload of the computed estimate to `endpoint` — the client's own backend
 * is responsible for actually sending an email/notification from there.
 */
export interface SubmissionConfig {
  endpoint: string;
  /** Defaults to "Get Estimate" in the UI. */
  buttonLabel?: string;
  headers?: Record<string, string>;
}

export interface EstimatorConfig {
  id: string;
  name: string;
  currency: string; // ISO code, e.g. "USD"
  description?: string;
  globalVariables?: Record<string, number>;
  services: ServiceDef[];
  rules?: RuleDef[];
  intake?: IntakeConfig;
  submission?: SubmissionConfig;
  version?: number;
}

export interface ServiceResult {
  id: string;
  name: string;
  enabled: boolean;
  amount: number;
  error?: string;
}

export interface RuleResult {
  id: string;
  label: string;
  applied: boolean;
  totalBefore: number;
  totalAfter: number;
  error?: string;
}

export interface EstimateResult {
  currency: string;
  subtotal: number;
  total: number;
  services: ServiceResult[];
  rules: RuleResult[];
  errors: string[];
}

/** Values the end user has entered/toggled, keyed by service id -> field id -> value, plus a service-enabled map. */
export interface EstimatorState {
  fieldValues: Record<string, Record<string, FieldValue>>;
  enabledServices: Record<string, boolean>;
  /** Values for config.intake?.fields, keyed by field id. Optional for backward compat with persisted state blobs predating the intake feature. */
  intakeValues?: Record<string, FieldValue>;
}
