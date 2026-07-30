import { describe, it, expect } from "vitest";
import { calculateEstimate, createDefaultState } from "./calculator";
import type { EstimatorConfig } from "../types";

const baseConfig: EstimatorConfig = {
  id: "test",
  name: "Test Estimator",
  currency: "USD",
  globalVariables: { rate: 100 },
  services: [
    {
      id: "design",
      name: "Design",
      fields: [{ id: "pages", label: "Pages", type: "number", default: 5 }],
      formula: "pages * 200",
    },
    {
      id: "dev",
      name: "Development",
      fields: [{ id: "hours", label: "Hours", type: "number", default: 10 }],
      formula: 'hours * rate + svc("design") * 0.1',
      dependsOn: ["design"],
    },
  ],
};

describe("calculateEstimate", () => {
  it("computes totals across dependent services in the right order", () => {
    const state = createDefaultState(baseConfig);
    const result = calculateEstimate(baseConfig, state);
    const design = result.services.find((s) => s.id === "design")!;
    const dev = result.services.find((s) => s.id === "dev")!;
    expect(design.amount).toBe(1000); // 5 * 200
    expect(dev.amount).toBe(1100); // 10*100 + 1000*0.1
    expect(result.subtotal).toBe(2100);
    expect(result.errors).toHaveLength(0);
  });

  it("detects circular dependencies without throwing", () => {
    const cyclic: EstimatorConfig = {
      ...baseConfig,
      services: [
        { id: "a", name: "A", fields: [], formula: 'svc("b")', dependsOn: ["b"] },
        { id: "b", name: "B", fields: [], formula: 'svc("a")', dependsOn: ["a"] },
      ],
    };
    const state = createDefaultState(cyclic);
    const result = calculateEstimate(cyclic, state);
    expect(result.errors.some((e) => e.toLowerCase().includes("circular"))).toBe(true);
  });

  it("treats disabled optional services as zero", () => {
    const config: EstimatorConfig = {
      ...baseConfig,
      services: [
        ...baseConfig.services,
        {
          id: "addon",
          name: "Addon",
          optional: true,
          enabledByDefault: false,
          fields: [],
          formula: "500",
        },
      ],
    };
    const state = createDefaultState(config);
    const result = calculateEstimate(config, state);
    const addon = result.services.find((s) => s.id === "addon")!;
    expect(addon.enabled).toBe(false);
    expect(addon.amount).toBe(0);
  });

  it("applies rules in order and reports before/after totals", () => {
    const config: EstimatorConfig = {
      ...baseConfig,
      rules: [{ id: "discount", label: "Discount", condition: "total > 1000", effect: "total * 0.5" }],
    };
    const state = createDefaultState(config);
    const result = calculateEstimate(config, state);
    const rule = result.rules[0];
    expect(rule.applied).toBe(true);
    expect(result.total).toBe(rule.totalAfter);
    expect(rule.totalAfter).toBe(rule.totalBefore * 0.5);
  });

  it("isolates a bad formula to a single service instead of crashing the estimate", () => {
    const config: EstimatorConfig = {
      ...baseConfig,
      services: [...baseConfig.services, { id: "broken", name: "Broken", fields: [], formula: "unknown_var * 2" }],
    };
    const state = createDefaultState(config);
    const result = calculateEstimate(config, state);
    const broken = result.services.find((s) => s.id === "broken")!;
    expect(broken.error).toBeTruthy();
    expect(broken.amount).toBe(0);
    expect(result.errors.length).toBeGreaterThan(0);
    // other services still computed fine
    expect(result.services.find((s) => s.id === "design")!.amount).toBe(1000);
  });

  it("excludes informational fields (text/textarea/email/tel) from formula scope", () => {
    const config: EstimatorConfig = {
      ...baseConfig,
      services: [
        ...baseConfig.services,
        {
          id: "notes-service",
          name: "Notes",
          fields: [{ id: "notes", label: "Notes", type: "text" }],
          formula: "notes", // referencing an informational field id is a formula author error
        },
      ],
    };
    const state = createDefaultState(config);
    const result = calculateEstimate(config, state);
    const notesService = result.services.find((s) => s.id === "notes-service")!;
    expect(notesService.error).toBeTruthy();
    expect(notesService.amount).toBe(0);
  });

  it("prices a hiddenFromCustomer service into the total same as any other service", () => {
    const config: EstimatorConfig = {
      ...baseConfig,
      services: [
        ...baseConfig.services,
        { id: "materials", name: "Materials", hiddenFromCustomer: true, fields: [], formula: "300" },
      ],
    };
    const state = createDefaultState(config);
    const result = calculateEstimate(config, state);
    const materials = result.services.find((s) => s.id === "materials")!;
    expect(materials.amount).toBe(300);
    expect(result.subtotal).toBe(2100 + 300);
  });
});

describe("createDefaultState", () => {
  it("populates intakeValues from config.intake field defaults", () => {
    const config: EstimatorConfig = {
      ...baseConfig,
      intake: {
        fields: [
          { id: "name", label: "Name", type: "text", default: "Anonymous" },
          { id: "notes", label: "Notes", type: "textarea" },
        ],
      },
    };
    const state = createDefaultState(config);
    expect(state.intakeValues).toEqual({ name: "Anonymous" });
  });

  it("returns an empty intakeValues object when config.intake is absent", () => {
    const state = createDefaultState(baseConfig);
    expect(state.intakeValues).toEqual({});
  });
});
