import { useEffect } from 'react';

const SPLASH_ELEMENT_ID = 'smartorga-pwa-splash';
const SPLASH_SESSION_KEY = 'smartorga_splash_shown';
const MIN_DISPLAY_MS = 950;
const FADE_DURATION_MS = 450;

declare global {
  interface Window {
    __smartOrgaSplashStart?: number;
    __smartOrgaSplashDismissed?: boolean;
  }
}

/**
 * Pilote la disparition fluide du Splash Screen HTML affiché uniquement au
 * démarrage de la PWA installée (mode standalone). Ne fait rien sur navigateur
 * classique ou Desktop.
 */
export function usePWASplashDismiss(isAppReady: boolean): void {
  useEffect(() => {
    if (!isAppReady || typeof window === 'undefined') return;
    const splashEl = document.getElementById(SPLASH_ELEMENT_ID);
    if (!splashEl || !splashEl.classList.contains('is-visible')) return;
    if (window.__smartOrgaSplashDismissed) return;

    const startTime = window.__smartOrgaSplashStart ?? Date.now();
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, MIN_DISPLAY_MS - elapsed);

    let removeTimer: number | undefined;
    const hideTimer = window.setTimeout(() => {
      if (window.__smartOrgaSplashDismissed) return;
      window.__smartOrgaSplashDismissed = true;
      try {
        window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
      } catch {
        // Ignorer si sessionStorage est indisponible
      }
      splashEl.classList.add('is-hiding');
      removeTimer = window.setTimeout(() => {
        splashEl.classList.remove('is-visible', 'is-hiding');
        splashEl.remove();
      }, FADE_DURATION_MS);
    }, remaining);

    return () => {
      window.clearTimeout(hideTimer);
      if (removeTimer !== undefined) {
        window.clearTimeout(removeTimer);
      }
    };
  }, [isAppReady]);
}
