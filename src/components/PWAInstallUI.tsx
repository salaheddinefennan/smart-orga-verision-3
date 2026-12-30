import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../pwa/useOnlineStatus';
import { usePWAInstall } from '../pwa/usePWAInstall';

interface PWAInstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  isIOS: boolean;
  isIOSSafari: boolean;
  isAndroid: boolean;
  isInstallable: boolean;
  onInstallNative: () => void;
}

function PWAInstallGuideModal({
  isOpen,
  onClose,
  isIOS,
  isIOSSafari,
  isAndroid,
  isInstallable,
  onInstallNative,
}: PWAInstallGuideModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-slate-100 overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête avec logo officiel Smart Orga */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src="/pwa-192x192.png"
                alt="Smart Orga"
                className="w-10 h-10 object-contain"
              />
            </div>
            <div className="min-w-0">
              <h2
                id="pwa-install-title"
                className="font-display font-bold text-base text-slate-900 leading-tight"
              >
                Installer Smart Orga
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Accès rapide comme une application native
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenu adapté à la plateforme */}
        <div className="px-5 py-4 space-y-4">
          {isInstallable ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-600 leading-relaxed">
                Ajoutez <strong>Smart Orga</strong> sur votre écran d&apos;accueil pour ouvrir vos
                voyages organisés en plein écran, plus rapidement.
              </p>
              <button
                type="button"
                onClick={onInstallNative}
                className="w-full py-3 px-4 rounded-xl bg-[#2C6289] hover:bg-[#234f6f] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>Installer maintenant</span>
              </button>
            </div>
          ) : isIOS ? (
            <div className="space-y-3">
              {!isIOSSafari && (
                <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3.5 py-2.5 text-xs text-amber-800 leading-relaxed">
                  Pour installer Smart Orga sur iPhone ou iPad, ouvrez ce site dans{' '}
                  <strong>Safari</strong> puis suivez ces étapes.
                </div>
              )}
              <ol className="space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="w-6 h-6 rounded-full bg-[#2C6289] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div className="flex-1">
                    Appuyez sur le bouton{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                      Partager
                      <Share className="w-3.5 h-3.5 text-[#2C6289]" />
                    </span>{' '}
                    en bas de Safari.
                  </div>
                </li>
                <li className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="w-6 h-6 rounded-full bg-[#2C6289] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div className="flex-1">
                    Faites défiler et choisissez{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                      Sur l&apos;écran d&apos;accueil
                      <PlusSquare className="w-3.5 h-3.5 text-[#2C6289]" />
                    </span>
                    .
                  </div>
                </li>
                <li className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="w-6 h-6 rounded-full bg-[#2C6289] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div className="flex-1">
                    Appuyez sur <strong className="text-slate-900">Ajouter</strong> en haut à
                    droite pour retrouver l&apos;icône Smart Orga.
                  </div>
                </li>
              </ol>
            </div>
          ) : isAndroid ? (
            <ol className="space-y-2.5 text-sm text-slate-700">
              <li className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="w-6 h-6 rounded-full bg-[#2C6289] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <div className="flex-1">
                  Ouvrez le menu de votre navigateur{' '}
                  <MoreVertical className="w-3.5 h-3.5 inline text-[#2C6289] -mt-0.5" />.
                </div>
              </li>
              <li className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="w-6 h-6 rounded-full bg-[#2C6289] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <div className="flex-1">
                  Sélectionnez <strong className="text-slate-900">Installer l&apos;application</strong>{' '}
                  ou <strong className="text-slate-900">Ajouter à l&apos;écran d&apos;accueil</strong>.
                </div>
              </li>
            </ol>
          ) : (
            <div className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
              <p>
                Pour installer <strong>Smart Orga</strong> sur cet appareil :
              </p>
              <ul className="space-y-2 text-[13.5px] text-slate-700">
                <li className="flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-[#2C6289] shrink-0 mt-0.5" />
                  <span>
                    Sur <strong>Chrome / Edge</strong> : cliquez sur l&apos;icône d&apos;installation
                    dans la barre d&apos;adresse.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Share className="w-4 h-4 text-[#2C6289] shrink-0 mt-0.5" />
                  <span>
                    Sur <strong>Safari (iPhone / iPad)</strong> : Partager puis « Sur l&apos;écran
                    d&apos;accueil ».
                  </span>
                </li>
              </ul>
            </div>
          )}

          <div className="flex items-center gap-2 text-[12px] text-slate-500 pt-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#109E61] shrink-0" />
            <span>Gratuit, sans téléchargement depuis un store, données en temps réel.</span>
          </div>
        </div>

        <div className="px-5 pb-4 sm:pb-5">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-semibold transition-colors"
          >
            {isInstallable ? 'Plus tard' : 'Compris'}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Icône discrète et élégante intégrée dans le Header.
 * Masquée automatiquement lorsque Smart Orga est déjà ouverte en mode application (standalone).
 */
export function PWAInstallIconButton() {
  const { isInstallable, isInstalled, isIOS, isIOSSafari, isAndroid, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center justify-center w-8 h-8 lg:w-9 lg:h-9 rounded-lg lg:rounded-xl border border-slate-200 bg-white text-[#2C6289] hover:bg-[#EDF3F7] hover:border-[#2C6289]/30 transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)] shrink-0"
        title="Installer l'application Smart Orga"
        aria-label="Installer l'application Smart Orga"
      >
        <Download className="w-4 h-4" />
      </button>

      <PWAInstallGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        isIOS={isIOS}
        isIOSSafari={isIOSSafari}
        isAndroid={isAndroid}
        isInstallable={isInstallable}
        onInstallNative={async () => {
          await install();
          setGuideOpen(false);
        }}
      />
    </>
  );
}

interface PWAInstallPromptBannerProps {
  /** Masque la bannière automatique (ex: sur la fiche voyage où existe déjà la barre fixe). */
  suppressAutoBanner?: boolean;
}

/**
 * Invitation discrète à installer Smart Orga sur Android et iPhone/iPad.
 * Ne s'affiche jamais si l'application est déjà installée ou fermée récemment (7 jours).
 */
export function PWAInstallPromptBanner({
  suppressAutoBanner = false,
}: PWAInstallPromptBannerProps) {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isIOSSafari,
    isAndroid,
    isDismissed,
    install,
    dismissBanner,
  } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  const shouldShowAndroidPrompt = isInstallable && (isAndroid || !isIOS);
  const shouldShowIOSInvite = isIOS && !isInstallable;
  const visible =
    !suppressAutoBanner &&
    !isInstalled &&
    !isDismissed &&
    (shouldShowAndroidPrompt || shouldShowIOSInvite);

  if (!visible && !guideOpen) {
    return null;
  }

  return (
    <>
      {visible && (
        <div
          className="fixed z-30 left-[max(0.75rem,env(safe-area-inset-left))] right-[calc(4.75rem+env(safe-area-inset-right))] sm:right-auto sm:w-[340px] bottom-[calc(0.9rem+env(safe-area-inset-bottom))] sm:bottom-6"
          role="region"
          aria-label="Installer Smart Orga"
        >
          <div className="flex items-center gap-3 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] p-2.5 sm:p-3">
            <img
              src="/pwa-96x96.png"
              alt="Smart Orga"
              className="w-10 h-10 rounded-xl border border-slate-100 bg-white object-contain shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="font-display font-bold text-[12.5px] text-slate-900 truncate">
                Installer Smart Orga
              </p>
              <p className="text-[11px] text-slate-500 leading-tight truncate">
                {shouldShowIOSInvite
                  ? 'Ajoutez à votre écran d’accueil'
                  : 'Accès rapide en plein écran'}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (isInstallable) {
                  await install();
                } else {
                  setGuideOpen(true);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-[#2C6289] hover:bg-[#234f6f] text-white text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {isInstallable ? 'Installer' : 'Guide'}
            </button>
            <button
              type="button"
              onClick={dismissBanner}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 shrink-0 transition-colors"
              aria-label="Fermer l'invitation"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <PWAInstallGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        isIOS={isIOS}
        isIOSSafari={isIOSSafari}
        isAndroid={isAndroid}
        isInstallable={isInstallable}
        onInstallNative={async () => {
          await install();
          setGuideOpen(false);
        }}
      />
    </>
  );
}

/**
 * Indicateur non intrusif affiché uniquement lorsque l'appareil perd Internet.
 * Rappelle que les voyages, prix et disponibilités nécessitent une connexion active.
 */
export function OfflineStatusBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="fixed top-[calc(0.6rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-3.5 py-2 rounded-full bg-amber-600 text-white text-xs font-semibold shadow-lg inline-flex items-center gap-2"
      role="status"
      aria-live="polite"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">
        Hors connexion — Les données temps réel sont temporairement indisponibles.
      </span>
    </div>
  );
}
