import React, { useMemo } from "react";
import type { ServiceDef, FieldDef } from "../../types";
import { FieldEditor } from "./FieldEditor";
import { FormulaEditor } from "./FormulaEditor";
import { extractIdentifiers } from "../../engine/expr";
import { isInformationalFieldType } from "../../utils/fieldTypes";

export interface ServiceEditorProps {
  service: ServiceDef;
  allServiceIds: string[]; // for dependency / svc() suggestions
  globalVariableNames: string[];
  onChange: (service: ServiceDef) => void;
  onRemove: () => void;
}

function slugify(s: string) {
  return s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^(\d)/, "_$1");
}

function newField(index: number): FieldDef {
  return { id: `field_${index}`, label: "New field", type: "number", default: 0, step: 1 };
}

export function ServiceEditor({ service, allServiceIds, globalVariableNames, onChange, onRemove }: ServiceEditorProps) {
  const patch = (partial: Partial<ServiceDef>) => onChange({ ...service, ...partial });

  const updateField = (index: number, field: FieldDef) => {
    const fields = [...service.fields];
    fields[index] = field;
    patch({ fields });
  };
  const removeField = (index: number) => patch({ fields: service.fields.filter((_, i) => i !== index) });
  const addField = () => patch({ fields: [...service.fields, newField(service.fields.length + 1)] });

  const availableVars = useMemo(() => {
    const fieldVars = service.fields.filter((f) => !isInformationalFieldType(f.type)).map((f) => f.id);
    const otherServices = allServiceIds.filter((id) => id !== service.id).map((id) => `svc("${id}")`);
    return [...fieldVars, ...globalVariableNames, ...otherServices];
  }, [service.fields, allServiceIds, service.id, globalVariableNames]);

  // Referenced-but-undefined variable warnings (helps catch typos before formula errors happen at runtime)
  const unknownRefs = useMemo(() => {
    const scopedFields = service.fields.filter((f) => !isInformationalFieldType(f.type));
    const known = new Set([
      ...scopedFields.map((f) => f.id),
      ...scopedFields.map((f) => `${f.id}_weight`),
      ...scopedFields.map((f) => `${f.id}_count`),
      ...globalVariableNames,
      "svc",
      "min",
      "max",
      "round",
      "floor",
      "ceil",
      "abs",
      "clamp",
      "true",
      "false",
    ]);
    return extractIdentifiers(service.formula).filter((id) => !known.has(id));
  }, [service.formula, service.fields, globalVariableNames]);

  return (
    <div className="pe-builder-service">
      <div className="pe-builder-field__row">
        <input className="pe-input pe-input--title" value={service.name} placeholder="Service name" onChange={(e) => patch({ name: e.target.value })} />
        <input
          className="pe-input pe-input--mono"
          value={service.id}
          placeholder="service_id"
          onChange={(e) => patch({ id: slugify(e.target.value) })}
        />
        <label className="pe-checkbox-inline">
          <input type="checkbox" checked={!!service.optional} onChange={(e) => patch({ optional: e.target.checked })} />
          optional toggle
        </label>
        {service.optional && (
          <label className="pe-checkbox-inline">
            <input
              type="checkbox"
              checked={!!service.enabledByDefault}
              onChange={(e) => patch({ enabledByDefault: e.target.checked })}
            />
            on by default
          </label>
        )}
        <label className="pe-checkbox-inline">
          <input
            type="checkbox"
            checked={!!service.hiddenFromCustomer}
            onChange={(e) => patch({ hiddenFromCustomer: e.target.checked })}
          />
          hide from customer
        </label>
        <button type="button" className="pe-btn pe-btn--danger" onClick={onRemove}>
          Remove service
        </button>
      </div>

      {service.hiddenFromCustomer && (
        <p className="pe-hint">
          This service is priced into the total but never shown to the customer — no section, fields, or amount. Use
          it for costs you set yourself (materials, vendor fees) that customers shouldn't see broken out.
        </p>
      )}

      <input
        className="pe-input"
        value={service.description ?? ""}
        placeholder="Description (optional)"
        onChange={(e) => patch({ description: e.target.value })}
      />

      <div className="pe-builder-service__fields">
        <h4 className="pe-builder-subheading">Fields</h4>
        {service.fields.map((field, i) => (
          <FieldEditor key={i} field={field} onChange={(f) => updateField(i, f)} onRemove={() => removeField(i)} />
        ))}
        <button type="button" className="pe-btn" onClick={addField}>
          + Add field
        </button>
      </div>

      <div className="pe-builder-service__formula">
        <FormulaEditor
          label="Pricing formula"
          value={service.formula}
          onChange={(formula) => patch({ formula })}
          availableVars={availableVars}
        />
        {unknownRefs.length > 0 && (
          <p className="pe-formula-editor__warning">
            References not defined on this service: {unknownRefs.join(", ")}. Add a matching field, global variable, or
            check for a typo.
          </p>
        )}
      </div>
    </div>
  );
}
