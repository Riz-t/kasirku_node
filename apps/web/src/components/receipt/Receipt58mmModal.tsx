import * as React from 'react';
import { GearSix, PlugsConnected, Printer } from '@phosphor-icons/react';
import {
  formatPurchaseNoteLines,
  formatReceiptLines,
  type PurchaseNoteData,
  type SalesReceiptData,
} from '@kasirku/shared';
import { escposManager } from '@/lib/escposPrinter';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PrinterManagerModal } from '@/components/receipt/PrinterManagerModal';

export interface Receipt58mmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  receipt?: SalesReceiptData | null;
  purchaseNote?: PurchaseNoteData | null;
  closeLabel?: string;
}

export function Receipt58mmModal({
  open,
  onOpenChange,
  title = 'Preview Struk Thermal 58mm',
  receipt,
  purchaseNote,
  closeLabel = 'Tutup',
}: Receipt58mmModalProps) {
  const [printerModalOpen, setPrinterModalOpen] = React.useState(false);
  const printerState = React.useSyncExternalStore(
    escposManager.subscribe,
    escposManager.getSnapshot,
    escposManager.getSnapshot,
  );

  const lines = React.useMemo(
    () =>
      receipt
        ? formatReceiptLines(receipt)
        : purchaseNote
          ? formatPurchaseNoteLines(purchaseNote)
          : [],
    [receipt, purchaseNote],
  );

  const handleDirectPrint = () => {
    void escposManager.printWithFallback(lines, () => window.print());
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>Lebar cetak 58mm (32 karakter monospace per baris).</DialogDescription>
          </DialogHeader>

          <div className="flex items-center justify-between rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs">
            <Badge variant={printerState.mode === 'disconnected' ? 'default' : 'success'}>
              {printerState.mode === 'disconnected'
                ? 'Fallback Browser'
                : printerState.deviceLabel ?? printerState.mode.toUpperCase()}
            </Badge>
            <button
              type="button"
              onClick={() => setPrinterModalOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1 font-medium text-[var(--color-info)] hover:underline"
            >
              <GearSix size={13} aria-hidden="true" />
              Atur Printer
            </button>
          </div>

          <div className="flex justify-center rounded-md border border-[var(--color-border)] bg-slate-100 p-4">
            <pre className="receipt-58mm-print w-[264px] overflow-x-auto rounded border border-dashed border-slate-300 bg-white p-3 font-mono text-[11px] leading-[1.3] text-black tabular-nums shadow-sm">
              {lines.join('\n')}
            </pre>
          </div>

          <div className="mt-2 flex flex-col gap-2">
            <Button onClick={handleDirectPrint}>
              <PlugsConnected size={16} weight="bold" aria-hidden="true" />
              Cetak Langsung (ESC/POS)
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer size={16} aria-hidden="true" />
              Cetak Browser (58mm)
            </Button>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {closeLabel}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <PrinterManagerModal open={printerModalOpen} onOpenChange={setPrinterModalOpen} />
    </>
  );
}
