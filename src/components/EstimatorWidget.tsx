import React from "react";
import type { EstimatorConfig, EstimateResult } from "../types";
import type { EstimateSubmissionPayload } from "../engine/submit";
import { FieldInput } from "./FieldInput";
import { useEstimator } from "../hooks/useEstimator";
import { useEstimatorSubmission } from "../hooks/useEstimatorSubmission";

/**
 * Every "--pe-*" CSS custom property the stylesheet reads (see
 * src/styles/estimator.css). Pass any subset via the `theme` prop to
 * override them for just this one widget instance, without touching global
 * CSS. Anything you don't set falls back to the value on `:root` (or the
 * library defaults if you never imported the stylesheet at all).
 */
export type EstimatorTheme = Partial<{
  "--pe-color-bg": string;
  "--pe-color-surface": string;
  "--pe-color-border": string;
  "--pe-color-text": string;
  "--pe-color-text-muted": string;
  "--pe-color-accent": string;
  "--pe-color-accent-contrast": string;
  "--pe-color-danger": string;
  "--pe-color-success": string;
  "--pe-radius": string;
  "--pe-radius-sm": string;
  "--pe-font": string;
  "--pe-font-mono": string;
}>;

export interface EstimatorWidgetProps {
  config: EstimatorConfig;
  /** Called whenever the computed estimate changes — e.g. to sync a "request a quote" form. */
  onChange?: (result: EstimateResult) => void;
  /** Optional custom formatter; defaults to Intl.NumberFormat currency formatting. */
  formatCurrency?: (amount: number, currency: string) => string;
  className?: string;
  /** Per-instance CSS variable overrides — see EstimatorTheme. Merged with any `style` you also pass. */
  theme?: EstimatorTheme;
  /** Extra inline styles, applied after `theme`. */
  style?: React.CSSProperties;
  /**
   * If true, the default class names (.pe-widget, .pe-field, ...) are still
   * rendered — they're never removed, so you can always target them from
   * your own CSS — but skip importing "fcestimator/styles.css" and this
   * component renders with no built-in appearance at all, ready for your
   * own stylesheet.
   */
  unstyled?: boolean;
  /** Called after a successful "Get Estimate" submission (config.submission required). */
  onSubmitSuccess?: (payload: EstimateSubmissionPayload) => void;
  /** Called when a "Get Estimate" submission fails (network error or non-2xx response). */
  onSubmitError?: (error: string) => void;
  /** Extra headers merged into the submission POST request, in addition to config.submission.headers. */
  submissionHeaders?: Record<string, string>;
}

function defaultFormatCurrency(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function EstimatorWidget({
  config,
  onChange,
  formatCurrency = defaultFormatCurrency,
  className,
  theme,
  style,
  unstyled,
  onSubmitSuccess,
  onSubmitError,
  submissionHeaders,
}: EstimatorWidgetProps) {
  const { state, result, setFieldValue, setIntakeValue, setServiceEnabled } = useEstimator(config);
  const submission = useEstimatorSubmission(config, state, result, {
    onSuccess: onSubmitSuccess,
    onError: onSubmitError,
    headers: submissionHeaders,
  });

  React.useEffect(() => {
    onChange?.(result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  const rootStyle: React.CSSProperties = { ...(theme as React.CSSProperties), ...style };

  return (
    <div
      className={`pe-widget ${unstyled ? "pe-unstyled" : ""} ${className ?? ""}`}
      style={rootStyle}
    >
      <div className="pe-widget__header">
        <h2 className="pe-widget__title">{config.name}</h2>
        {config.description && <p className="pe-widget__description">{config.description}</p>}
      </div>

      <div className="pe-widget__services">
        {config.services.map((service) => {
          if (service.hiddenFromCustomer) return null; // still priced into the total, just never rendered here
          const enabled = service.optional ? state.enabledServices[service.id] ?? false : true;
          const serviceResult = result.services.find((s) => s.id === service.id);
          return (
            <section key={service.id} className={`pe-service ${enabled ? "" : "pe-service--disabled"}`}>
              <header className="pe-service__header">
                {service.optional ? (
                  <label className="pe-service__toggle">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) => setServiceEnabled(service.id, e.target.checked)}
                    />
                    <span className="pe-service__name">{service.name}</span>
                  </label>
                ) : (
                  <span className="pe-service__name">{service.name}</span>
                )}
                {enabled && serviceResult && !serviceResult.error && (
                  <span className="pe-service__amount">{formatCurrency(serviceResult.amount, config.currency)}</span>
                )}
              </header>
              {service.description && <p className="pe-service__description">{service.description}</p>}

              {enabled && (
                <div className="pe-service__fields">
                  {service.fields.map((field) => (
                    <FieldInput
                      key={field.id}
                      field={field}
                      value={state.fieldValues[service.id]?.[field.id]}
                      onChange={(v) => setFieldValue(service.id, field.id, v)}
                    />
                  ))}
                </div>
              )}
              {serviceResult?.error && <p className="pe-service__error">Couldn't calculate this service: {serviceResult.error}</p>}
            </section>
          );
        })}
      </div>

      {config.intake && config.intake.fields.length > 0 && (
        <div className="pe-widget__intake">
          {config.intake.title && <h3 className="pe-intake__title">{config.intake.title}</h3>}
          {config.intake.description && <p className="pe-intake__description">{config.intake.description}</p>}
          <div className="pe-intake__fields">
            {config.intake.fields.map((field) => (
              <FieldInput
                key={field.id}
                field={field}
                value={state.intakeValues?.[field.id]}
                onChange={(v) => setIntakeValue(field.id, v)}
                error={submission.intakeErrors[field.id]}
              />
            ))}
          </div>
        </div>
      )}

      <div className="pe-widget__summary">
        {result.rules.filter((r) => r.applied).map((r) => (
          <div key={r.id} className="pe-summary__row pe-summary__row--adjustment">
            <span>{r.label}</span>
            <span>{formatCurrency(r.totalAfter - r.totalBefore, config.currency)}</span>
          </div>
        ))}
        <div className="pe-summary__row pe-summary__row--total">
          <span>Estimated total</span>
          <span>{formatCurrency(result.total, config.currency)}</span>
        </div>
      </div>

      {config.submission && (
        <div className="pe-widget__submit">
          <button
            type="button"
            className="pe-btn pe-btn--primary pe-btn--submit"
            disabled={!submission.isValid || submission.status === "submitting"}
            title={!submission.isValid ? "Please complete the required fields above" : undefined}
            onClick={() => submission.submit()}
          >
            {submission.status === "submitting" ? "Submitting…" : config.submission.buttonLabel ?? "Get Estimate"}
          </button>
          {submission.status === "success" && <p className="pe-submit__success">Thanks! We'll be in touch soon.</p>}
          {submission.status === "error" && <p className="pe-submit__error">Couldn't submit: {submission.error}</p>}
        </div>
      )}

      {result.errors.length > 0 && (
        <div className="pe-widget__errors">
          {result.errors.map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </div>
      )}
    </div>
  );
}
