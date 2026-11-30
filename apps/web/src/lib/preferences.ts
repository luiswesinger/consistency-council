import { useCallback, useEffect, useState } from "react";

export const ADVANCED_MODE_STORAGE_KEY = "coherence.advancedMode";
const ADVANCED_MODE_EVENT = "coherence:advanced-mode-change";

export function readAdvancedMode(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem(ADVANCED_MODE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeAdvancedMode(enabled: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    if (enabled) {
      window.localStorage.setItem(ADVANCED_MODE_STORAGE_KEY, "1");
    } else {
      window.localStorage.removeItem(ADVANCED_MODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
  try {
    window.dispatchEvent(new Event(ADVANCED_MODE_EVENT));
  } catch {
    // Ignore event dispatch failures in restricted contexts.
  }
}

export function useAdvancedMode(initialOverride?: boolean | undefined): {
  enabled: boolean;
  setAdvancedMode: (next: boolean) => void;
} {
  const [stored, setStored] = useState<boolean>(() => readAdvancedMode());

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const sync = () => {
      setStored(readAdvancedMode());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === ADVANCED_MODE_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener(ADVANCED_MODE_EVENT, sync);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(ADVANCED_MODE_EVENT, sync);
    };
  }, []);

  const setAdvancedMode = useCallback((next: boolean) => {
    writeAdvancedMode(next);
    setStored(next);
  }, []);

  return {
    enabled: initialOverride !== undefined ? initialOverride : stored,
    setAdvancedMode,
  };
}
