import * as React from 'react';
import { PlugsConnected, Printer, Usb } from '@phosphor-icons/react';
import { toast } from 'sonner';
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

export interface PrinterManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PrinterManagerModal({ open, onOpenChange }: PrinterManagerModalProps) {
  const state = React.useSyncExternalStore(
    escposManager.subscribe,
    escposManager.getSnapshot,
    escposManager.getSnapshot,
  );
  const capabilities = escposManager.getCapabilities();
  const [busy, setBusy] = React.useState(false);

  const runAction = async (fn: () => Promise<void>, successMsg: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(successMsg);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Operasi printer gagal.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer size={20} weight="bold" aria-hidden="true" />
            Printer Thermal 58mm (ESC/POS)
          </DialogTitle>
          <DialogDescription>
            Cetak langsung via WebSerial atau WebUSB dengan fallback otomatis ke cetak browser.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[var(--color-muted-foreground)]">Status Koneksi</span>
              <Badge variant={state.mode === 'disconnected' ? 'default' : 'success'}>
                {state.mode === 'disconnected'
                  ? 'Fallback Browser'
                  : state.deviceLabel ?? state.mode.toUpperCase()}
              </Badge>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              <Badge variant={capabilities.secureContext ? 'success' : 'warning'}>
                Secure Context: {capabilities.secureContext ? 'Ya' : 'Tidak'}
              </Badge>
              <Badge variant={capabilities.serial ? 'info' : 'default'}>
                WebSerial: {capabilities.serial ? 'Tersedia' : 'Tidak'}
              </Badge>
              <Badge variant={capabilities.usb ? 'info' : 'default'}>
                WebUSB: {capabilities.usb ? 'Tersedia' : 'Tidak'}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              variant="outline"
              disabled={busy || !capabilities.serial}
              onClick={() =>
                runAction(() => escposManager.connectSerial(9600), 'Printer WebSerial terhubung!')
              }
            >
              <PlugsConnected size={16} aria-hidden="true" />
              WebSerial
            </Button>
            <Button
              variant="outline"
              disabled={busy || !capabilities.usb}
              onClick={() =>
                runAction(() => escposManager.connectUsb(), 'Printer WebUSB terhubung!')
              }
            >
              <Usb size={16} aria-hidden="true" />
              WebUSB
            </Button>
          </div>

          {state.mode !== 'disconnected' ? (
            <div className="flex gap-2">
              <Button
                className="flex-1"
                disabled={busy}
                onClick={() =>
                  runAction(() => escposManager.printTestPage(), 'Halaman uji berhasil dikirim.')
                }
              >
                Uji Cetak 58mm
              </Button>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() =>
                  runAction(() => escposManager.disconnect(), 'Koneksi printer diputus.')
                }
              >
                Putuskan
              </Button>
            </div>
          ) : (
            <p className="text-xs text-[var(--color-muted-foreground)]">
              Tip: WebSerial/WebUSB didukung di Chrome/Edge pada <code className="font-mono">localhost</code> atau <code className="font-mono">HTTPS</code>. Tanpa pairing, aplikasi otomatis memakai fallback <code className="font-mono">window.print()</code> 58mm.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
