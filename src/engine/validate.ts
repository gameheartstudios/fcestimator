import type { EstimatorConfig, FieldDef, ServiceDef, RuleDef, IntakeConfig, SubmissionConfig } from "../types";
import { parseExpr, ExprError } from "./expr";

const VALID_ID = /^[A-Za-z_][A-Za-z0-9_]*$/;

export interface ValidationIssue {
  path: string; // e.g. "services[1].fields[0].id"
  message: string;
}

function checkId(id: string, path: string, issues: ValidationIssue[]) {
  if (!id) {
    issues.push({ path, message: "Id is required." });
  } else if (!VALID_ID.test(id)) {
    issues.push({
      path,
      message: `"${id}" is not a valid id — use letters, numbers, and underscores, starting with a letter.`,
    });
  }
}

function checkFormula(expr: string, path: string, issues: ValidationIssue[]) {
  if (!expr || !expr.trim()) {
    issues.push({ path, message: "Formula is required." });
    return;
  }
  try {
    parseExpr(expr);
  } catch (e) {
    const msg = e instanceof ExprError ? e.message : String(e);
    issues.push({ path, message: `Formula error: ${msg}` });
  }
}

function checkField(field: FieldDef, path: string, issues: ValidationIssue[]) {
  checkId(field.id, `${path}.id`, issues);
  if (!field.label?.trim()) issues.push({ path: `${path}.label`, message: "Label is required." });
  if ((field.type === "select" || field.type === "multiselect") && (!field.options || field.options.length === 0)) {
    issues.push({ path: `${path}.options`, message: "At least one option is required." });
  }
  if (field.type === "number" && field.min !== undefined && field.max !== undefined && field.min > field.max) {
    issues.push({ path: `${path}.min`, message: "Min cannot be greater than max." });
  }
}

function checkService(service: ServiceDef, path: string, issues: ValidationIssue[]) {
  checkId(service.id, `${path}.id`, issues);
  if (!service.name?.trim()) issues.push({ path: `${path}.name`, message: "Name is required." });
  service.fields.forEach((f, i) => checkField(f, `${path}.fields[${i}]`, issues));
  checkFormula(service.formula, `${path}.formula`, issues);

  const fieldIds = new Set(service.fields.map((f) => f.id));
  const dupes = service.fields.map((f) => f.id).filter((id, i, arr) => arr.indexOf(id) !== i);
  if (dupes.length) issues.push({ path: `${path}.fields`, message: `Duplicate field ids: ${dupes.join(", ")}` });
  if (fieldIds.size !== service.fields.length && !dupes.length) {
    // covered above; kept for clarity
  }
}

function checkIntake(intake: IntakeConfig, issues: ValidationIssue[]) {
  intake.fields.forEach((f, i) => checkField(f, `intake.fields[${i}]`, issues));
  const ids = intake.fields.map((f) => f.id);
  const dupes = ids.filter((id, i, arr) => arr.indexOf(id) !== i);
  if (dupes.length) issues.push({ path: "intake.fields", message: `Duplicate field ids: ${dupes.join(", ")}` });
}

function checkSubmission(submission: SubmissionConfig, issues: ValidationIssue[]) {
  if (!submission.endpoint?.trim()) {
    issues.push({ path: "submission.endpoint", message: "Submission endpoint URL is required." });
    return;
  }
  try {
    new URL(submission.endpoint);
  } catch {
    issues.push({ path: "submission.endpoint", message: `"${submission.endpoint}" is not a valid URL.` });
  }
}

function checkRule(rule: RuleDef, path: string, issues: ValidationIssue[]) {
  checkId(rule.id, `${path}.id`, issues);
  if (!rule.label?.trim()) issues.push({ path: `${path}.label`, message: "Label is required." });
  checkFormula(rule.condition, `${path}.condition`, issues);
  checkFormula(rule.effect, `${path}.effect`, issues);
}

/** Validates an entire config: structural issues, duplicate ids, and formula syntax errors. */
export function validateConfig(config: EstimatorConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!config.name?.trim()) issues.push({ path: "name", message: "Estimator name is required." });
  if (!config.currency?.trim()) issues.push({ path: "currency", message: "Currency is required." });
  if (!config.services.length) issues.push({ path: "services", message: "Add at least one service." });

  config.services.forEach((s, i) => checkService(s, `services[${i}]`, issues));

  const serviceIds = config.services.map((s) => s.id);
  const dupeServices = serviceIds.filter((id, i, arr) => arr.indexOf(id) !== i);
  if (dupeServices.length) issues.push({ path: "services", message: `Duplicate service ids: ${dupeServices.join(", ")}` });

  (config.rules ?? []).forEach((r, i) => checkRule(r, `rules[${i}]`, issues));

  if (config.intake) checkIntake(config.intake, issues);
  if (config.submission) checkSubmission(config.submission, issues);

  return issues;
}

export function isConfigValid(config: EstimatorConfig): boolean {
  return validateConfig(config).length === 0;
}
