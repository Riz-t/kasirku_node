import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import type { ProductLookupResponse } from '@kasirku/shared';
import { apiFetch } from '@/lib/api';
import { playScanBeep } from '@/lib/cameraAudio';
import { createHidBurstDetector } from '@/lib/hidBurstDetector';

type ScanHandler = (code: string) => void;

interface RegisteredHandler {
  id: number;
  priority: number;
  handler: ScanHandler;
}

interface HidContextValue {
  register: (priority: number, handler: ScanHandler) => () => void;
  setSuppressed: (suppressed: boolean) => void;
}

const HidScannerContext = React.createContext<HidContextValue | null>(null);

export function HidScannerProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const handlersRef = React.useRef<RegisteredHandler[]>([]);
  const nextIdRef = React.useRef(1);
  const suppressedRef = React.useRef(false);
  const snapshotValueRef = React.useRef<{ el: HTMLInputElement | HTMLTextAreaElement; value: string } | null>(null);

  const register = React.useCallback((priority: number, handler: ScanHandler) => {
    const id = nextIdRef.current++;
    handlersRef.current = [...handlersRef.current, { id, priority, handler }].sort(
      (a, b) => b.priority - a.priority,
    );
    return () => {
      handlersRef.current = handlersRef.current.filter((h) => h.id !== id);
    };
  }, []);

  const setSuppressed = React.useCallback((suppressed: boolean) => {
    suppressedRef.current = suppressed;
  }, []);

  const handleGlobalDefaultScan = React.useCallback(
    async (code: string) => {
      try {
        const res = await apiFetch<ProductLookupResponse>(
          `/api/v1/products/lookup?code=${encodeURIComponent(code)}&includeZeroStock=true`,
        );
        if (res.matchType === 'BARCODE' || res.matchType === 'KODE_HARGA_SINGLE') {
          const product = res.items[0];
          if (product) {
            playScanBeep('success');
            navigate(`/products?edit=${product.id}`);
            toast.info(`Membuka edit produk "${product.name}".`);
          }
        } else if (res.matchType === 'KODE_HARGA_MULTIPLE') {
          playScanBeep('success');
          navigate(`/products?search=${encodeURIComponent(code)}`);
          toast.info(`Ditemukan ${res.items.length} produk dengan kode "${code}".`);
        } else {
          playScanBeep('error');
          toast.warning(`Produk dengan kode "${code}" tidak ditemukan.`);
        }
      } catch {
        toast.error('Gagal memproses scan barcode.');
      }
    },
    [navigate],
  );

  React.useEffect(() => {
    const detector = createHidBurstDetector();

    const onKeyDown = (event: KeyboardEvent) => {
      if (suppressedRef.current) {
        detector.reset();
        return;
      }

      const active = document.activeElement;
      const isTextField =
        active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;

      const hasModifier = event.ctrlKey || event.altKey || event.metaKey;
      const result = detector.handleKey(event.key, performance.now(), hasModifier);

      // Simpan nilai awal input saat karakter pertama scanner mulai masuk
      if (isTextField && !result.isBurstActive && event.key.length === 1 && !hasModifier) {
        snapshotValueRef.current = { el: active, value: active.value };
      }

      if (result.matchedCode) {
        event.preventDefault();
        event.stopPropagation();

        // Jika scanner mengetik ke input yang bukan target, kembalikan nilainya agar tidak kotor
        if (
          isTextField &&
          snapshotValueRef.current &&
          snapshotValueRef.current.el === active &&
          active.dataset.hidTarget !== 'true'
        ) {
          const nativeSetter = Object.getOwnPropertyDescriptor(
            active instanceof HTMLTextAreaElement
              ? HTMLTextAreaElement.prototype
              : HTMLInputElement.prototype,
            'value',
          )?.set;
          if (nativeSetter) {
            nativeSetter.call(active, snapshotValueRef.current.value);
            active.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
        snapshotValueRef.current = null;

        const top = handlersRef.current[0];
        if (top) {
          top.handler(result.matchedCode);
        } else {
          void handleGlobalDefaultScan(result.matchedCode);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true });
    };
  }, [handleGlobalDefaultScan]);

  const value = React.useMemo<HidContextValue>(
    () => ({ register, setSuppressed }),
    [register, setSuppressed],
  );

  return <HidScannerContext.Provider value={value}>{children}</HidScannerContext.Provider>;
}

export function useHidScannerHandler(
  handler: ScanHandler,
  priority = 10,
  enabled = true,
): void {
  const ctx = React.useContext(HidScannerContext);
  const handlerRef = React.useRef(handler);
  handlerRef.current = handler;

  React.useEffect(() => {
    if (!ctx || !enabled) return;
    return ctx.register(priority, (code) => handlerRef.current(code));
  }, [ctx, priority, enabled]);
}
