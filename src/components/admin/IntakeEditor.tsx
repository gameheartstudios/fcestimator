import React from "react";
import type { IntakeConfig, FieldDef } from "../../types";
import { FieldEditor } from "./FieldEditor";

export interface IntakeEditorProps {
  intake: IntakeConfig | undefined;
  onChange: (intake: IntakeConfig | undefined) => void;
}

function newIntakeField(index: number): FieldDef {
  return { id: `field_${index}`, label: "New field", type: "text" };
}

export function IntakeEditor({ intake, onChange }: IntakeEditorProps) {
  if (!intake) {
    return (
      <button type="button" className="pe-btn" onClick={() => onChange({ fields: [] })}>
        + Add intake / contact section
      </button>
    );
  }

  const patch = (partial: Partial<IntakeConfig>) => onChange({ ...intake, ...partial });
  const updateField = (index: number, field: FieldDef) => {
    const fields = [...intake.fields];
    fields[index] = field;
    patch({ fields });
  };
  const removeField = (index: number) => patch({ fields: intake.fields.filter((_, i) => i !== index) });
  const addField = () => patch({ fields: [...intake.fields, newIntakeField(intake.fields.length + 1)] });

  return (
    <div className="pe-builder-intake">
      <div className="pe-builder-field__row">
        <input
          className="pe-input pe-input--title"
          value={intake.title ?? ""}
          placeholder="Section title, e.g. Your details"
          onChange={(e) => patch({ title: e.target.value })}
        />
        <button type="button" className="pe-btn pe-btn--danger" onClick={() => onChange(undefined)}>
          Remove intake section
        </button>
      </div>
      <input
        className="pe-input"
        value={intake.description ?? ""}
        placeholder="Description (optional)"
        onChange={(e) => patch({ description: e.target.value })}
      />
      {intake.fields.map((field, i) => (
        <FieldEditor key={i} field={field} onChange={(f) => updateField(i, f)} onRemove={() => removeField(i)} />
      ))}
      <button type="button" className="pe-btn" onClick={addField}>
        + Add intake field
      </button>
    </div>
  );
}
