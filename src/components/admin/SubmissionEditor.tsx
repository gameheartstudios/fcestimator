import React from "react";
import type { SubmissionConfig } from "../../types";

export interface SubmissionEditorProps {
  submission: SubmissionConfig | undefined;
  onChange: (submission: SubmissionConfig | undefined) => void;
}

export function SubmissionEditor({ submission, onChange }: SubmissionEditorProps) {
  if (!submission) {
    return (
      <button type="button" className="pe-btn" onClick={() => onChange({ endpoint: "" })}>
        + Enable "Get Estimate" submission
      </button>
    );
  }

  const patch = (partial: Partial<SubmissionConfig>) => onChange({ ...submission, ...partial });

  return (
    <div className="pe-builder-submission">
      <div className="pe-builder-field__row">
        <input
          className="pe-input"
          value={submission.endpoint}
          placeholder="https://your-backend.example.com/estimate-requests"
          onChange={(e) => patch({ endpoint: e.target.value })}
        />
        <input
          className="pe-input pe-input--small"
          value={submission.buttonLabel ?? ""}
          placeholder="Get Estimate"
          onChange={(e) => patch({ buttonLabel: e.target.value })}
        />
        <button type="button" className="pe-btn pe-btn--danger" onClick={() => onChange(undefined)}>
          Remove
        </button>
      </div>
      <p className="pe-hint">
        The widget POSTs a JSON payload (contact details, selections, and the computed estimate) to this URL. Wire up
        your own backend to send an email/notification from there — this package never calls an email API directly.
      </p>
    </div>
  );
}
