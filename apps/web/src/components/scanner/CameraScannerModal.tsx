import * as React from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Camera, WarningCircle } from '@phosphor-icons/react';
import { CAMERA_POS_COOLDOWN_MS } from '@kasirku/shared';
import { playScanBeep } from '@/lib/cameraAudio';
import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const CAMERA_STORAGE_KEY = 'kasirku_camera_device_id';

export interface CameraScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * 'continuous' (POS): kamera tetap terbuka setelah scan berhasil dengan cooldown anti-duplikat, flash, beep, dan counter sesi.
   * 'single' (Form Produk / Pembelian): kamera otomatis menutup setelah 1 kode berhasil terbaca.
   */
  mode?: 'continuous' | 'single';
  title?: string;
  onScan: (code: string) => void;
}

export function CameraScannerModal({
  open,
  onOpenChange,
  mode = 'single',
  title = mode === 'continuous' ? 'Scanner Kamera (Mode Kasir Berkelanjutan)' : 'Scanner Kamera',
  onScan,
}: CameraScannerModalProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const controlsRef = React.useRef<IScannerControls | null>(null);
  const lastCodeTimeRef = React.useRef<Map<string, number>>(new Map());
  const singleDoneRef = React.useRef(false);
  const onScanRef = React.useRef(onScan);
  onScanRef.current = onScan;

  const [devices, setDevices] = React.useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = React.useState<string>(() => {
    try {
      return window.localStorage.getItem(CAMERA_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [error, setError] = React.useState<string | null>(null);
  const [starting, setStarting] = React.useState(false);
  const [flashActive, setFlashActive] = React.useState(false);
  const [scanCount, setScanCount] = React.useState(0);
  const [lastScanned, setLastScanned] = React.useState<string | null>(null);

  const stopStream = React.useCallback(() => {
    if (controlsRef.current) {
      try {
        controlsRef.current.stop();
      } catch {
        // ignore cleanup error
      }
      controlsRef.current = null;
    }
    const videoEl = videoRef.current;
    if (videoEl && videoEl.srcObject) {
      const stream = videoEl.srcObject as MediaStream;
      for (const track of stream.getTracks()) {
        track.stop();
      }
      videoEl.srcObject = null;
    }
  }, []);

  const refreshDevices = React.useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const all = await navigator.mediaDevices.enumerateDevices();
    const videoInputs = all.filter((d) => d.kind === 'videoinput');
    setDevices(videoInputs);
    return videoInputs;
  }, []);

  React.useEffect(() => {
    if (!open) {
      stopStream();
      setError(null);
      setFlashActive(false);
      singleDoneRef.current = false;
      return;
    }

    setScanCount(0);
    setLastScanned(null);
    lastCodeTimeRef.current.clear();
    singleDoneRef.current = false;

    let cancelled = false;

    const start = async () => {
      setError(null);
      setStarting(true);
      stopStream();

      if (!navigator.mediaDevices?.getUserMedia || !videoRef.current) {
        setError('Browser ini tidak mendukung akses kamera atau memerlukan HTTPS/localhost.');
        setStarting(false);
        return;
      }

      try {
        // Minta izin terlebih dahulu agar label kamera (termasuk virtual/eksternal) terisi lengkap
        const probeStream = await navigator.mediaDevices.getUserMedia({
          video: selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId } }
            : { facingMode: 'environment' },
        });
        for (const t of probeStream.getTracks()) t.stop();

        const videoInputs = await refreshDevices();
        if (cancelled) return;

        let activeDeviceId = selectedDeviceId;
        if (activeDeviceId && !videoInputs.some((d) => d.deviceId === activeDeviceId)) {
          activeDeviceId = '';
        }
        if (!activeDeviceId && videoInputs[0]) {
          activeDeviceId = videoInputs[0].deviceId;
          setSelectedDeviceId(activeDeviceId);
        }

        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.UPC_A,
          BarcodeFormat.UPC_E,
          BarcodeFormat.CODE_128,
          BarcodeFormat.CODE_39,
          BarcodeFormat.QR_CODE,
        ]);

        const reader = new BrowserMultiFormatReader(hints);
        const controls = await reader.decodeFromVideoDevice(
          activeDeviceId || undefined,
          videoRef.current,
          (result) => {
            if (!result || cancelled) return;
            const code = result.getText().trim();
            if (!code) return;

            const now = Date.now();
            if (mode === 'single') {
              if (singleDoneRef.current) return;
              singleDoneRef.current = true;
              playScanBeep('success');
              onScanRef.current(code);
              stopStream();
              onOpenChange(false);
              return;
            }

            // Mode 'continuous' (POS): jeda anti-duplikat per kode (1200ms)
            const lastAt = lastCodeTimeRef.current.get(code) ?? 0;
            if (now - lastAt < CAMERA_POS_COOLDOWN_MS) return;
            lastCodeTimeRef.current.set(code, now);

            playScanBeep('success');
            setFlashActive(true);
            setLastScanned(code);
            setScanCount((prev) => prev + 1);
            window.setTimeout(() => setFlashActive(false), 160);
            onScanRef.current(code);
          },
        );

        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : 'Tidak dapat mengakses kamera. Periksa izin browser.';
          setError(message);
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    void start();

    return () => {
      cancelled = true;
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedDeviceId, mode]);

  const handleCameraChange = (nextId: string) => {
    setSelectedDeviceId(nextId);
    try {
      window.localStorage.setItem(CAMERA_STORAGE_KEY, nextId);
    } catch {
      // ignore storage error
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera size={20} weight="bold" aria-hidden="true" />
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription>
            Mendukung EAN-13, EAN-8, UPC, Code 128, Code 39, dan QR Code.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* Pemilih kamera live (termasuk virtual/eksternal) */}
          <div className="flex items-center gap-2">
            <label htmlFor="camera-select" className="shrink-0 text-xs font-medium text-[var(--color-muted-foreground)]">
              Kamera:
            </label>
            <select
              id="camera-select"
              value={selectedDeviceId}
              onChange={(e) => handleCameraChange(e.target.value)}
              disabled={devices.length === 0}
              className="h-9 flex-1 rounded-md border border-[var(--color-input-border)] bg-white px-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
            >
              {devices.length === 0 ? (
                <option value="">Mendeteksi kamera...</option>
              ) : (
                devices.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `Kamera ${idx + 1}`}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Viewfinder */}
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md border border-[var(--color-border)] bg-slate-950">
            <video
              ref={videoRef}
              muted
              playsInline
              className="h-full w-full object-cover"
            />

            {/* Bingkai bidik */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className={cn(
                  'h-40 w-64 rounded-lg border-2 transition-colors',
                  flashActive
                    ? 'border-emerald-300 bg-emerald-400/25 shadow-[0_0_24px_rgba(16,185,129,0.7)]'
                    : 'border-white/75',
                )}
              />
            </div>

            {starting ? (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 text-xs font-medium text-white">
                Mengaktifkan kamera...
              </div>
            ) : null}

            {error ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 p-4 text-center text-xs text-red-200">
                <WarningCircle size={28} weight="bold" aria-hidden="true" />
                <p>{error}</p>
              </div>
            ) : null}
          </div>

          {/* Footer info */}
          <div className="flex items-center justify-between gap-2 text-xs">
            {mode === 'continuous' ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success" className="font-mono tabular-nums">
                  Terpindai sesi ini: {scanCount}
                </Badge>
                {lastScanned ? (
                  <span className="font-mono text-[var(--color-muted-foreground)]">
                    Terakhir: {lastScanned}
                  </span>
                ) : null}
              </div>
            ) : (
              <span className="text-[var(--color-muted-foreground)]">
                Modal akan menutup otomatis setelah scan berhasil.
              </span>
            )}
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Tutup
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
