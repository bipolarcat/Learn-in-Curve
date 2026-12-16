"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  isStandaloneDisplay,
  pwaPlatformFromUserAgent,
  readHomePromptDismissed,
  writeHomePromptDismissed,
  type PwaPlatform,
} from "@/lib/v4/pwa";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type PwaInstallValue = {
  ready: boolean;
  dismissed: boolean;
  standalone: boolean;
  canNativeInstall: boolean;
  platform: PwaPlatform;
  dismiss: () => void;
  install: () => Promise<void>;
};

const PwaInstallContext = createContext<PwaInstallValue | null>(null);

let captured: BeforeInstallPromptEvent | null = null;
let installed = false;
const subscribers = new Set<() => void>();

function bindPwaListeners() {
  if (typeof window === "undefined") return;
  const host = window as Window & { __licPwaBound?: boolean };
  if (host.__licPwaBound) return;
  host.__licPwaBound = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    captured = event as BeforeInstallPromptEvent;
    subscribers.forEach((notify) => notify());
  });

  window.addEventListener("appinstalled", () => {
    captured = null;
    installed = true;
    writeHomePromptDismissed();
    subscribers.forEach((notify) => notify());
  });
}

let swStarted = false;

function registerOfflineShell() {
  if (swStarted || typeof navigator === "undefined") return;
  if (!("serviceWorker" in navigator)) return;
  swStarted = true;
  void navigator.serviceWorker.register("/sw.js").catch(() => {
    swStarted = false;
  });
}

export function PwaInstallProvider({ children }: { children: React.ReactNode }) {
  bindPwaListeners();

  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [canNativeInstall, setCanNativeInstall] = useState(false);
  const [platform, setPlatform] = useState<PwaPlatform>("other");

  useEffect(() => {
    const inApp = isStandaloneDisplay() || installed;
    if (inApp) writeHomePromptDismissed();
    setStandalone(isStandaloneDisplay());
    setDismissed(inApp || readHomePromptDismissed());
    setPlatform(
      pwaPlatformFromUserAgent(
        navigator.userAgent,
        navigator.maxTouchPoints,
        navigator.platform,
      ),
    );
    setCanNativeInstall(Boolean(captured));
    setReady(true);
    registerOfflineShell();

    const notify = () => {
      setCanNativeInstall(Boolean(captured));
      if (installed) {
        writeHomePromptDismissed();
        setDismissed(true);
      }
    };
    subscribers.add(notify);
    return () => {
      subscribers.delete(notify);
    };
  }, []);

  const dismiss = useCallback(() => {
    writeHomePromptDismissed();
    setDismissed(true);
  }, []);

  const install = useCallback(async () => {
    const event = captured;
    if (!event) return;
    await event.prompt();
    const choice = await event.userChoice;
    captured = null;
    setCanNativeInstall(false);
    if (choice.outcome === "accepted") {
      writeHomePromptDismissed();
      setDismissed(true);
    }
  }, []);

  return (
    <PwaInstallContext.Provider
      value={{
        ready,
        dismissed,
        standalone,
        canNativeInstall,
        platform,
        dismiss,
        install,
      }}
    >
      {children}
    </PwaInstallContext.Provider>
  );
}

export function usePwaInstall(): PwaInstallValue {
  const value = useContext(PwaInstallContext);
  if (!value) {
    throw new Error("usePwaInstall must be used inside PwaInstallProvider");
  }
  return value;
}
