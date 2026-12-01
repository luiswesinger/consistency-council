import { useCallback, useEffect, useRef, useState } from "react";

export const ADVANCED_MODE_STORAGE_KEY = "coherence.advancedMode";
const ADVANCED_MODE_EVENT = "coherence:advanced-mode-change";

export const HELP_HINTS_STORAGE_KEY = "coherence.helpHints";
const HELP_HINTS_EVENT = "coherence:help-hints-change";

export const SYSTEM_GUIDE_OPEN_EVENT = "coherence:open-system-guide";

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

export function readHelpHints(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  try {
    return window.localStorage.getItem(HELP_HINTS_STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

export function writeHelpHints(enabled: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    if (enabled) {
      window.localStorage.removeItem(HELP_HINTS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(HELP_HINTS_STORAGE_KEY, "0");
    }
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
  try {
    window.dispatchEvent(new Event(HELP_HINTS_EVENT));
  } catch {
    // Ignore event dispatch failures in restricted contexts.
  }
}

export function useHelpHints(initialOverride?: boolean | undefined): {
  enabled: boolean;
  setHelpHints: (next: boolean) => void;
} {
  const [stored, setStored] = useState<boolean>(() => readHelpHints());

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const sync = () => {
      setStored(readHelpHints());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === HELP_HINTS_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener(HELP_HINTS_EVENT, sync);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(HELP_HINTS_EVENT, sync);
    };
  }, []);

  const setHelpHints = useCallback((next: boolean) => {
    writeHelpHints(next);
    setStored(next);
  }, []);

  return {
    enabled: initialOverride !== undefined ? initialOverride : stored,
    setHelpHints,
  };
}

export function openSystemGuide(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.dispatchEvent(new Event(SYSTEM_GUIDE_OPEN_EVENT));
  } catch {
    // Ignore event dispatch failures in restricted contexts.
  }
}

export function useSystemGuideTrigger(onOpen: () => void): void {
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const handler = () => {
      onOpenRef.current();
    };
    window.addEventListener(SYSTEM_GUIDE_OPEN_EVENT, handler);
    return () => {
      window.removeEventListener(SYSTEM_GUIDE_OPEN_EVENT, handler);
    };
  }, []);
}
