export const TRIP_REGIONS = [
  'Nord du Maroc',
  'Sud du Maroc',
  'Désert du Maroc',
  'Atlas du Maroc',
  'Étranger',
] as const;

export type TripRegion = (typeof TRIP_REGIONS)[number];

export type DepartureMode = 'specific' | 'recurring';

export interface WeekdayOption {
  value: number; // ISO weekday: 1 = Lundi ... 7 = Dimanche
  label: string;
  name: string;
  short: string;
}

export const WEEKDAY_OPTIONS: readonly WeekdayOption[] = [
  { value: 1, label: 'Chaque lundi', name: 'lundi', short: 'Lun' },
  { value: 2, label: 'Chaque mardi', name: 'mardi', short: 'Mar' },
  { value: 3, label: 'Chaque mercredi', name: 'mercredi', short: 'Mer' },
  { value: 4, label: 'Chaque jeudi', name: 'jeudi', short: 'Jeu' },
  { value: 5, label: 'Chaque vendredi', name: 'vendredi', short: 'Ven' },
  { value: 6, label: 'Chaque samedi', name: 'samedi', short: 'Sam' },
  { value: 7, label: 'Chaque dimanche', name: 'dimanche', short: 'Dim' },
] as const;

export const MAX_RECURRING_DEPARTURES = 400;

export interface DepartureLike {
  id?: number;
  departure_date?: string | null;
  label?: string | null;
  seats_info?: string | null;
  is_active?: boolean;
  sort_order?: number;
}

export interface TripScheduleMetadata {
  departure_mode?: DepartureMode | null;
  recurrence_days?: number[] | null;
  recurrence_start?: string | null;
  recurrence_end?: string | null;
}

