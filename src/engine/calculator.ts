import type {
  EstimatorConfig,
  EstimatorState,
  EstimateResult,
  ServiceResult,
  RuleResult,
  ServiceDef,
  FieldValue,
} from "../types";
import { evaluateNumeric, evaluateExpr, extractServiceRefs, type Scope, type FnTable } from "./expr";
import { topSort, CycleError } from "../utils/topsort";
import { isInformationalFieldType } from "../utils/fieldTypes";

/** Merge a service's explicit dependsOn with anything referenced via svc("id") inside its formula. */
function resolveDeps(service: ServiceDef): string[] {
  const explicit = service.dependsOn ?? [];
  const inferred = extractServiceRefs(service.formula);
  return Array.from(new Set([...explicit, ...inferred]));
}

/** Build the variable scope for a single service's formula. */
function buildServiceScope(
  service: ServiceDef,
  state: EstimatorState,
  globals: Record<string, number>
): Scope {
  const values = state.fieldValues[service.id] ?? {};
  const scope: Scope = { ...globals };

  for (const field of service.fields) {
    if (isInformationalFieldType(field.type)) continue; // informational only — never in formula scope
    const raw = values[field.id] ?? field.default;
    if (field.type === "number") {
      scope[field.id] = typeof raw === "number" ? raw : Number(raw ?? 0) || 0;
    } else if (field.type === "boolean") {
      scope[field.id] = Boolean(raw);
    } else if (field.type === "select") {
      const option = field.options?.find((o) => o.value === raw);
      // expose both the raw string value and a numeric weight, e.g. `tier` and `tier_weight`
      scope[field.id] = (raw as string) ?? "";
      scope[`${field.id}_weight`] = option?.weight ?? 0;
    } else if (field.type === "multiselect") {
      const selected = Array.isArray(raw) ? raw : [];
      const weight = selected.reduce((sum, v) => {
        const opt = field.options?.find((o) => o.value === v);
        return sum + (opt?.weight ?? 0);
      }, 0);
      scope[`${field.id}_count`] = selected.length;
      scope[`${field.id}_weight`] = weight;
    }
  }
  return scope;
}

/**
 * Computes the full estimate for a config + current user input state.
 * Never throws for bad formulas — individual errors are collected per
 * service/rule in the result so the UI can show a precise, localized error
 * instead of the whole widget breaking.
 */
export function calculateEstimate(config: EstimatorConfig, state: EstimatorState): EstimateResult {
  const errors: string[] = [];
  const globals = config.globalVariables ?? {};
  const serviceIds = config.services.map((s) => s.id);
  const depsMap: Record<string, string[]> = {};
  for (const s of config.services) depsMap[s.id] = resolveDeps(s);

  let order: string[];
  try {
    order = topSort(serviceIds, depsMap);
  } catch (e) {
    if (e instanceof CycleError) {
      errors.push(e.message);
    } else {
      errors.push(String(e));
    }
    order = serviceIds; // fall back to declared order so we still produce *something*
  }

  const byId = new Map(config.services.map((s) => [s.id, s]));
  const computed: Record<string, number> = {};
  const serviceResults: ServiceResult[] = [];

  const svcFn: FnTable = {
    svc: (id) => computed[String(id)] ?? 0,
  };

  for (const id of order) {
    const service = byId.get(id);
    if (!service) continue;
    const enabled = service.optional
      ? state.enabledServices[id] ?? service.enabledByDefault ?? false
      : true;

    if (!enabled) {
      computed[id] = 0;
      serviceResults.push({ id, name: service.name, enabled: false, amount: 0 });
      continue;
    }

    const scope = buildServiceScope(service, state, globals);
    try {
      const amount = evaluateNumeric(service.formula, scope, svcFn);
      computed[id] = amount;
      serviceResults.push({ id, name: service.name, enabled: true, amount });
    } catch (e) {
      computed[id] = 0;
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(`Service "${service.name}": ${msg}`);
      serviceResults.push({ id, name: service.name, enabled: true, amount: 0, error: msg });
    }
  }

  // preserve declaration order for display, regardless of computation order
  serviceResults.sort((a, b) => serviceIds.indexOf(a.id) - serviceIds.indexOf(b.id));

  const subtotal = serviceResults.reduce((sum, r) => sum + r.amount, 0);

  let total = subtotal;
  const ruleResults: RuleResult[] = [];
  for (const rule of config.rules ?? []) {
    const scope: Scope = { ...globals, total, services: 0 as any }; // `services` placeholder kept simple; use svc() for per-service access
    try {
      const conditionMet = Boolean(evaluateExpr(rule.condition, scope, svcFn));
      if (!conditionMet) {
        ruleResults.push({ id: rule.id, label: rule.label, applied: false, totalBefore: total, totalAfter: total });
        continue;
      }
      const before = total;
      const after = evaluateNumeric(rule.effect, { ...scope, total }, svcFn);
      total = after;
      ruleResults.push({ id: rule.id, label: rule.label, applied: true, totalBefore: before, totalAfter: after });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(`Rule "${rule.label}": ${msg}`);
      ruleResults.push({ id: rule.id, label: rule.label, applied: false, totalBefore: total, totalAfter: total, error: msg });
    }
  }

  return {
    currency: config.currency,
    subtotal,
    total,
    services: serviceResults,
    rules: ruleResults,
    errors,
  };
}

/** Builds a default EstimatorState from a config (default field values, default-enabled services). */
export function createDefaultState(config: EstimatorConfig): EstimatorState {
  const fieldValues: EstimatorState["fieldValues"] = {};
  const enabledServices: EstimatorState["enabledServices"] = {};
  for (const service of config.services) {
    fieldValues[service.id] = {};
    for (const field of service.fields) {
      if (field.default !== undefined) fieldValues[service.id][field.id] = field.default;
    }
    enabledServices[service.id] = service.enabledByDefault ?? !service.optional;
  }
  const intakeValues: Record<string, FieldValue> = {};
  for (const field of config.intake?.fields ?? []) {
    if (field.default !== undefined) intakeValues[field.id] = field.default;
  }
  return { fieldValues, enabledServices, intakeValues };
}
