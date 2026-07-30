import type { FieldType } from "../types";

/**
 * Field types that hold human-readable info only — never added to a
 * formula's evaluation scope. Referencing one of these ids in a formula
 * throws "Unknown variable" at evaluation time (see engine/calculator.ts).
 */
export const INFORMATIONAL_FIELD_TYPES: readonly FieldType[] = ["text", "textarea", "email", "tel"];

export function isInformationalFieldType(type: FieldType): boolean {
  return (INFORMATIONAL_FIELD_TYPES as readonly string[]).includes(type);
}
