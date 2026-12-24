import * as React from 'react';
import { WarningCircle } from '@phosphor-icons/react';

export interface FieldErrorEntry {
  fieldId: string;
  label: string;
  message: string;
}

export interface FormErrorSummaryProps {
  title?: string;
  errors: FieldErrorEntry[];
}

export const FormErrorSummary = React.forwardRef<HTMLDivElement, FormErrorSummaryProps>(
  ({ title = 'Terdapat kesalahan pada formulir', errors }, ref) => {
    if (errors.length === 0) return null;

    return (
      <div
        ref={ref}
        role="alert"
        tabIndex={-1}
        aria-labelledby="form-error-summary-title"
        className="rounded-md border border-red-200 bg-[var(--color-destructive-soft)] p-3.5 text-sm text-[var(--color-destructive-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-destructive)]"
      >
        <div className="flex items-start gap-2">
          <WarningCircle size={18} weight="bold" className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <h2 id="form-error-summary-title" className="font-semibold">
              {title}
            </h2>
            <ul className="list-disc space-y-0.5 pl-4 text-xs">
              {errors.map((err) => (
                <li key={`${err.fieldId}-${err.message}`}>
                  <a
                    href={`#${err.fieldId}`}
                    className="underline hover:no-underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-destructive)]"
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(err.fieldId)?.focus();
                    }}
                  >
                    <strong>{err.label}:</strong> {err.message}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  },
);
FormErrorSummary.displayName = 'FormErrorSummary';
