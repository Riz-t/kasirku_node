import * as React from 'react';
import { MagnifyingGlass, X } from '@phosphor-icons/react';
import { cn } from '@/lib/cn';
import { Input } from '@/components/ui/input';

export interface SearchWithDropdownProps<T> {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  items: T[];
  isLoading?: boolean;
  getKey: (item: T) => string | number;
  renderItem: (item: T, active: boolean) => React.ReactNode;
  onSelectItem: (item: T) => void;
  emptyText?: string;
  className?: string;
}

export function SearchWithDropdown<T>({
  value,
  onChange,
  placeholder = 'Cari...',
  ariaLabel = 'Cari data',
  items,
  isLoading = false,
  getKey,
  renderItem,
  onSelectItem,
  emptyText = 'Tidak ada hasil cepat.',
  className,
}: SearchWithDropdownProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setActiveIndex(-1);
  }, [items, value]);

  React.useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const showDropdown = open && value.trim().length > 0;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || items.length === 0) {
      if (e.key === 'Escape') setOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const chosen = items[activeIndex];
      if (chosen) {
        onSelectItem(chosen);
        setOpen(false);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={cn('relative flex-1', className)}>
      <MagnifyingGlass
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
      <Input
        value={value}
        aria-label={ariaLabel}
        placeholder={placeholder}
        className="pl-9 pr-9"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
      />
      {value ? (
        <button
          type="button"
          aria-label="Hapus pencarian"
          onClick={() => {
            onChange('');
            setOpen(false);
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-slate-400 hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
        >
          <X size={14} aria-hidden="true" />
        </button>
      ) : null}

      {showDropdown ? (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 max-h-72 overflow-y-auto rounded-md border border-[var(--color-border)] bg-white p-1 shadow-lg"
        >
          {isLoading ? (
            <div className="px-3 py-2.5 text-xs text-[var(--color-muted-foreground)]">
              Mencari...
            </div>
          ) : items.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[var(--color-muted-foreground)]">
              {emptyText}
            </div>
          ) : (
            items.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={getKey(item)}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectItem(item);
                    setOpen(false);
                  }}
                  className={cn(
                    'w-full cursor-pointer rounded px-2.5 py-2 text-left text-sm transition-colors',
                    active ? 'bg-[var(--color-primary-soft)]' : 'hover:bg-slate-50',
                  )}
                >
                  {renderItem(item, active)}
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
