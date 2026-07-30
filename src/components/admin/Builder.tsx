import React, { useMemo, useRef, useState } from "react";
import type { EstimatorConfig, ServiceDef, RuleDef } from "../../types";
import { ServiceEditor } from "./ServiceEditor";
import { RuleEditor } from "./RuleEditor";
import { IntakeEditor } from "./IntakeEditor";
import { SubmissionEditor } from "./SubmissionEditor";
import { EstimatorWidget } from "../EstimatorWidget";
import { validateConfig } from "../../engine/validate";
import type { EstimatorTheme } from "../EstimatorWidget";

export interface BuilderProps {
  config: EstimatorConfig;
  onChange: (config: EstimatorConfig) => void;
  /** Called when the user clicks "Save" — only fires when the config currently has no validation errors. */
  onSave?: (config: EstimatorConfig) => void;
  className?: string;
  /** Per-instance CSS variable overrides — same set as <EstimatorWidget theme={...} />. */
  theme?: EstimatorTheme;
  style?: React.CSSProperties;
  /** Render with no built-in appearance; see <EstimatorWidget unstyled />. */
  unstyled?: boolean;
}

function emptyService(index: number): ServiceDef {
  return {
    id: `service_${index}`,
    name: "New service",
    fields: [],
    formula: "0",
    optional: true,
    enabledByDefault: true,
  };
}

function emptyRule(index: number): RuleDef {
  return { id: `rule_${index}`, label: "New rule", condition: "true", effect: "total" };
}

type Tab = "build" | "preview" | "json";

