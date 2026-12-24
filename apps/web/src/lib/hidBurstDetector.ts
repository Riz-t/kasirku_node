import { HID_MAX_INTER_KEY_MS, HID_MIN_LENGTH } from '@kasirku/shared';

export interface HidBurstOptions {
  maxInterKeyMs?: number;
  minLength?: number;
}

export interface HidKeyResult {
  matchedCode: string | null;
  isBurstActive: boolean;
  isBurstStart: boolean;
}

/**
 * Detektor pola keyboard burst scanner fisik HID (USB / dongle 2.4GHz / Bluetooth).
 * Membedakan input scanner cepat (< 50ms antar karakter + Enter, panjang >= 3)
 * dari ketikan manusia normal.
 */
export function createHidBurstDetector(options: HidBurstOptions = {}) {
  const maxInterKeyMs = options.maxInterKeyMs ?? HID_MAX_INTER_KEY_MS;
  const minLength = options.minLength ?? HID_MIN_LENGTH;

  let buffer = '';
  let lastTimestamp = 0;
  let burstDetected = false;

  const reset = () => {
    buffer = '';
    lastTimestamp = 0;
    burstDetected = false;
  };

  const handleKey = (key: string, now: number, hasModifier: boolean): HidKeyResult => {
    if (hasModifier) {
      reset();
      return { matchedCode: null, isBurstActive: false, isBurstStart: false };
    }

    const delta = lastTimestamp > 0 ? now - lastTimestamp : Infinity;

    if (key === 'Enter') {
      const code = buffer.trim();
      const isScan = burstDetected && delta <= maxInterKeyMs * 2 && code.length >= minLength;
      reset();
      return {
        matchedCode: isScan ? code : null,
        isBurstActive: false,
        isBurstStart: false,
      };
    }

    if (key.length !== 1) {
      return { matchedCode: null, isBurstActive: burstDetected, isBurstStart: false };
    }

    let isBurstStart = false;
    if (delta <= maxInterKeyMs) {
      if (!burstDetected && buffer.length >= 1) {
        burstDetected = true;
        isBurstStart = true;
      }
      buffer += key;
    } else {
      buffer = key;
      burstDetected = false;
    }

    lastTimestamp = now;
    return {
      matchedCode: null,
      isBurstActive: burstDetected,
      isBurstStart,
    };
  };

  return { handleKey, reset };
}
