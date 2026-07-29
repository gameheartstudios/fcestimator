import { describe, it, expect } from "vitest";
import { evaluateExpr, evaluateNumeric, extractIdentifiers, extractServiceRefs, ExprError } from "./expr";

describe("evaluateExpr", () => {
  it("evaluates arithmetic with correct precedence", () => {
    expect(evaluateNumeric("2 + 3 * 4", {})).toBe(14);
    expect(evaluateNumeric("(2 + 3) * 4", {})).toBe(20);
    expect(evaluateNumeric("2 ^ 3 ^ 2", {})).toBe(512); // right-assoc: 2^(3^2)
  });

  it("resolves variables from scope", () => {
    expect(evaluateNumeric("hours * rate", { hours: 10, rate: 50 })).toBe(500);
  });

  it("throws a clear error for unknown variables", () => {
    expect(() => evaluateNumeric("missing * 2", {})).toThrow(ExprError);
  });

  it("supports ternary conditionals", () => {
    expect(evaluateNumeric("rush ? 100 : 50", { rush: true })).toBe(100);
    expect(evaluateNumeric("rush ? 100 : 50", { rush: false })).toBe(50);
  });

  it("supports comparison and logical operators", () => {
    expect(evaluateExpr("total > 100 && total < 200", { total: 150 })).toBe(true);
    expect(evaluateExpr("total > 100 && total < 200", { total: 300 })).toBe(false);
  });

  it("supports built-in functions", () => {
    expect(evaluateNumeric("min(3, 7)", {})).toBe(3);
    expect(evaluateNumeric("max(3, 7)", {})).toBe(7);
    expect(evaluateNumeric("round(3.14159, 2)", {})).toBe(3.14);
    expect(evaluateNumeric("clamp(150, 0, 100)", {})).toBe(100);
  });

  it("short-circuits && and ||", () => {
    // if short-circuit worked, "missing" is never evaluated
    expect(evaluateExpr("false && missing", {})).toBe(false);
    expect(evaluateExpr("true || missing", {})).toBe(true);
  });

  it("throws ExprError on division by zero", () => {
    expect(() => evaluateNumeric("10 / 0", {})).toThrow(ExprError);
  });

  it("throws ExprError on malformed syntax", () => {
    expect(() => evaluateNumeric("2 + * 3", {})).toThrow(ExprError);
    expect(() => evaluateNumeric("(2 + 3", {})).toThrow(ExprError);
  });

  it("extracts identifiers referenced in a formula", () => {
    expect(extractIdentifiers("hours * rate + min(base, cap)")).toEqual(
      expect.arrayContaining(["hours", "rate", "min", "base", "cap"])
    );
  });

  it("extracts svc() references", () => {
    expect(extractServiceRefs('svc("design") + svc(\'dev\') * 2')).toEqual(["design", "dev"]);
  });
});
