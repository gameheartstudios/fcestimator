import React from "react";
import type { FieldDef, FieldType, SelectOption } from "../../types";
import { isInformationalFieldType } from "../../utils/fieldTypes";

export interface FieldEditorProps {
  field: FieldDef;
  onChange: (field: FieldDef) => void;
  onRemove: () => void;
}

const FIELD_TYPES: FieldType[] = ["number", "boolean", "select", "multiselect", "text", "textarea", "email", "tel"];

function slugify(s: string) {
  return s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^(\d)/, "_$1");
}

export function FieldEditor({ field, onChange, onRemove }: FieldEditorProps) {
  const patch = (partial: Partial<FieldDef>) => onChange({ ...field, ...partial });

  const updateOption = (index: number, partial: Partial<SelectOption>) => {
    const options = [...(field.options ?? [])];
    options[index] = { ...options[index], ...partial };
    patch({ options });
  };
  const addOption = () => {
    const options = [...(field.options ?? []), { value: `option_${(field.options?.length ?? 0) + 1}`, label: "New option", weight: 0 }];
    patch({ options });
  };
  const removeOption = (index: number) => {
    patch({ options: (field.options ?? []).filter((_, i) => i !== index) });
  };

  return (
    <div className="pe-builder-field">
      <div className="pe-builder-field__row">
        <input
          className="pe-input"
          value={field.label}
          placeholder="Field label"
          onChange={(e) => {
            const label = e.target.value;
            // keep id in sync only while it still looks auto-generated
            patch({ label });
          }}
        />
        <input
          className="pe-input pe-input--mono"
          value={field.id}
          placeholder="field_id"
          onChange={(e) => patch({ id: slugify(e.target.value) })}
        />
        <select className="pe-input" value={field.type} onChange={(e) => patch({ type: e.target.value as FieldType })}>
          {FIELD_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <label className="pe-checkbox-inline">
          <input type="checkbox" checked={!!field.required} onChange={(e) => patch({ required: e.target.checked })} />
          required
        </label>
        <button type="button" className="pe-btn pe-btn--danger" onClick={onRemove}>
          Remove
        </button>
      </div>

      {field.type === "number" && (
        <div className="pe-builder-field__row">
          <label className="pe-inline-label">
            min
            <input
              className="pe-input pe-input--small"
              type="number"
              value={field.min ?? ""}
              onChange={(e) => patch({ min: e.target.value === "" ? undefined : Number(e.target.value) })}
            />
          </label>
          <label className="pe-inline-label">
            max
            <input
              className="pe-input pe-input--small"
              type="number"
              value={field.max ?? ""}
              onChange={(e) => patch({ max: e.target.value === "" ? undefined : Number(e.target.value) })}
            />
          </label>
          <label className="pe-inline-label">
            step
            <input
              className="pe-input pe-input--small"
              type="number"
              value={field.step ?? 1}
              onChange={(e) => patch({ step: Number(e.target.value) })}
            />
          </label>
          <label className="pe-inline-label">
            default
            <input
              className="pe-input pe-input--small"
              type="number"
              value={typeof field.default === "number" ? field.default : 0}
              onChange={(e) => patch({ default: Number(e.target.value) })}
            />
          </label>
        </div>
      )}

      {isInformationalFieldType(field.type) && (
        <div className="pe-builder-field__row">
          <label className="pe-inline-label">
            default
            <input
              className="pe-input"
              value={typeof field.default === "string" ? field.default : ""}
              onChange={(e) => patch({ default: e.target.value })}
            />
          </label>
          <label className="pe-inline-label">
            placeholder
            <input
              className="pe-input"
              value={field.placeholder ?? ""}
              onChange={(e) => patch({ placeholder: e.target.value })}
            />
          </label>
        </div>
      )}
      {isInformationalFieldType(field.type) && (
        <p className="pe-hint">This field is informational only — it is never available inside pricing formulas.</p>
      )}

      {(field.type === "select" || field.type === "multiselect") && (
        <div className="pe-builder-field__options">
          {(field.options ?? []).map((opt, i) => (
            <div key={i} className="pe-builder-field__row">
              <input
                className="pe-input"
                value={opt.label}
                placeholder="Option label"
                onChange={(e) => updateOption(i, { label: e.target.value })}
              />
              <input
                className="pe-input pe-input--mono"
                value={opt.value}
                placeholder="value"
                onChange={(e) => updateOption(i, { value: slugify(e.target.value) })}
              />
              <label className="pe-inline-label">
                weight
                <input
                  className="pe-input pe-input--small"
                  type="number"
                  value={opt.weight ?? 0}
                  onChange={(e) => updateOption(i, { weight: Number(e.target.value) })}
                />
              </label>
              <button type="button" className="pe-btn pe-btn--danger" onClick={() => removeOption(i)}>
                Remove
              </button>
            </div>
          ))}
          <button type="button" className="pe-btn" onClick={addOption}>
            + Add option
          </button>
          <p className="pe-hint">
            Reference in formulas as <code>{field.id}</code> (the selected value) or <code>{field.id}_weight</code> (sum of
            selected weights).
          </p>
        </div>
      )}

      <label className="pe-field__label pe-field__label--small">Help text (optional)</label>
      <input className="pe-input" value={field.help ?? ""} onChange={(e) => patch({ help: e.target.value })} />
    </div>
  );
}
