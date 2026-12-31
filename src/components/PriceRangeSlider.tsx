import { formatMad } from '../utils/format';

interface PriceRangeSliderProps {
  min?: number;
  max?: number;
  step?: number;
  minValue: number;
  maxValue: number;
  onChange: (nextMin: number, nextMax: number) => void;
  onReset: () => void;
}

export function PriceRangeSlider({
  min = 0,
  max = 10000,
  step = 100,
  minValue,
  maxValue,
  onChange,
  onReset,
}: PriceRangeSliderProps) {
  const safeMin = Math.max(min, Math.min(minValue, maxValue));
  const safeMax = Math.min(max, Math.max(maxValue, safeMin));
  const span = Math.max(1, max - min);
  const leftPercent = ((safeMin - min) / span) * 100;
  const rightPercent = ((max - safeMax) / span) * 100;
  const isFiltered = safeMin > min || safeMax < max;

  // Permet de saisir facilement la poignée min même quand les deux poignées se touchent vers le haut
  const minOnTop = safeMin >= max - step * 2;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-3 space-y-2.5">
      {/* Valeurs sélectionnées au-dessus du curseur */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200/90 text-[12px] font-bold text-[#0F172A] tabular-nums whitespace-nowrap shadow-2xs">
            {formatMad(safeMin)} MAD
          </span>
          <span className="text-slate-400 text-xs font-medium" aria-hidden="true">
            –
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200/90 text-[12px] font-bold text-[#0F172A] tabular-nums whitespace-nowrap shadow-2xs">
            {formatMad(safeMax)} MAD
          </span>
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={!isFiltered}
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors shrink-0 ${
            isFiltered
              ? 'bg-[#2C6289] text-white active:bg-[#234F6F] hover:bg-[#234F6F]'
              : 'bg-white border border-slate-200/80 text-slate-500 cursor-default'
          }`}
        >
          Tous les prix
        </button>
      </div>

      {/* Double curseur horizontal */}
      <div className="relative h-8 flex items-center select-none touch-pan-y">
        <div className="w-full h-1.5 rounded-full bg-slate-200/90 relative overflow-hidden">
          <div
            className="absolute top-0 bottom-0 bg-[#2C6289] rounded-full"
            style={{
              left: `${leftPercent}%`,
              right: `${rightPercent}%`,
            }}
          />
        </div>

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeMin}
          aria-label="Prix minimum en MAD"
          onChange={(e) => {
            const raw = Number(e.target.value);
            const clamped = Math.min(raw, safeMax);
            onChange(clamped, safeMax);
          }}
          className={`smartorga-range-input absolute inset-0 w-full h-full ${
            minOnTop ? 'z-30' : 'z-20'
          }`}
        />

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeMax}
          aria-label="Prix maximum en MAD"
          onChange={(e) => {
            const raw = Number(e.target.value);
            const clamped = Math.max(raw, safeMin);
            onChange(safeMin, clamped);
          }}
          className={`smartorga-range-input absolute inset-0 w-full h-full ${
            minOnTop ? 'z-20' : 'z-30'
          }`}
        />
      </div>

      {/* Repères min / max discrets */}
      <div className="flex items-center justify-between text-[10.5px] font-medium text-slate-400 tabular-nums -mt-1">
        <span>{formatMad(min)} MAD</span>
        <span>{formatMad(max)} MAD</span>
      </div>
    </div>
  );
}
