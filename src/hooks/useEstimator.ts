import { useCallback, useMemo, useState } from "react";
import type { EstimatorConfig, EstimatorState, EstimateResult, FieldValue } from "../types";
import { calculateEstimate, createDefaultState } from "../engine/calculator";

export interface UseEstimatorResult {
  state: EstimatorState;
  result: EstimateResult;
  setFieldValue: (serviceId: string, fieldId: string, value: FieldValue) => void;
  setIntakeValue: (fieldId: string, value: FieldValue) => void;
  setServiceEnabled: (serviceId: string, enabled: boolean) => void;
  reset: () => void;
}

/** Owns EstimatorState for a given config and recomputes the estimate whenever it changes. */
export function useEstimator(config: EstimatorConfig, initialState?: EstimatorState): UseEstimatorResult {
  const [state, setState] = useState<EstimatorState>(() => initialState ?? createDefaultState(config));

  const setFieldValue = useCallback((serviceId: string, fieldId: string, value: FieldValue) => {
    setState((prev) => ({
      ...prev,
      fieldValues: {
        ...prev.fieldValues,
        [serviceId]: { ...prev.fieldValues[serviceId], [fieldId]: value },
      },
    }));
  }, []);

  const setIntakeValue = useCallback((fieldId: string, value: FieldValue) => {
    setState((prev) => ({
      ...prev,
      intakeValues: { ...prev.intakeValues, [fieldId]: value },
    }));
  }, []);

  const setServiceEnabled = useCallback((serviceId: string, enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      enabledServices: { ...prev.enabledServices, [serviceId]: enabled },
    }));
  }, []);

  const reset = useCallback(() => setState(createDefaultState(config)), [config]);

  const result = useMemo(() => calculateEstimate(config, state), [config, state]);

  return { state, result, setFieldValue, setIntakeValue, setServiceEnabled, reset };
}
