import React from "react";
import type { RuleDef } from "../../types";
import { FormulaEditor } from "./FormulaEditor";

export interface RuleEditorProps {
  rule: RuleDef;
  serviceIds: string[];
  globalVariableNames: string[];
  onChange: (rule: RuleDef) => void;
  onRemove: () => void;
}

function slugify(s: string) {
  return s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function RuleEditor({ rule, serviceIds, globalVariableNames, onChange, onRemove }: RuleEditorProps) {
  const patch = (partial: Partial<RuleDef>) => onChange({ ...rule, ...partial });
  const vars = ["total", ...globalVariableNames, ...serviceIds.map((id) => `svc("${id}")`)];

  return (
    <div className="pe-builder-rule">
      <div className="pe-builder-field__row">
        <input className="pe-input" value={rule.label} placeholder="Rule label, e.g. Rush discount" onChange={(e) => patch({ label: e.target.value, id: rule.id || slugify(e.target.value) })} />
        <input className="pe-input pe-input--mono" value={rule.id} placeholder="rule_id" onChange={(e) => patch({ id: slugify(e.target.value) })} />
        <button type="button" className="pe-btn pe-btn--danger" onClick={onRemove}>
          Remove
        </button>
      </div>
      <FormulaEditor label="Applies when" value={rule.condition} onChange={(condition) => patch({ condition })} availableVars={vars} placeholder="e.g. total > 5000" />
      <FormulaEditor label="New total" value={rule.effect} onChange={(effect) => patch({ effect })} availableVars={vars} placeholder="e.g. total * 0.9" />
    </div>
  );
}
