import { describe, it, expect, vi } from "vitest";
import {
  validateIntakeField,
  validateIntakeFields,
  isIntakeValid,
  buildSubmissionPayload,
  submitEstimate,
} from "./submit";
import type { EstimatorConfig, EstimatorState, EstimateResult, FieldDef } from "../types";

const nameField: FieldDef = { id: "name", label: "Name", type: "text", required: true };
const emailField: FieldDef = { id: "email", label: "Email", type: "email", required: true };
const notesField: FieldDef = { id: "notes", label: "Notes", type: "textarea" };

describe("validateIntakeField", () => {
  it("flags a required field that's missing", () => {
    expect(validateIntakeField(nameField, undefined)).toBe("Name is required.");
    expect(validateIntakeField(nameField, "")).toBe("Name is required.");
    expect(validateIntakeField(nameField, "  ")).toBe("Name is required.");
  });

  it("accepts a satisfied required field", () => {
    expect(validateIntakeField(nameField, "Jane Doe")).toBeUndefined();
  });

  it("rejects a malformed email", () => {
    expect(validateIntakeField(emailField, "not-an-email")).toBe("Email must be a valid email address.");
  });

  it("accepts a valid email", () => {
    expect(validateIntakeField(emailField, "jane@example.com")).toBeUndefined();
  });

  it("does not require a non-required, empty field", () => {
    expect(validateIntakeField(notesField, undefined)).toBeUndefined();
    expect(validateIntakeField(notesField, "")).toBeUndefined();
  });
});

describe("validateIntakeFields / isIntakeValid", () => {
  const fields = [nameField, emailField, notesField];

  it("aggregates errors across multiple fields", () => {
    const errors = validateIntakeFields(fields, { email: "bad" });
    expect(errors).toEqual({
      name: "Name is required.",
      email: "Email must be a valid email address.",
    });
    expect(isIntakeValid(fields, { email: "bad" })).toBe(false);
  });

  it("returns no errors when everything required is satisfied", () => {
    const values = { name: "Jane", email: "jane@example.com" };
    expect(validateIntakeFields(fields, values)).toEqual({});
    expect(isIntakeValid(fields, values)).toBe(true);
  });
});

const baseConfig: EstimatorConfig = {
  id: "cfg1",
  name: "Test Estimator",
  currency: "USD",
  services: [],
};

const baseState: EstimatorState = {
  fieldValues: { design: { pages: 5 } },
  enabledServices: { design: true },
  intakeValues: { name: "Jane", email: "jane@example.com" },
};

const baseResult: EstimateResult = {
  currency: "USD",
  subtotal: 1000,
  total: 1000,
  services: [],
  rules: [],
  errors: [],
};

describe("buildSubmissionPayload", () => {
  it("assembles config, intake, service values, and the estimate", () => {
    const payload = buildSubmissionPayload(baseConfig, baseState, baseResult);
    expect(payload.configId).toBe("cfg1");
    expect(payload.configName).toBe("Test Estimator");
    expect(() => new Date(payload.submittedAt).toISOString()).not.toThrow();
    expect(payload.submittedAt).toBe(new Date(payload.submittedAt).toISOString());
    expect(payload.intake).toEqual(baseState.intakeValues);
    expect(payload.services).toEqual(baseState.fieldValues);
    expect(payload.estimate).toBe(baseResult);
  });

  it("defaults intake to an empty object when the state has none", () => {
    const stateWithoutIntake: EstimatorState = { fieldValues: {}, enabledServices: {} };
    const payload = buildSubmissionPayload(baseConfig, stateWithoutIntake, baseResult);
    expect(payload.intake).toEqual({});
  });
});

describe("submitEstimate", () => {
  const payload = buildSubmissionPayload(baseConfig, baseState, baseResult);

  it("returns ok:true on a successful response", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const result = await submitEstimate("https://example.com/hook", payload, { fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(result).toEqual({ ok: true, status: 200 });
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://example.com/hook",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      })
    );
  });

  it("returns ok:false with the status on a non-2xx response", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const result = await submitEstimate("https://example.com/hook", payload, { fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(result.ok).toBe(false);
    expect(result.status).toBe(500);
    expect(result.error).toBeTruthy();
  });

  it("returns ok:false with an error message when fetch throws", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("network down"));
    const result = await submitEstimate("https://example.com/hook", payload, { fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(result).toEqual({ ok: false, error: "network down" });
  });

  it("merges custom headers with the default Content-Type", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    await submitEstimate("https://example.com/hook", payload, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      headers: { "X-Api-Key": "secret" },
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://example.com/hook",
      expect.objectContaining({
        headers: expect.objectContaining({ "Content-Type": "application/json", "X-Api-Key": "secret" }),
      })
    );
  });
});
