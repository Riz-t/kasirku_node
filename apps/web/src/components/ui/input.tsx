import * as React from 'react';
import { cn } from '@/lib/cn';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = 'text', ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-10 w-full rounded-md border border-[var(--color-input-border)] bg-white px-3 py-2 text-sm text-[var(--color-foreground)] placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-[var(--color-muted)] disabled:opacity-60 aria-[invalid=true]:border-[var(--color-destructive)]',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';
