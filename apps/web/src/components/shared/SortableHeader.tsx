import { CaretDown, CaretUp, CaretUpDown } from '@phosphor-icons/react';
import { cn } from '@/lib/cn';

export interface SortableHeaderProps {
  label: string;
  field: string;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  onSort: (field: string) => void;
  align?: 'left' | 'right';
}

export function SortableHeader({
  label,
  field,
  sortBy,
  sortDir,
  onSort,
  align = 'left',
}: SortableHeaderProps) {
  const isActive = sortBy === field;

  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1 rounded py-0.5 uppercase transition-colors hover:text-[var(--color-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]',
        align === 'right' ? 'ml-auto flex-row-reverse' : '',
        isActive ? 'text-[var(--color-foreground)]' : '',
      )}
      aria-label={`Urutkan berdasarkan ${label}`}
    >
      <span>{label}</span>
      {isActive ? (
        sortDir === 'asc' ? (
          <CaretUp size={13} weight="bold" aria-hidden="true" />
        ) : (
          <CaretDown size={13} weight="bold" aria-hidden="true" />
        )
      ) : (
        <CaretUpDown size={13} aria-hidden="true" />
      )}
    </button>
  );
}