export function Builder({ config, onChange, onSave, className, theme, style, unstyled }: BuilderProps) {
  const [tab, setTab] = useState<Tab>("build");
  const [jsonDraft, setJsonDraft] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const issues = useMemo(() => validateConfig(config), [config]);
  const globalVariableNames = Object.keys(config.globalVariables ?? {});
  const serviceIds = config.services.map((s) => s.id);

  const patch = (partial: Partial<EstimatorConfig>) => onChange({ ...config, ...partial });

  const updateService = (index: number, service: ServiceDef) => {
    const services = [...config.services];
    services[index] = service;
    patch({ services });
  };
  const removeService = (index: number) => patch({ services: config.services.filter((_, i) => i !== index) });
  const addService = () => patch({ services: [...config.services, emptyService(config.services.length + 1)] });

  const updateRule = (index: number, rule: RuleDef) => {
    const rules = [...(config.rules ?? [])];
    rules[index] = rule;
    patch({ rules });
  };
  const removeRule = (index: number) => patch({ rules: (config.rules ?? []).filter((_, i) => i !== index) });
  const addRule = () => patch({ rules: [...(config.rules ?? []), emptyRule((config.rules?.length ?? 0) + 1)] });

  const updateGlobalVar = (name: string, newName: string, value: number) => {
    const vars = { ...(config.globalVariables ?? {}) };
    if (name !== newName) delete vars[name];
    vars[newName || name] = value;
    patch({ globalVariables: vars });
  };
  const removeGlobalVar = (name: string) => {
    const vars = { ...(config.globalVariables ?? {}) };
    delete vars[name];
    patch({ globalVariables: vars });
  };
  const addGlobalVar = () => {
    const vars = { ...(config.globalVariables ?? {}) };
    let name = "rate";
    let n = 1;
    while (name in vars) name = `rate_${++n}`;
    vars[name] = 0;
    patch({ globalVariables: vars });
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${config.id || "estimator"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onChange(parsed);
        setJsonError(null);
      } catch (e) {
        setJsonError(e instanceof Error ? e.message : String(e));
      }
    };
    reader.readAsText(file);
  };

  const applyJsonDraft = () => {
    if (jsonDraft === null) return;
    try {
      const parsed = JSON.parse(jsonDraft);
      onChange(parsed);
      setJsonError(null);
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : String(e));
    }
  };

  const rootStyle: React.CSSProperties = { ...(theme as React.CSSProperties), ...style };

  return (
    <div className={`pe-builder ${unstyled ? "pe-unstyled" : ""} ${className ?? ""}`} style={rootStyle}>
      <div className="pe-builder__tabs">
        {(["build", "preview", "json"] as Tab[]).map((t) => (
          <button key={t} type="button" className={`pe-tab ${tab === t ? "pe-tab--active" : ""}`} onClick={() => setTab(t)}>
            {t === "build" ? "Build" : t === "preview" ? "Preview" : "JSON"}
          </button>
        ))}
        <div className="pe-builder__tabs-spacer" />
        <button type="button" className="pe-btn" onClick={exportJson}>
          Export JSON
        </button>
        <button type="button" className="pe-btn" onClick={() => fileInputRef.current?.click()}>
          Import JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
        />
        <button
          type="button"
          className="pe-btn pe-btn--primary"
          disabled={issues.length > 0}
          onClick={() => onSave?.(config)}
          title={issues.length > 0 ? "Fix validation errors before saving" : "Save"}
        >
          Save {issues.length > 0 ? `(${issues.length} issue${issues.length === 1 ? "" : "s"})` : ""}
        </button>
      </div>

      {issues.length > 0 && (
        <div className="pe-builder__issues">
          {issues.map((issue, i) => (
            <p key={i}>
              <code>{issue.path}</code>: {issue.message}
            </p>
          ))}
        </div>
      )}

      {tab === "build" && (
        <div className="pe-builder__body">
          <section className="pe-builder__section">
            <h3 className="pe-builder-heading">Estimator details</h3>
            <div className="pe-builder-field__row">
              <input className="pe-input" value={config.name} placeholder="Estimator name" onChange={(e) => patch({ name: e.target.value })} />
              <input className="pe-input pe-input--small" value={config.currency} placeholder="USD" onChange={(e) => patch({ currency: e.target.value.toUpperCase() })} />
            </div>
            <input
              className="pe-input"
              value={config.description ?? ""}
              placeholder="Description (optional)"
              onChange={(e) => patch({ description: e.target.value })}
            />
          </section>

          <section className="pe-builder__section">
            <h3 className="pe-builder-heading">Global variables</h3>
            <p className="pe-hint">Shared numbers any formula can reference, e.g. an hourly rate.</p>
            {Object.entries(config.globalVariables ?? {}).map(([name, value]) => (
              <div key={name} className="pe-builder-field__row">
                <input className="pe-input pe-input--mono" defaultValue={name} onBlur={(e) => updateGlobalVar(name, e.target.value, value)} />
                <input
                  className="pe-input pe-input--small"
                  type="number"
                  value={value}
                  onChange={(e) => updateGlobalVar(name, name, Number(e.target.value))}
                />
                <button type="button" className="pe-btn pe-btn--danger" onClick={() => removeGlobalVar(name)}>
                  Remove
                </button>
              </div>
            ))}
            <button type="button" className="pe-btn" onClick={addGlobalVar}>
              + Add variable
            </button>
          </section>

          <section className="pe-builder__section">
            <h3 className="pe-builder-heading">Services</h3>
            {config.services.map((service, i) => (
              <ServiceEditor
                key={i}
                service={service}
                allServiceIds={serviceIds}
                globalVariableNames={globalVariableNames}
                onChange={(s) => updateService(i, s)}
                onRemove={() => removeService(i)}
              />
            ))}
            <button type="button" className="pe-btn" onClick={addService}>
              + Add service
            </button>
          </section>

          <section className="pe-builder__section">
            <h3 className="pe-builder-heading">Rules (discounts, surcharges, conditional adjustments)</h3>
            {(config.rules ?? []).map((rule, i) => (
              <RuleEditor
                key={i}
                rule={rule}
                serviceIds={serviceIds}
                globalVariableNames={globalVariableNames}
                onChange={(r) => updateRule(i, r)}
                onRemove={() => removeRule(i)}
              />
            ))}
            <button type="button" className="pe-btn" onClick={addRule}>
              + Add rule
            </button>
          </section>

          <section className="pe-builder__section">
            <h3 className="pe-builder-heading">Intake / contact section</h3>
            <p className="pe-hint">Shown once, near the estimate — not tied to any single service (e.g. name, email, phone, notes).</p>
            <IntakeEditor intake={config.intake} onChange={(intake) => patch({ intake })} />
          </section>

          <section className="pe-builder__section">
            <h3 className="pe-builder-heading">Estimate submission</h3>
            <SubmissionEditor submission={config.submission} onChange={(submission) => patch({ submission })} />
          </section>
        </div>
      )}

      {tab === "preview" && (
        <div className="pe-builder__preview">
          <EstimatorWidget config={config} />
        </div>
      )}

      {tab === "json" && (
        <div className="pe-builder__json">
          <textarea
            className="pe-json-editor"
            value={jsonDraft ?? JSON.stringify(config, null, 2)}
            onChange={(e) => setJsonDraft(e.target.value)}
            spellCheck={false}
          />
          {jsonError && <p className="pe-formula-editor__error">{jsonError}</p>}
          <button type="button" className="pe-btn pe-btn--primary" onClick={applyJsonDraft}>
            Apply JSON
          </button>
        </div>
      )}
    </div>
  );
}
