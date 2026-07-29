import React, { useMemo } from "react";
import { parseExpr, ExprError } from "../../engine/expr";

export interface FormulaEditorProps {
  value: string;
  onChange: (value: string) => void;
  /** Variable/function names to show as quick-insert chips, e.g. field ids + "svc" + global variable names. */
  availableVars?: string[];
  placeholder?: string;
  label?: string;
}

export function FormulaEditor({ value, onChange, availableVars = [], placeholder, label }: FormulaEditorProps) {
  const error = useMemo(() => {
    if (!value.trim()) return null;
    try {
      parseExpr(value);
      return null;
    } catch (e) {
      return e instanceof ExprError ? e.message : String(e);
    }
  }, [value]);

  const insert = (token: string) => {
    onChange(value ? `${value} ${token}` : token);
  };

  return (
    <div className="pe-formula-editor">
      {label && <label className="pe-field__label">{label}</label>}
      <textarea
        className={`pe-formula-editor__input ${error ? "pe-formula-editor__input--error" : ""}`}
        value={value}
        placeholder={placeholder ?? 'e.g. base_rate * hours * (rush ? 1.5 : 1)'}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        spellCheck={false}
      />
      {availableVars.length > 0 && (
        <div className="pe-formula-editor__chips">
          {availableVars.map((v) => (
            <button type="button" key={v} className="pe-chip" onClick={() => insert(v)}>
              {v}
            </button>
          ))}
          {["min(a,b)", "max(a,b)", "round(x,2)", "clamp(x,lo,hi)", 'svc("id")'].map((fn) => (
            <button type="button" key={fn} className="pe-chip pe-chip--fn" onClick={() => insert(fn)}>
              {fn}
            </button>
          ))}
        </div>
      )}
      {error ? (
        <p className="pe-formula-editor__error">{error}</p>
      ) : (
        value.trim() && <p className="pe-formula-editor__ok">Valid expression</p>
      )}
    </div>
  );
}
