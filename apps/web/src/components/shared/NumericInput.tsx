import * as React from 'react';
import { cn } from '@/lib/cn';

export interface NumericInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'inputMode'> {
  prefix?: string;
}

/**
 * Input angka ergonomis KasirKu:
 * - Tanpa spinner bawaan browser
 * - Padding lega agar angka tidak terpotong
 * - Aman dari scroll-wheel tak sengaja (blur saat wheel)
 * - Font monospace tabular-nums
 */
export const NumericInput = React.forwardRef<HTMLInputElement, NumericInputProps>(
  ({ className, prefix, onWheel, ...props }, ref) => {
    const handleWheel = (event: React.WheelEvent<HTMLInputElement>) => {
      event.currentTarget.blur();
      onWheel?.(event);
    };

    const inputEl = (
      <input
        ref={ref}
        type="number"
        inputMode="numeric"
        onWheel={handleWheel}
        className={cn(
          'flex h-10 w-full rounded-md border border-[var(--color-input-border)] bg-white px-3 pr-4 py-2 text-right font-mono text-sm tabular-nums text-[var(--color-foreground)] placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-[var(--color-muted)] disabled:opacity-60 aria-[invalid=true]:border-[var(--color-destructive)]',
          prefix ? 'pl-10' : '',
          className,
        )}
        {...props}
      />
    );

    if (!prefix) {
      return inputEl;
    }

    return (
      <div className="relative w-full">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-medium text-[var(--color-muted-foreground)]"
        >
          {prefix}
        </span>
        {inputEl}
      </div>
    );
  },
);
NumericInput.displayName = 'NumericInput';
