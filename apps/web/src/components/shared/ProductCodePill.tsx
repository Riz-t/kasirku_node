import { Barcode, Tag } from '@phosphor-icons/react';
import { cn } from '@/lib/cn';

export interface ProductCodePillProps {
  type: 'kode_harga' | 'barcode';
  value: string;
  className?: string;
}

export function ProductCodePill({ type, value, className }: ProductCodePillProps) {
  const isBarcode = type === 'barcode';
  return (
    <span
      title={isBarcode ? `Barcode: ${value}` : `Kode Harga: ${value}`}
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-xs font-medium tabular-nums',
        isBarcode
          ? 'border-[var(--color-barcode-border)] bg-[var(--color-barcode-bg)] text-[var(--color-barcode-text)]'
          : 'border-[var(--color-kode-border)] bg-[var(--color-kode-bg)] text-[var(--color-kode-text)]',
        className,
      )}
    >
      {isBarcode ? (
        <Barcode size={13} weight="bold" aria-hidden="true" />
      ) : (
        <Tag size={13} weight="bold" aria-hidden="true" />
      )}
      <span className="sr-only">{isBarcode ? 'Barcode' : 'Kode Harga'}: </span>
      {value}
    </span>
  );
}
