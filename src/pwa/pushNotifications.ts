/**
 * Architecture prête pour l'ajout futur des notifications Web Push (VAPID).
 *
 * Aucun service payant n'est activé et aucune autorisation n'est demandée
 * automatiquement au visiteur. Ce module fournit uniquement les types,
 * la détection de compatibilité et les fonctions prêtes à être connectées
 * ultérieurement à un backend / table Supabase dédiée (ex: push_subscriptions).
 */

export type PushSupportState =
  | 'unsupported'
  | 'prompt'
  | 'granted'
  | 'denied';

export interface PushSubscriptionPayload {
  endpoint: string;
  expirationTime: number | null;
  keys: {
    p256dh?: string;
    auth?: string;
  };
}

export interface PushNotificationStatus {
  supported: boolean;
  permission: PushSupportState;
  hasActiveSubscription: boolean;
}

export function isPushNotificationSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getPushPermissionState(): PushSupportState {
  if (!isPushNotificationSupported()) return 'unsupported';
  return Notification.permission as PushSupportState;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputBuffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(outputBuffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function getPushNotificationStatus(): Promise<PushNotificationStatus> {
  if (!isPushNotificationSupported()) {
    return {
      supported: false,
      permission: 'unsupported',
      hasActiveSubscription: false,
    };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    return {
      supported: true,
      permission: getPushPermissionState(),
      hasActiveSubscription: Boolean(sub),
    };
  } catch {
    return {
      supported: true,
      permission: getPushPermissionState(),
      hasActiveSubscription: false,
    };
  }
}

/**
 * Future point d'entrée : appelle ce helper uniquement après une action
 * explicite de l'utilisateur et une fois VITE_VAPID_PUBLIC_KEY configurée.
 */
export async function createPushSubscription(
  vapidPublicKey: string
): Promise<PushSubscriptionPayload | null> {
  if (!isPushNotificationSupported() || !vapidPublicKey.trim()) {
    return null;
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return null;
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey.trim()),
  });

  const json = subscription.toJSON();
  return {
    endpoint: subscription.endpoint,
    expirationTime: subscription.expirationTime,
    keys: {
      p256dh: json.keys?.p256dh,
      auth: json.keys?.auth,
    },
  };
}
