import { describe, it, expect } from "vitest";
import { validateConfig, isConfigValid } from "./validate";
import type { EstimatorConfig } from "../types";

const baseConfig: EstimatorConfig = {
  id: "cfg1",
  name: "Test Estimator",
  currency: "USD",
  services: [
    {
      id: "design",
      name: "Design",
      fields: [{ id: "pages", label: "Pages", type: "number", default: 5 }],
      formula: "pages * 200",
    },
  ],
};

describe("validateConfig (baseline)", () => {
  it("returns no issues for a valid config", () => {
    expect(validateConfig(baseConfig)).toEqual([]);
    expect(isConfigValid(baseConfig)).toBe(true);
  });

  it("flags a missing name, currency, and empty services list", () => {
    const config: EstimatorConfig = { ...baseConfig, name: "", currency: "", services: [] };
    const issues = validateConfig(config);
    expect(issues.some((i) => i.path === "name")).toBe(true);
    expect(issues.some((i) => i.path === "currency")).toBe(true);
    expect(issues.some((i) => i.path === "services")).toBe(true);
    expect(isConfigValid(config)).toBe(false);
  });
});

describe("validateConfig (intake)", () => {
  it("flags duplicate intake field ids", () => {
    const config: EstimatorConfig = {
      ...baseConfig,
      intake: {
        fields: [
          { id: "name", label: "Name", type: "text" },
          { id: "name", label: "Full name", type: "text" },
        ],
      },
    };
    const issues = validateConfig(config);
    expect(issues.some((i) => i.path === "intake.fields" && /duplicate/i.test(i.message))).toBe(true);
  });

  it("flags an intake field missing a label", () => {
    const config: EstimatorConfig = {
      ...baseConfig,
      intake: { fields: [{ id: "name", label: "", type: "text" }] },
    };
    const issues = validateConfig(config);
    expect(issues.some((i) => i.path === "intake.fields[0].label")).toBe(true);
  });

  it("passes for a valid intake section", () => {
    const config: EstimatorConfig = {
      ...baseConfig,
      intake: { fields: [{ id: "name", label: "Name", type: "text" }] },
    };
    expect(validateConfig(config)).toEqual([]);
  });
});

describe("validateConfig (submission)", () => {
  it("flags a missing endpoint", () => {
    const config: EstimatorConfig = { ...baseConfig, submission: { endpoint: "" } };
    const issues = validateConfig(config);
    expect(issues.some((i) => i.path === "submission.endpoint" && /required/i.test(i.message))).toBe(true);
  });

  it("flags a malformed endpoint URL", () => {
    const config: EstimatorConfig = { ...baseConfig, submission: { endpoint: "not a url" } };
    const issues = validateConfig(config);
    expect(issues.some((i) => i.path === "submission.endpoint" && /not a valid url/i.test(i.message))).toBe(true);
  });

  it("passes for a valid https endpoint", () => {
    const config: EstimatorConfig = { ...baseConfig, submission: { endpoint: "https://example.com/estimates" } };
    expect(validateConfig(config)).toEqual([]);
  });
});
