import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

interface HorizontalSectionRowProps {
  kicker?: string;
  title: string;
  subtitle?: string;
  accentBar?: boolean;
  ctaLabel: string;
  onCtaClick: () => void;
  bgClassName?: string;
  kickerClassName?: string;
  showArrows?: boolean;
  children: ReactNode;
}

export function HorizontalSectionRow({
  kicker,
  title,
  subtitle,
  accentBar = true,
  ctaLabel,
  onCtaClick,
  bgClassName = 'bg-white py-12 sm:py-14 lg:py-11',
  kickerClassName = 'text-amber-700',
  showArrows = true,
  children,
}: HorizontalSectionRowProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    window.addEventListener('resize', updateScrollState);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScrollState);
    };
  }, [updateScrollState, children]);

  const handleScroll = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(300, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <section className={bgClassName}>
      <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-6 lg:space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            {kicker ? (
              <p className={`text-[11px] font-bold tracking-wider uppercase ${kickerClassName}`}>
                {kicker}
              </p>
            ) : (
              accentBar && <div className="w-8 h-0.5 bg-[#2B70A8] mb-2" />
            )}
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-[26px] text-slate-900">
              {title}
            </h2>
            {subtitle && <p className="text-sm text-slate-600">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            {showArrows && (
              <div className="hidden lg:flex items-center gap-1.5 mr-0.5">
                <button
                  type="button"
                  onClick={() => handleScroll(-1)}
                  disabled={!canPrev}
                  aria-label="Défiler vers la gauche"
                  className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-35 disabled:cursor-default flex items-center justify-center text-slate-700 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleScroll(1)}
                  disabled={!canNext}
                  aria-label="Défiler vers la droite"
                  className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-35 disabled:cursor-default flex items-center justify-center text-slate-700 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onCtaClick}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          onScroll={updateScrollState}
          className="flex gap-4 lg:gap-5 overflow-x-auto no-scrollbar pb-2 snap-x snap-mandatory scroll-smooth items-stretch"
        >
          {children}
        </div>
      </div>
    </section>
  );
}
