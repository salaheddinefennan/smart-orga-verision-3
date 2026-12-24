import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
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
  variant?: 'default' | 'featured';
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
  variant = 'default',
  children,
}: HorizontalSectionRowProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const suppressClickRef = useRef(false);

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
    const step = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  const handlePointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = scrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 1) return;

    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
    suppressClickRef.current = false;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (!dragStateRef.current.active) return;
      const dx = moveEvent.clientX - dragStateRef.current.startX;
      if (!dragStateRef.current.moved && Math.abs(dx) > 6) {
        dragStateRef.current.moved = true;
        setIsDragging(true);
      }
      if (dragStateRef.current.moved) {
        el.scrollLeft = dragStateRef.current.startScrollLeft - dx;
      }
    };

    const handlePointerEnd = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      if (dragStateRef.current.moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
      dragStateRef.current.active = false;
      dragStateRef.current.moved = false;
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
  }, []);

  const handleClickCapture = useCallback((e: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  }, []);

  const trackInteractionClass = isDragging
    ? 'cursor-grabbing select-none'
    : 'snap-x snap-mandatory scroll-smooth md:cursor-grab';

  if (variant === 'featured') {
    return (
      <section className={bgClassName}>
        <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-3 sm:space-y-3.5">
          <div className="space-y-1">
            <div className="w-9 h-[2px] bg-[#C97A1E] rounded-full mb-1.5" />
            {kicker && (
              <p
                className={`text-[10.5px] sm:text-[11px] font-bold tracking-[0.04em] uppercase leading-none ${kickerClassName}`}
              >
                {kicker}
              </p>
            )}

            <div className="flex items-center justify-between gap-1.5 sm:gap-2 pt-0.5">
              <h2 className="font-display font-extrabold text-[15.5px] min-[390px]:text-[17.5px] sm:text-[22px] lg:text-[24px] leading-tight text-[#0B172A] tracking-[-0.015em] min-w-0 truncate sm:shrink-0">
                {title}
              </h2>

              <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                {showArrows && (
                  <div className="hidden min-[380px]:flex items-center gap-1 sm:gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleScroll(-1)}
                      disabled={!canPrev}
                      aria-label="Défiler vers la gauche"
                      className="w-[26px] h-[26px] sm:w-8 sm:h-8 rounded-lg border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:bg-slate-50 disabled:opacity-45 disabled:cursor-default flex items-center justify-center text-slate-700 transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleScroll(1)}
                      disabled={!canNext}
                      aria-label="Défiler vers la droite"
                      className="w-[26px] h-[26px] sm:w-8 sm:h-8 rounded-lg border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:bg-slate-50 disabled:opacity-45 disabled:cursor-default flex items-center justify-center text-slate-700 transition-colors"
                    >
                      <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onCtaClick}
                  className="px-2 py-1.5 sm:px-3.5 sm:py-1.5 rounded-lg border border-[#A6CBE3] bg-white hover:bg-[#F3F8FC] text-[10px] min-[390px]:text-[11px] sm:text-[12.5px] font-medium text-[#2C6289] inline-flex items-center gap-1 sm:gap-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors whitespace-nowrap"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                </button>
              </div>
            </div>
          </div>

          <div
            ref={scrollRef}
            onScroll={updateScrollState}
            onPointerDown={handlePointerDown}
            onClickCapture={handleClickCapture}
            onDragStart={(e) => e.preventDefault()}
            className={`flex gap-3 sm:gap-4 lg:gap-4.5 overflow-x-auto no-scrollbar pb-1.5 -mx-4 px-4 scroll-pl-4 sm:mx-0 sm:px-0 sm:scroll-pl-0 items-stretch touch-auto [-webkit-overflow-scrolling:touch] ${trackInteractionClass}`}
          >
            {children}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={bgClassName}>
      <div className="max-w-[1240px] lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-4 lg:space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
          <div className="space-y-1 max-w-2xl">
            {kicker ? (
              <p className={`text-[11px] font-bold tracking-wider uppercase ${kickerClassName}`}>
                {kicker}
              </p>
            ) : (
              accentBar && <div className="w-9 h-[2px] bg-[#2C6289] rounded-full mb-1.5" />
            )}
            <h2 className="font-display font-extrabold text-[22px] sm:text-3xl lg:text-[26px] leading-tight text-[#0B172A]">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[13px] sm:text-sm text-slate-500 leading-snug">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 self-start sm:self-auto shrink-0">
            {showArrows && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleScroll(-1)}
                  disabled={!canPrev}
                  aria-label="Défiler vers la gauche"
                  className="w-8 h-8 lg:w-9 lg:h-9 rounded-lg border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-default flex items-center justify-center text-slate-700 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleScroll(1)}
                  disabled={!canNext}
                  aria-label="Défiler vers la droite"
                  className="w-8 h-8 lg:w-9 lg:h-9 rounded-lg border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-default flex items-center justify-center text-slate-700 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onCtaClick}
              className="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-lg border border-[#A6CBE3] bg-white hover:bg-[#F3F8FC] text-[12px] sm:text-[13px] font-medium text-[#2C6289] inline-flex items-center gap-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors whitespace-nowrap"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          onScroll={updateScrollState}
          onPointerDown={handlePointerDown}
          onClickCapture={handleClickCapture}
          onDragStart={(e) => e.preventDefault()}
          className={`flex gap-3.5 lg:gap-5 overflow-x-auto no-scrollbar pb-1.5 -mx-4 px-4 scroll-pl-4 sm:mx-0 sm:px-0 sm:scroll-pl-0 items-stretch touch-auto [-webkit-overflow-scrolling:touch] ${trackInteractionClass}`}
        >
          {children}
        </div>
      </div>
    </section>
  );
}