function normalizeSearchText(val: string): string {
  return val
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const REGION_KEYWORDS: ReadonlyArray<{ region: TripRegion; keywords: readonly string[] }> = [
  {
    region: 'Désert du Maroc',
    keywords: [
      'merzouga',
      'erg chebbi',
      'erg chegaga',
      'chegaga',
      'zagora',
      'mhamid',
      'm hamid',
      'tagounite',
      'rissani',
      'erfoud',
      'arfoud',
      'tafilalet',
      'sahara',
      'desert',
      'ain el ati',
      'nkob',
      'alnif',
    ],
  },
  {
    region: 'Étranger',
    keywords: [
      'turquie',
      'istanbul',
      'cappadoce',
      'antalya',
      'dubai',
      'emirats',
      'abu dhabi',
      'egypte',
      'le caire',
      'caire',
      'louxor',
      'sharm',
      'charm el cheikh',
      'hurghada',
      'tunisie',
      'tunis',
      'djerba',
      'hammamet',
      'espagne',
      'madrid',
      'barcelone',
      'seville',
      'malaga',
      'grenade',
      'andalousie',
      'france',
      'paris',
      'nice',
      'lyon',
      'marseille',
      'portugal',
      'lisbonne',
      'porto',
      'italie',
      'rome',
      'venise',
      'milan',
      'florence',
      'grece',
      'athenes',
      'santorin',
      'mykonos',
      'bali',
      'indonesie',
      'thailande',
      'bangkok',
      'phuket',
      'malaisie',
      'kuala lumpur',
      'jordanie',
      'petra',
      'wadi rum',
      'maldives',
      'ile maurice',
      'zanzibar',
      'kenya',
      'senegal',
      'dakar',
      'omra',
      'mecque',
      'medine',
      'arabie saoudite',
      'qatar',
      'doha',
      'oman',
      'suisse',
      'geneve',
      'londres',
      'royaume uni',
      'belgique',
      'bruxelles',
      'allemagne',
      'amsterdam',
      'pays bas',
      'europe',
      'etranger',
      'international',
      'azerbaidjan',
      'bakou',
      'georgie',
      'tbilissi',
      'vietnam',
      'japon',
      'tokyo',
      'coree',
      'seoul',
    ],
  },
  {
    region: 'Nord du Maroc',
    keywords: [
      'tanger',
      'chefchaouen',
      'chaouen',
      'akchour',
      'tetouan',
      'al hoceima',
      'hoceima',
      'asilah',
      'assilah',
      'larache',
      'nador',
      'saidia',
      'oujda',
      'martil',
      'mdiq',
      'm diq',
      'fnideq',
      'cabo negro',
      'cap spartel',
      'belyounech',
      'berkane',
      'taourirt',
      'el jebha',
      'jebha',
      'ouezzane',
      'rif',
      'nord du maroc',
    ],
  },
  {
    region: 'Atlas du Maroc',
    keywords: [
      'imlil',
      'toubkal',
      'ouzoud',
      'ourika',
      'setti fatma',
      'seti fatma',
      'marrakech',
      'agafay',
      'azrou',
      'ifrane',
      'beni mellal',
      'bin el ouidane',
      'midelt',
      'khenifra',
      'azilal',
      'demnate',
      'ait bouguemez',
      'bouguemez',
      'boulemane',
      'asni',
      'oukaimeden',
      'imouzzer',
      'michlifen',
      'tinghir',
      'dades',
      'todra',
      'todgha',
      'toudgha',
      'kelaat mgouna',
      'kelaat m gouna',
      'vallee des roses',
      'tahanaout',
      'haut atlas',
      'moyen atlas',
      'anti atlas',
      'atlas',
    ],
  },
  {
    region: 'Sud du Maroc',
    keywords: [
      'dakhla',
      'dune blanche',
      'agadir',
      'taghazout',
      'tamraght',
      'imsouane',
      'essaouira',
      'mirleft',
      'sidi ifni',
      'legzira',
      'taroudant',
      'tiznit',
      'ouarzazate',
      'ait benhaddou',
      'ait ben haddou',
      'skoura',
      'laayoune',
      'boujdour',
      'smara',
      'guelmim',
      'tan tan',
      'tantan',
      'safi',
      'tafraout',
      'taliouine',
      'tata',
      'souss',
      'massa',
      'akhfennir',
      'naila',
      'chbika',
      'draa',
      'grand sud',
      'sud du maroc',
    ],
  },
];

function containsPhrase(haystack: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(haystack);
}

export function isValidTripRegion(val: string): val is TripRegion {
  return (TRIP_REGIONS as readonly string[]).includes(val);
}

export function normalizeTripRegion(raw: unknown): TripRegion | '' {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return '';
  if (isValidTripRegion(trimmed)) return trimmed;

  const norm = normalizeSearchText(trimmed);
  for (const region of TRIP_REGIONS) {
    if (normalizeSearchText(region) === norm) return region;
  }

  if (norm.includes('desert') || norm.includes('sahara') || norm.includes('tafilalet')) {
    return 'Désert du Maroc';
  }
  if (norm.includes('etranger') || norm.includes('international') || norm.includes('europe') || norm.includes('hors maroc')) {
    return 'Étranger';
  }
  if (norm.includes('atlas') || norm.includes('toubkal')) {
    return 'Atlas du Maroc';
  }
  if (norm.includes('nord') || norm.includes('rif')) {
    return 'Nord du Maroc';
  }
  if (norm.includes('sud')) {
    return 'Sud du Maroc';
  }
  return '';
}

export function suggestRegionFromDestination(destination: string): TripRegion | '' {
  const norm = normalizeSearchText(destination);
  if (!norm) return '';

  for (const entry of REGION_KEYWORDS) {
    if (entry.keywords.some((kw) => containsPhrase(norm, kw))) {
      return entry.region;
    }
  }
  return '';
}

export function isValidIsoDate(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function normalizeIsoDate(val: unknown): string {
  if (typeof val !== 'string') return '';
  const candidate = val.trim().slice(0, 10);
  return isValidIsoDate(candidate) ? candidate : '';
}

function isoToUtcDays(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

function utcDaysToIso(days: number): string {
  const dt = new Date(days * 86_400_000);
  const y = String(dt.getUTCFullYear()).padStart(4, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIsoDate(now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Casablanca',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    const iso = `${y}-${m}-${d}`;
    if (isValidIsoDate(iso)) return iso;
  } catch {
    // Fallback below
  }
  const y = String(now.getFullYear()).padStart(4, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateFr(iso: string): string {
  const clean = normalizeIsoDate(iso);
  if (!clean) return iso.trim();
  const [y, m, d] = clean.split('-');
  return `${d}/${m}/${y}`;
}

const FR_WEEKDAY_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const FR_MONTH_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

export function formatDateShortFr(iso: string): string {
  const clean = normalizeIsoDate(iso);
  if (!clean) return iso.trim();
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${FR_WEEKDAY_SHORT[dt.getUTCDay()]} ${d} ${FR_MONTH_SHORT[m - 1]} ${y}`;
}

export function getIsoWeekday(iso: string): number {
  const clean = normalizeIsoDate(iso);
  if (!clean) return 0;
  const [y, m, d] = clean.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  return jsDay === 0 ? 7 : jsDay; // 1=Mon..7=Sun
}

export function normalizeDepartureMode(raw: unknown): DepartureMode | null {
  if (raw === 'specific' || raw === 'recurring') return raw;
  return null;
}

export function normalizeRecurrenceDays(raw: unknown): number[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = raw.split(',').map((s) => s.trim());
    }
  }
  const seen = new Set<number>();
  for (const item of list) {
    const n = Number(item);
    if (Number.isInteger(n) && n >= 1 && n <= 7) {
      seen.add(n);
    }
  }
  return Array.from(seen).sort((a, b) => a - b);
}

export function dedupeAndSortIsoDates(dates: readonly string[]): string[] {
  const unique = new Set<string>();
  for (const raw of dates) {
    const clean = normalizeIsoDate(raw);
    if (clean) unique.add(clean);
  }
  return Array.from(unique).sort();
}

export function generateRecurringDates(
  weekdays: readonly number[],
  startIso: string,
  endIso: string,
  maxCount: number = MAX_RECURRING_DEPARTURES
): { dates: string[]; totalMatches: number; truncated: boolean } {
  const cleanDays = normalizeRecurrenceDays(weekdays);
  const cleanStart = normalizeIsoDate(startIso);
  const cleanEnd = normalizeIsoDate(endIso);
  if (cleanDays.length === 0 || !cleanStart || !cleanEnd || cleanStart > cleanEnd) {
    return { dates: [], totalMatches: 0, truncated: false };
  }

  const daySet = new Set(cleanDays);
  const startDay = isoToUtcDays(cleanStart);
  const endDay = isoToUtcDays(cleanEnd);
  const dates: string[] = [];
  let totalMatches = 0;

  for (let d = startDay; d <= endDay; d++) {
    // 1970-01-01 (day 0) was Thursday (JS day 4)
    const jsDay = ((d % 7) + 7 + 4) % 7;
    const isoWeekday = jsDay === 0 ? 7 : jsDay;
    if (daySet.has(isoWeekday)) {
      totalMatches++;
      if (dates.length < maxCount) {
        dates.push(utcDaysToIso(d));
      }
    }
  }

  return {
    dates,
    totalMatches,
    truncated: totalMatches > maxCount,
  };
}

export function formatRecurrenceSummary(weekdays: readonly number[]): string {
  const clean = normalizeRecurrenceDays(weekdays);
  if (clean.length === 0) return '';
  if (clean.length === 7) return 'Chaque jour';

  const names = clean
    .map((day) => WEEKDAY_OPTIONS.find((opt) => opt.value === day)?.name)
    .filter((n): n is string => Boolean(n));

  if (names.length === 1) return `Chaque ${names[0]}`;
  if (names.length === 2) return `Chaque ${names[0]} et ${names[1]}`;
  return `Chaque ${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
}

export function formatDepartureDisplayLabel(dep: DepartureLike): string {
  const date = normalizeIsoDate(dep.departure_date);
  const label = typeof dep.label === 'string' ? dep.label.trim() : '';
  if (date) {
    if (!label || isValidIsoDate(label)) return formatDateFr(date);
    return label;
  }
  return label;
}

export function formatDepartureOptionLabel(dep: DepartureLike): string {
  const date = normalizeIsoDate(dep.departure_date);
  const label = typeof dep.label === 'string' ? dep.label.trim() : '';
  if (date) {
    const fr = formatDateFr(date);
    if (!label || isValidIsoDate(label) || label === fr) return fr;
    if (label.includes(fr) || label.includes(date)) return label.replace(date, fr);
    return `${label} (${fr})`;
  }
  return label;
}

export function filterUpcomingDepartures<T extends DepartureLike>(
  departures: readonly T[],
  todayIso: string = getTodayIsoDate()
): T[] {
  const dated: Array<{ item: T; date: string; order: number }> = [];
  const undated: Array<{ item: T; order: number }> = [];

  departures.forEach((item, idx) => {
    if (item.is_active === false) return;
    const date = normalizeIsoDate(item.departure_date);
    const label = typeof item.label === 'string' ? item.label.trim() : '';
    const order = typeof item.sort_order === 'number' ? item.sort_order : idx;

    if (date) {
      if (date >= todayIso) {
        dated.push({ item, date, order });
      }
    } else if (label) {
      undated.push({ item, order });
    }
  });

  dated.sort((a, b) => (a.date === b.date ? a.order - b.order : a.date.localeCompare(b.date)));
  undated.sort((a, b) => a.order - b.order);

  // Deduplicate identical dated entries while preserving first active match
  const seenDates = new Set<string>();
  const uniqueDated: T[] = [];
  for (const entry of dated) {
    if (!seenDates.has(entry.date)) {
      seenDates.add(entry.date);
      uniqueDated.push(entry.item);
    }
  }

  return [...uniqueDated, ...undated.map((u) => u.item)];
}

export function pickPrimaryDepartureLabel(
  departures: readonly DepartureLike[],
  schedule?: TripScheduleMetadata | null,
  todayIso: string = getTodayIsoDate()
): string {
  const upcoming = filterUpcomingDepartures(departures, todayIso);
  const activeCount = departures.filter(
    (d) => d.is_active !== false && (Boolean(normalizeIsoDate(d.departure_date)) || Boolean(d.label?.trim()))
  ).length;

  const mode = normalizeDepartureMode(schedule?.departure_mode);
  const recDays = normalizeRecurrenceDays(schedule?.recurrence_days);
  const recEnd = normalizeIsoDate(schedule?.recurrence_end);

  if (mode === 'recurring' && recDays.length > 0) {
    if (recEnd && recEnd < todayIso && upcoming.length === 0) {
      return 'Aucun départ à venir';
    }
    const summary = formatRecurrenceSummary(recDays);
    if (summary) return summary;
  }

  if (upcoming.length > 0) {
    return formatDepartureDisplayLabel(upcoming[0]) || 'Départs programmés';
  }

  if (activeCount > 0) {
    return 'Aucun départ à venir';
  }

  return 'Départs programmés';
}

export function dedupeDeparturesForSave<
  T extends {
    departure_date?: string | null;
    label?: string | null;
    seats_info?: string | null;
    is_active?: boolean;
    sort_order?: number;
  },
>(departures: readonly T[]) {
  const seenDates = new Set<string>();
  const seenUndatedLabels = new Set<string>();
  const out: Array<{
    departure_date: string;
    label: string;
    seats_info: string;
    is_active: boolean;
    sort_order: number;
  }> = [];

  for (const dep of departures) {
    const cleanDate = normalizeIsoDate(dep.departure_date);
    const rawLabel = typeof dep.label === 'string' ? dep.label.trim() : '';

    if (cleanDate) {
      if (seenDates.has(cleanDate)) continue;
      seenDates.add(cleanDate);
      out.push({
        departure_date: cleanDate,
        label: rawLabel && !isValidIsoDate(rawLabel) ? rawLabel : formatDateFr(cleanDate),
        seats_info: typeof dep.seats_info === 'string' ? dep.seats_info.trim() : '',
        is_active: dep.is_active !== false,
        sort_order: out.length,
      });
    } else if (rawLabel) {
      const key = rawLabel.toLowerCase();
      if (seenUndatedLabels.has(key)) continue;
      seenUndatedLabels.add(key);
      out.push({
        departure_date: '',
        label: rawLabel,
        seats_info: typeof dep.seats_info === 'string' ? dep.seats_info.trim() : '',
        is_active: dep.is_active !== false,
        sort_order: out.length,
      });
    }
  }

  // Sort dated departures chronologically, keep undated legacy labels after
  const dated = out.filter((d) => Boolean(d.departure_date)).sort((a, b) => a.departure_date.localeCompare(b.departure_date));
  const undated = out.filter((d) => !d.departure_date);
  return [...dated, ...undated].map((item, idx) => ({ ...item, sort_order: idx }));
}

export function detectWeekdaysFromLegacyLabel(label: string): number[] {
  const norm = normalizeSearchText(label);
  if (!norm.includes('chaque')) return [];
  const found: number[] = [];
  for (const opt of WEEKDAY_OPTIONS) {
    if (containsPhrase(norm, opt.name)) {
      found.push(opt.value);
    }
  }
  return found;
}
