import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium',
  {
    variants: {
      variant: {
        default: 'border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)]',
        success: 'border-emerald-200 bg-[var(--color-primary-soft)] text-emerald-800',
        warning: 'border-amber-200 bg-[var(--color-warning-soft)] text-[var(--color-warning-text)]',
        destructive:
          'border-red-200 bg-[var(--color-destructive-soft)] text-[var(--color-destructive-text)]',
        info: 'border-blue-200 bg-[var(--color-info-soft)] text-[var(--color-info-text)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
