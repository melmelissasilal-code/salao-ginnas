import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type NavigatorWithStandalone = Navigator & { standalone?: boolean };

const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as NavigatorWithStandalone;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
}

function detectPlatform() {
  if (typeof window === 'undefined') {
    return { isIOS: false, isAndroid: false, isInAppBrowser: false };
  }
  const ua = window.navigator.userAgent || '';
  const isIOS =
    /iphone|ipad|ipod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(ua);
  const isInAppBrowser = /instagram|fban|fbav|whatsapp|line|tiktok/i.test(ua);

  return { isIOS, isAndroid, isInAppBrowser };
}

function isBannerDismissed(storageKey: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return false;
    if (raw === 'true') return true;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export interface PwaInstallState {
  isStandalone: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
  canPromptNatively: boolean;
  showBanner: boolean;
  dismissBanner: () => void;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'instructions'>;
}

export function usePwaInstall(storageKey: string = 'ginnas_pwa_dismissed'): PwaInstallState {
  const [{ isIOS, isAndroid, isInAppBrowser }] = useState(() => detectPlatform());
  const [isStandalone, setIsStandalone] = useState<boolean>(() => checkIsStandalone());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = () => {
      const standalone = checkIsStandalone();
      setIsStandalone(standalone);
      if (standalone) {
        setShowBanner(false);
        setDeferredPrompt(null);
      }
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setShowBanner(false);
      setDeferredPrompt(null);
    };

    mediaQuery.addEventListener('change', handleDisplayModeChange);
    window.addEventListener('appinstalled', handleAppInstalled);

    let bannerTimer: number | undefined;
    const standaloneNow = checkIsStandalone();
    const dismissedNow = isBannerDismissed(storageKey);

    if (!standaloneNow && !dismissedNow && isIOS && !isInAppBrowser) {
      bannerTimer = window.setTimeout(() => {
        setShowBanner(true);
      }, 3000);
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const installEvent = event as BeforeInstallPromptEvent;
      setDeferredPrompt(installEvent);

      if (!checkIsStandalone() && !isBannerDismissed(storageKey)) {
        if (bannerTimer !== undefined) {
          window.clearTimeout(bannerTimer);
        }
        bannerTimer = window.setTimeout(() => {
          setShowBanner(true);
        }, 3000);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      if (bannerTimer !== undefined) {
        window.clearTimeout(bannerTimer);
      }
      mediaQuery.removeEventListener('change', handleDisplayModeChange);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, [isIOS, isInAppBrowser, storageKey]);

  const dismissBanner = useCallback(() => {
    try {
      window.localStorage.setItem(storageKey, String(Date.now()));
    } catch {
      // Ignora indisponibilidade de storage em modo privado restrito
    }
    setShowBanner(false);
  }, [storageKey]);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'instructions'> => {
    if (!deferredPrompt) {
      return 'instructions';
    }
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      setShowBanner(false);
      if (outcome === 'accepted') {
        setIsStandalone(true);
      }
      return outcome;
    } catch {
      return 'instructions';
    }
  }, [deferredPrompt]);

  return {
    isStandalone,
    isIOS,
    isAndroid,
    isInAppBrowser,
    canPromptNatively: deferredPrompt !== null,
    showBanner,
    dismissBanner,
    promptInstall,
  };
}
