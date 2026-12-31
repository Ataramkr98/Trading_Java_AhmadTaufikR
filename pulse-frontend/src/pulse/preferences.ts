import { useSyncExternalStore } from "react";

export interface PulsePreferences {
  reducedMotion: boolean;
  hideBalances: boolean;
  deviceConfirmation: boolean;
  priceAlerts: boolean;
}

const STORAGE_KEY = "pulse.preferences.v1";
const defaults: PulsePreferences = {
  reducedMotion: false,
  hideBalances: false,
  deviceConfirmation: true,
  priceAlerts: false,
};

function read(): PulsePreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaults };
    const parsed = JSON.parse(raw) as Partial<PulsePreferences>;
    return {
      reducedMotion: typeof parsed.reducedMotion === "boolean" ? parsed.reducedMotion : defaults.reducedMotion,
      hideBalances: typeof parsed.hideBalances === "boolean" ? parsed.hideBalances : defaults.hideBalances,
      deviceConfirmation: typeof parsed.deviceConfirmation === "boolean" ? parsed.deviceConfirmation : defaults.deviceConfirmation,
      priceAlerts: typeof parsed.priceAlerts === "boolean" ? parsed.priceAlerts : defaults.priceAlerts,
    };
  } catch {
    return { ...defaults };
  }
}

let current: PulsePreferences = read();
const listeners = new Set<() => void>();

export function getPreferences(): PulsePreferences {
  return current;
}

export function updatePreferences(patch: Partial<PulsePreferences>): void {
  current = { ...current, ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage can be blocked in private mode; the in-memory value still applies for this session.
  }
  listeners.forEach((listener) => listener());
}

export function usePreferences(): PulsePreferences {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => current,
    () => current,
  );
}
