import { toast } from 'sonner';

// Deklarasi minimal WebSerial & WebUSB agar strict TypeScript lulus tanpa paket @types tambahan
interface MinimalSerialPort {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  writable: WritableStream<Uint8Array> | null;
}

interface MinimalUsbEndpoint {
  endpointNumber: number;
  direction: 'in' | 'out';
  type: string;
}

interface MinimalUsbDevice {
  productName?: string;
  configuration: {
    interfaces: Array<{
      interfaceNumber: number;
      alternate: { endpoints: MinimalUsbEndpoint[] };
    }>;
  } | null;
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(config: number): Promise<void>;
  claimInterface(interfaceNumber: number): Promise<void>;
  transferOut(endpointNumber: number, data: BufferSource): Promise<unknown>;
}

type NavigatorWithHardware = Navigator & {
  serial?: {
    requestPort(): Promise<MinimalSerialPort>;
  };
  usb?: {
    requestDevice(options: { filters: Array<Record<string, unknown>> }): Promise<MinimalUsbDevice>;
  };
};

export type PrinterConnectionMode = 'disconnected' | 'serial' | 'usb';

export interface PrinterState {
  mode: PrinterConnectionMode;
  deviceLabel: string | null;
}

export interface PrinterCapabilities {
  serial: boolean;
  usb: boolean;
  secureContext: boolean;
}

function toAsciiByteSafe(text: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      bytes.push(code);
    } else if (code === 0x0a) {
      bytes.push(0x0a);
    } else {
      bytes.push(0x3f); // '?' fallback untuk karakter non-ASCII
    }
  }
  return bytes;
}

export function buildEscPosBytes(
  lines: string[],
  options: { boldFirstLine?: boolean; cut?: boolean; feedLines?: number } = {},
): Uint8Array {
  const { boldFirstLine = true, cut = true, feedLines = 3 } = options;
  const out: number[] = [];

  // ESC @ — Initialize printer
  out.push(0x1b, 0x40);

  lines.forEach((line, idx) => {
    if (boldFirstLine && idx === 0) {
      out.push(0x1b, 0x45, 0x01); // Bold ON
      out.push(...toAsciiByteSafe(line), 0x0a);
      out.push(0x1b, 0x45, 0x00); // Bold OFF
    } else {
      out.push(...toAsciiByteSafe(line), 0x0a);
    }
  });

  for (let i = 0; i < feedLines; i++) {
    out.push(0x0a);
  }

  if (cut) {
    // GS V 66 0 — Feed & partial cut
    out.push(0x1d, 0x56, 0x42, 0x00);
  }

  return new Uint8Array(out);
}

class EscPosPrinterManager {
  private serialPort: MinimalSerialPort | null = null;
  private usbDevice: MinimalUsbDevice | null = null;
  private usbInterfaceNumber = 0;
  private usbEndpointOut = 1;
  private state: PrinterState = { mode: 'disconnected', deviceLabel: null };
  private listeners = new Set<() => void>();

  private emit() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): PrinterState => this.state;

  getCapabilities(): PrinterCapabilities {
    if (typeof window === 'undefined') {
      return { serial: false, usb: false, secureContext: false };
    }
    const nav = navigator as NavigatorWithHardware;
    return {
      serial: Boolean(nav.serial),
      usb: Boolean(nav.usb),
      secureContext: Boolean(window.isSecureContext),
    };
  }

  async connectSerial(baudRate = 9600): Promise<void> {
    const nav = navigator as NavigatorWithHardware;
    if (!nav.serial) {
      throw new Error('Browser ini tidak mendukung WebSerial API (gunakan Chrome/Edge).');
    }
    await this.disconnect();
    const port = await nav.serial.requestPort();
    await port.open({ baudRate });
    this.serialPort = port;
    this.state = { mode: 'serial', deviceLabel: `WebSerial (${baudRate} baud)` };
    this.emit();
  }

  async connectUsb(): Promise<void> {
    const nav = navigator as NavigatorWithHardware;
    if (!nav.usb) {
      throw new Error('Browser ini tidak mendukung WebUSB API (gunakan Chrome/Edge).');
    }
    await this.disconnect();
    const device = await nav.usb.requestDevice({ filters: [] });
    await device.open();
    if (!device.configuration) {
      await device.selectConfiguration(1);
    }

    const iface = device.configuration?.interfaces.find((i) =>
      i.alternate.endpoints.some((e) => e.direction === 'out'),
    );
    if (!iface) {
      await device.close();
      throw new Error('Endpoint OUT printer USB tidak ditemukan.');
    }
    const endpoint = iface.alternate.endpoints.find((e) => e.direction === 'out')!;
    await device.claimInterface(iface.interfaceNumber);

    this.usbDevice = device;
    this.usbInterfaceNumber = iface.interfaceNumber;
    this.usbEndpointOut = endpoint.endpointNumber;
    this.state = {
      mode: 'usb',
      deviceLabel: device.productName ? `WebUSB: ${device.productName}` : 'Printer Thermal WebUSB',
    };
    this.emit();
  }

  async disconnect(): Promise<void> {
    try {
      if (this.serialPort) {
        await this.serialPort.close();
      }
    } catch {
      // Abaikan error saat menutup port yang sudah terlepas
    }
    try {
      if (this.usbDevice) {
        await this.usbDevice.close();
      }
    } catch {
      // Abaikan error saat menutup USB yang sudah terlepas
    }
    this.serialPort = null;
    this.usbDevice = null;
    this.state = { mode: 'disconnected', deviceLabel: null };
    this.emit();
  }

  async printLines(lines: string[]): Promise<void> {
    const bytes = buildEscPosBytes(lines);

    if (this.state.mode === 'serial' && this.serialPort?.writable) {
      const writer = this.serialPort.writable.getWriter();
      try {
        await writer.write(bytes);
      } finally {
        writer.releaseLock();
      }
      return;
    }

    if (this.state.mode === 'usb' && this.usbDevice) {
      // Copy ke ArrayBuffer murni agar cocok dengan BufferSource strict TS
      const buf = new Uint8Array(bytes.byteLength);
      buf.set(bytes);
      await this.usbDevice.transferOut(this.usbEndpointOut, buf);
      return;
    }

    throw new Error('Printer ESC/POS belum terhubung.');
  }

  async printTestPage(storeName = 'KasirKu'): Promise<void> {
    const lines = [
      storeName,
      '--------------------------------',
      'UJI CETAK THERMAL 58MM',
      `Mode: ${this.state.mode.toUpperCase()}`,
      `USB IF/EP: ${this.usbInterfaceNumber}/${this.usbEndpointOut}`,
      'Lebar: 32 karakter monospace',
      '12345678901234567890123456789012',
      '--------------------------------',
      'Status: SIAP OPERASIONAL',
    ];
    await this.printLines(lines);
  }

  async printWithFallback(lines: string[], fallbackBrowserPrint: () => void): Promise<void> {
    if (this.state.mode === 'disconnected') {
      toast.info('Printer ESC/POS belum terhubung — beralih ke cetak browser 58mm.');
      fallbackBrowserPrint();
      return;
    }

    try {
      await this.printLines(lines);
      toast.success('Struk berhasil dikirim ke printer thermal 58mm.');
    } catch (err) {
      toast.warning(
        `Gagal cetak langsung (${err instanceof Error ? err.message : 'error'}). Membuka fallback cetak browser.`,
      );
      fallbackBrowserPrint();
    }
  }
}

export const escposManager = new EscPosPrinterManager();
