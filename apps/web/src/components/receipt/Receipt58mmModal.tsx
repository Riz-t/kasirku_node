import { Printer } from '@phosphor-icons/react';
import {
  formatPurchaseNoteLines,
  formatReceiptLines,
  type PurchaseNoteData,
  type SalesReceiptData,
} from '@kasirku/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface Receipt58mmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  receipt?: SalesReceiptData | null;
  purchaseNote?: PurchaseNoteData | null;
  closeLabel?: string;
  extraPrintAction?: React.ReactNode;
}

export function Receipt58mmModal({
  open,
  onOpenChange,
  title = 'Preview Struk Thermal 58mm',
  receipt,
  purchaseNote,
  closeLabel = 'Tutup',
  extraPrintAction,
}: Receipt58mmModalProps) {
  const lines = receipt
    ? formatReceiptLines(receipt)
    : purchaseNote
      ? formatPurchaseNoteLines(purchaseNote)
      : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Lebar cetak 58mm (32 karakter monospace per baris).</DialogDescription>
        </DialogHeader>

        <div className="flex justify-center rounded-md border border-[var(--color-border)] bg-slate-100 p-4">
          <pre className="receipt-58mm-print w-[264px] overflow-x-auto rounded border border-dashed border-slate-300 bg-white p-3 font-mono text-[11px] leading-[1.3] text-black tabular-nums shadow-sm">
            {lines.join('\n')}
          </pre>
        </div>

        <div className="mt-2 flex flex-col gap-2">
          {extraPrintAction}
          <Button onClick={() => window.print()} variant={extraPrintAction ? 'outline' : 'default'}>
            <Printer size={16} weight="bold" aria-hidden="true" />
            Cetak Browser (58mm)
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {closeLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
