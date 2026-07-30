import type { EstimatorConfig, EstimatorState, EstimateResult, FieldDef, FieldValue } from "../types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // pragmatic client-side check, not full RFC 5322

function isEmptyValue(field: FieldDef, value: FieldValue | undefined): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  if (field.type === "boolean") return value === false;
  return false;
}

/** Validates a single intake field's value. Returns an error message, or undefined if valid. */
export function validateIntakeField(field: FieldDef, value: FieldValue | undefined): string | undefined {
  const empty = isEmptyValue(field, value);
  if (field.required && empty) return `${field.label} is required.`;
  if (field.type === "email" && typeof value === "string" && value.trim() !== "" && !EMAIL_PATTERN.test(value.trim())) {
    return `${field.label} must be a valid email address.`;
  }
  return undefined;
}

/** Validates every intake field, returning a map of fieldId -> error message for only the invalid ones. */
export function validateIntakeFields(
  fields: FieldDef[],
  values: Record<string, FieldValue>
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const msg = validateIntakeField(field, values[field.id]);
    if (msg) errors[field.id] = msg;
  }
  return errors;
}

export function isIntakeValid(fields: FieldDef[], values: Record<string, FieldValue>): boolean {
  return Object.keys(validateIntakeFields(fields, values)).length === 0;
}

export interface EstimateSubmissionPayload {
  configId: string;
  configName: string;
  submittedAt: string; // ISO 8601
  intake: Record<string, FieldValue>;
  services: Record<string, Record<string, FieldValue>>;
  estimate: EstimateResult;
}

/** Builds the JSON payload POSTed to config.submission.endpoint. */
export function buildSubmissionPayload(
  config: EstimatorConfig,
  state: EstimatorState,
  result: EstimateResult
): EstimateSubmissionPayload {
  return {
    configId: config.id,
    configName: config.name,
    submittedAt: new Date().toISOString(),
    intake: state.intakeValues ?? {},
    services: state.fieldValues,
    estimate: result,
  };
}

export interface SubmitEstimateOptions {
  headers?: Record<string, string>;
  /** Injectable for testing; defaults to the global fetch. */
  fetchImpl?: typeof fetch;
}

export interface SubmitEstimateResult {
  ok: boolean;
  status?: number;
  error?: string;
}

/** POSTs the payload to `endpoint` as JSON. Never throws — network/parse failures surface as { ok: false, error }. */
export async function submitEstimate(
  endpoint: string,
  payload: EstimateSubmissionPayload,
  options: SubmitEstimateOptions = {}
): Promise<SubmitEstimateResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...options.headers },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false, status: res.status, error: `Request failed with status ${res.status}` };
    return { ok: true, status: res.status };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
