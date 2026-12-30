/**
 * Enregistrement sécurisé du Service Worker Smart Orga (/sw.js).
 * Compatible Vite dev, Express production et Vercel.
 */
export interface ServiceWorkerRegistrationResult {
  supported: boolean;
  registration: ServiceWorkerRegistration | null;
}

export function registerSmartOrgaServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  // Enregistrement uniquement sur contexte sécurisé (HTTPS ou localhost)
  const isLocalhost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '[::1]';
  if (window.location.protocol !== 'https:' && !isLocalhost) {
    return;
  }

  const doRegister = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        // Vérifier périodiquement s'il existe une nouvelle version du SW
        registration.addEventListener('updatefound', () => {
          const installingWorker = registration.installing;
          if (!installingWorker) return;
          installingWorker.addEventListener('statechange', () => {
            if (
              installingWorker.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              // Active la nouvelle version proprement dès qu'elle est prête
              installingWorker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      })
      .catch(() => {
        // Ignorer proprement dans les contextes sandboxés qui bloquent les SW
      });
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

export async function getActiveServiceWorkerRegistration(): Promise<ServiceWorkerRegistrationResult> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return { supported: false, registration: null };
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration('/');
    return { supported: true, registration: registration ?? null };
  } catch {
    return { supported: true, registration: null };
  }
}
