import { useCallback, useMemo, useState } from "react";
import type { EstimatorConfig, EstimatorState, EstimateResult } from "../types";
import { buildSubmissionPayload, submitEstimate, validateIntakeFields, type EstimateSubmissionPayload } from "../engine/submit";

export type SubmitStatus = "idle" | "submitting" | "success" | "error";

export interface UseEstimatorSubmissionOptions {
  onSuccess?: (payload: EstimateSubmissionPayload) => void;
  onError?: (error: string) => void;
  headers?: Record<string, string>;
}

export interface UseEstimatorSubmissionResult {
  intakeErrors: Record<string, string>;
  isValid: boolean;
  status: SubmitStatus;
  error?: string;
  submit: () => Promise<void>;
  reset: () => void;
}

/**
 * Owns submit status for the "Get Estimate" flow. Kept separate from
 * useEstimator because submission is optional async I/O that shouldn't be
 * forced onto every hook consumer (e.g. the admin Builder's preview tab).
 */
export function useEstimatorSubmission(
  config: EstimatorConfig,
  state: EstimatorState,
  result: EstimateResult,
  options: UseEstimatorSubmissionOptions = {}
): UseEstimatorSubmissionResult {
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | undefined>(undefined);
  const intakeFields = config.intake?.fields ?? [];
  const intakeValues = state.intakeValues ?? {};

  const intakeErrors = useMemo(() => validateIntakeFields(intakeFields, intakeValues), [intakeFields, intakeValues]);
  const isValid = Object.keys(intakeErrors).length === 0;

  const submit = useCallback(async () => {
    if (!config.submission?.endpoint || !isValid) return;
    setStatus("submitting");
    setError(undefined);
    const payload = buildSubmissionPayload(config, state, result);
    const res = await submitEstimate(config.submission.endpoint, payload, {
      headers: { ...config.submission.headers, ...options.headers },
    });
    if (res.ok) {
      setStatus("success");
      options.onSuccess?.(payload);
    } else {
      setStatus("error");
      setError(res.error);
      options.onError?.(res.error ?? "Submission failed");
    }
  }, [config, state, result, isValid, options]);

  const reset = useCallback(() => {
    setStatus("idle");
    setError(undefined);
  }, []);

  return { intakeErrors, isValid, status, error, submit, reset };
}
