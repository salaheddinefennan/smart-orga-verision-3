import { useEffect, useState, type CSSProperties } from 'react';
import { OFFICIAL_PRIMARY_WHATSAPP } from '../../shared/defaults';
import { FR_LOCALE } from '../i18n/fr';
import type { SiteSettings } from '../types/travel';
import { buildWhatsAppUrl } from '../utils/format';

interface FloatingWhatsAppButtonProps {
  siteSettings: SiteSettings;
  hasBottomBar?: boolean;
  onNavigate?: (path: string) => void;
}

function detectIsRtlOrArabic(): boolean {
  if (typeof document === 'undefined') return false;
  const html = document.documentElement;
  const dir = (html.getAttribute('dir') || '').toLowerCase();
  const lang = (html.getAttribute('lang') || '').toLowerCase();
  return dir === 'rtl' || lang.startsWith('ar');
}

export function FloatingWhatsAppButton({
  siteSettings,
  hasBottomBar = false,
  onNavigate,
}: FloatingWhatsAppButtonProps) {
  const [isRtl, setIsRtl] = useState(detectIsRtlOrArabic);
  const [bottomBarHeight, setBottomBarHeight] = useState<number>(60);

  useEffect(() => {
    const syncDirection = () => setIsRtl(detectIsRtlOrArabic());
    syncDirection();
    const observer = new MutationObserver(syncDirection);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['dir', 'lang'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!hasBottomBar || typeof window === 'undefined') {
      return;
    }

    let resizeObserver: ResizeObserver | null = null;
    let observedEl: Element | null = null;

    const attach = () => {
      const bar = document.querySelector('[data-mobile-booking-bar]');
      if (!bar) {
        setBottomBarHeight(60);
        return;
      }
      if (bar === observedEl) return;
      resizeObserver?.disconnect();
      observedEl = bar;
      const measure = () => {
        const rect = bar.getBoundingClientRect();
        if (rect.height > 0) {
          setBottomBarHeight(Math.ceil(rect.height));
        }
      };
      measure();
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(measure);
        resizeObserver.observe(bar);
      }
    };

    attach();
    const mutationObserver = new MutationObserver(attach);
    mutationObserver.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', attach);

    return () => {
      resizeObserver?.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', attach);
    };
  }, [hasBottomBar]);

  const agencyName = siteSettings.agency_name || FR_LOCALE.brandFallback;
  const message = isRtl
    ? `مرحباً ${agencyName}، أرغب في الحصول على معلومات حول رحلاتكم المنظمة.`
    : `Bonjour ${agencyName}, je souhaite obtenir des informations sur vos voyages organisés.`;
  const whatsappUrl = buildWhatsAppUrl(
    siteSettings.whatsapp || OFFICIAL_PRIMARY_WHATSAPP,
    message
  );

  const ariaLabel = isRtl
    ? 'تواصل معنا عبر واتساب'
    : 'Nous contacter sur WhatsApp';

  const positionClass = hasBottomBar
    ? 'right-[max(0.75rem,env(safe-area-inset-right))] sm:right-6'
    : 'right-[max(1rem,env(safe-area-inset-right))] sm:right-6';

  const bottomClass = hasBottomBar
    ? 'bottom-[calc(var(--smartorga-wa-offset,60px)+12px)] lg:bottom-6'
    : 'bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:bottom-6';

  const sizeClass = hasBottomBar
    ? 'w-11 h-11 sm:w-[50px] sm:h-[50px] lg:w-[58px] lg:h-[58px]'
    : 'w-[54px] h-[54px] sm:w-[58px] sm:h-[58px]';

  const iconSizeClass = hasBottomBar
    ? 'w-6 h-6 sm:w-[27px] sm:h-[27px] lg:w-[32px] lg:h-[32px]'
    : 'w-[30px] h-[30px] sm:w-[32px] sm:h-[32px]';

  const buttonClassName = `fixed ${positionClass} ${bottomClass} z-40 ${sizeClass} rounded-full bg-[#25D366] hover:bg-[#20BD5A] active:scale-95 text-white flex items-center justify-center shadow-[0_8px_22px_-2px_rgba(37,211,102,0.48),0_2px_8px_rgba(15,23,42,0.12)] transition-all duration-200 hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#25D366]/35`;

  const dynamicStyle = hasBottomBar
    ? ({ ['--smartorga-wa-offset' as string]: `${bottomBarHeight}px` } as CSSProperties)
    : undefined;

  const icon = (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={iconSizeClass}
      aria-hidden="true"
    >
      <path
        d="M16.01 4C9.39 4 4 9.37 4 15.98c0 2.34.68 4.53 1.85 6.38L4 28l5.82-1.8a11.96 11.96 0 0 0 6.19 1.72h.01C22.63 27.92 28 22.55 28 15.94 28 9.33 22.63 4 16.01 4Zm0 21.74h-.01a9.84 9.84 0 0 1-5.02-1.37l-.36-.21-3.45 1.07 1.09-3.36-.23-.35a9.76 9.76 0 0 1-1.5-5.2c0-5.41 4.41-9.81 9.84-9.81 5.42 0 9.83 4.4 9.83 9.81 0 5.42-4.41 9.82-9.83 9.82Zm5.39-7.35c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.6-.91-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.01-1.04 2.47 0 1.46 1.06 2.86 1.21 3.06.15.2 2.09 3.19 5.06 4.47.71.3 1.26.49 1.69.62.71.23 1.35.2 1.86.12.57-.08 1.75-.71 2-1.4.25-.69.25-1.28.17-1.4-.07-.12-.27-.2-.57-.35Z"
        fill="currentColor"
      />
    </svg>
  );

  if (whatsappUrl) {
    return (
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        title={ariaLabel}
        style={dynamicStyle}
        className={buttonClassName}
      >
        {icon}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onNavigate?.('/contact')}
      aria-label={ariaLabel}
      title={ariaLabel}
      style={dynamicStyle}
      className={buttonClassName}
    >
      {icon}
    </button>
  );
}
