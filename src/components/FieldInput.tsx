import React from "react";
import type { FieldDef } from "../types";

type FieldValue = number | boolean | string | string[];

export interface FieldInputProps {
  field: FieldDef;
  value: FieldValue | undefined;
  onChange: (value: FieldValue) => void;
}

export function FieldInput({ field, value, onChange }: FieldInputProps) {
  const inputId = `pe-field-${field.id}`;

  if (field.type === "number") {
    const v = typeof value === "number" ? value : Number(field.default ?? 0);
    return (
      <div className="pe-field">
        <label htmlFor={inputId} className="pe-field__label">
          {field.label}
          {field.required && <span className="pe-field__required">*</span>}
        </label>
        <input
          id={inputId}
          type="number"
          className="pe-field__input"
          value={v}
          min={field.min}
          max={field.max}
          step={field.step ?? 1}
          onChange={(e) => onChange(e.target.valueAsNumber || 0)}
        />
        {field.help && <p className="pe-field__help">{field.help}</p>}
      </div>
    );
  }

  if (field.type === "boolean") {
    const v = typeof value === "boolean" ? value : Boolean(field.default);
    return (
      <div className="pe-field pe-field--checkbox">
        <label htmlFor={inputId} className="pe-field__checkbox-label">
          <input id={inputId} type="checkbox" checked={v} onChange={(e) => onChange(e.target.checked)} />
          {field.label}
        </label>
        {field.help && <p className="pe-field__help">{field.help}</p>}
      </div>
    );
  }

  if (field.type === "select") {
    const v = typeof value === "string" ? value : String(field.default ?? field.options?.[0]?.value ?? "");
    return (
      <div className="pe-field">
        <label htmlFor={inputId} className="pe-field__label">
          {field.label}
          {field.required && <span className="pe-field__required">*</span>}
        </label>
        <select id={inputId} className="pe-field__select" value={v} onChange={(e) => onChange(e.target.value)}>
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {field.help && <p className="pe-field__help">{field.help}</p>}
      </div>
    );
  }

  if (field.type === "multiselect") {
    const v = Array.isArray(value) ? value : [];
    const toggle = (optValue: string) => {
      const next = v.includes(optValue) ? v.filter((x) => x !== optValue) : [...v, optValue];
      onChange(next);
    };
    return (
      <fieldset className="pe-field pe-field--multiselect">
        <legend className="pe-field__label">{field.label}</legend>
        <div className="pe-field__options">
          {field.options?.map((o) => (
            <label key={o.value} className="pe-field__checkbox-label">
              <input type="checkbox" checked={v.includes(o.value)} onChange={() => toggle(o.value)} />
              {o.label}
            </label>
          ))}
        </div>
        {field.help && <p className="pe-field__help">{field.help}</p>}
      </fieldset>
    );
  }

  return null;
}
