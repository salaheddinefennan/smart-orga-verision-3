import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __smartOrgaDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

const DISMISS_STORAGE_KEY = 'smartorga_pwa_invite_dismissed_at';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true ||
    document.referrer.startsWith('android-app://')
  );
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isClassicIOS = /iPhone|iPad|iPod/i.test(ua);
  // iPadOS 13+ s'identifie parfois comme Macintosh avec écran tactile
  const isIPadOS =
    window.navigator.platform === 'MacIntel' &&
    window.navigator.maxTouchPoints > 1;
  return isClassicIOS || isIPadOS;
}

function detectAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  return /Android/i.test(window.navigator.userAgent);
}

function detectIsSafariOnIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  return detectIOS() && /Safari/i.test(ua) && !isOtherBrowser;
}

function readIsDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? window.__smartOrgaDeferredPrompt ?? null : null
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(detectStandalone);
  const [isIOS, setIsIOS] = useState<boolean>(detectIOS);
  const [isAndroid, setIsAndroid] = useState<boolean>(detectAndroid);
  const [isIOSSafari, setIsIOSSafari] = useState<boolean>(detectIsSafariOnIOS);
  const [isDismissed, setIsDismissed] = useState<boolean>(readIsDismissed);

  useEffect(() => {
    setIsInstalled(detectStandalone());
    setIsIOS(detectIOS());
    setIsAndroid(detectAndroid());
    setIsIOSSafari(detectIsSafariOnIOS());

    const displayMedia = window.matchMedia('(display-mode: standalone)');
    const handleDisplayChange = (event: MediaQueryListEvent) => {
      if (event.matches) setIsInstalled(true);
    };

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const bipEvent = event as BeforeInstallPromptEvent;
      window.__smartOrgaDeferredPrompt = bipEvent;
      setDeferredPrompt(bipEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      window.__smartOrgaDeferredPrompt = null;
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    displayMedia.addEventListener?.('change', handleDisplayChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      displayMedia.removeEventListener?.('change', handleDisplayChange);
    };
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = deferredPrompt ?? window.__smartOrgaDeferredPrompt ?? null;
    if (!promptEvent) return 'unavailable';
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
        window.__smartOrgaDeferredPrompt = null;
      }
      return outcome;
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt]);

  const dismissBanner = useCallback(() => {
    setIsDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignorer si le stockage local est bloqué
    }
  }, []);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isAndroid,
    isIOSSafari,
    isDismissed,
    install,
    dismissBanner,
  };
}
