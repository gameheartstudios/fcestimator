import { useCallback, useMemo, useState } from "react";
import type { EstimatorConfig, EstimatorState, EstimateResult } from "../types";
import { calculateEstimate, createDefaultState } from "../engine/calculator";

export interface UseEstimatorResult {
  state: EstimatorState;
  result: EstimateResult;
  setFieldValue: (serviceId: string, fieldId: string, value: number | boolean | string | string[]) => void;
  setServiceEnabled: (serviceId: string, enabled: boolean) => void;
  reset: () => void;
}

/** Owns EstimatorState for a given config and recomputes the estimate whenever it changes. */
export function useEstimator(config: EstimatorConfig, initialState?: EstimatorState): UseEstimatorResult {
  const [state, setState] = useState<EstimatorState>(() => initialState ?? createDefaultState(config));

  const setFieldValue = useCallback((serviceId: string, fieldId: string, value: number | boolean | string | string[]) => {
    setState((prev) => ({
      ...prev,
      fieldValues: {
        ...prev.fieldValues,
        [serviceId]: { ...prev.fieldValues[serviceId], [fieldId]: value },
      },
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

  return { state, result, setFieldValue, setServiceEnabled, reset };
}
