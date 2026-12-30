import {
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_HOMEPAGE_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  normalizeOfficialSiteContacts,
} from '../../shared/defaults';
import {
  computePriceFromPackages,
  type PackagePriceLike,
} from '../../shared/tripForm';
import {
  filterUpcomingDepartures,
  normalizeDepartureMode,
  normalizeIsoDate,
  normalizeRecurrenceDays,
  pickPrimaryDepartureLabel,
  type DepartureLike,
} from '../../shared/tripSchedule';
import type {
  BootstrapData,
  CustomHomepageSection,
  SiteSettings,
  TripDetail,
  TripSectionBlock,
  TripSummary,
} from '../types/travel';
import { getSupabaseBrowserClient } from './supabaseClient';

function parseSafeJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function escapeLikePattern(val: string): string {
  return val.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function sanitizeOrSearchTerm(val: string): string {
  return val.replace(/[\\%_,()]/g, ' ').replace(/\s+/g, ' ').trim();
}

function isMissingRelationError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: unknown; message?: unknown; details?: unknown };
  const code = String(e.code ?? '');
  const text = `${String(e.message ?? '')} ${String(e.details ?? '')}`.toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    text.includes('does not exist') ||
    text.includes('could not find the table') ||
    text.includes('schema cache')
  );
}

const OLD_BRAND_LATIN_RE = /\bal[\s_-]+tougha\b|\bal[\s_-]*touga\b|\bal[\s_-]*toga\b/gi;
const OLD_BRAND_ARABIC_RE = /ال\s*توغ[ةا]|توغ[ةا]/g;

function replaceOldBrandText(val: unknown): string {
  const s = String(val ?? '');
  if (!s) return '';
  return s.replace(OLD_BRAND_LATIN_RE, 'Smart Orga').replace(OLD_BRAND_ARABIC_RE, 'سمارت اورغا');
}

function replaceOldHandle(val: unknown): string {
  const s = String(val ?? '').trim();
  if (!s) return '';
  return s.replace(/^@?al[\s_-]*tougha$/i, '@smart_orga');
}

function sanitizePublicSiteSettings(raw: Record<string, unknown> | null): SiteSettings {
  if (!raw) {
    return { ...DEFAULT_SITE_SETTINGS, id: 1 };
  }
  const merged: Record<string, unknown> = {
    ...DEFAULT_SITE_SETTINGS,
    ...Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== null && v !== undefined)),
    id: 1,
  };
  const textFields = [
    'agency_name',
    'tagline',
    'top_bar_departures',
    'top_bar_destinations',
    'footer_description',
    'terms_content',
    'privacy_content',
    'cancellation_general_content',
  ];
  for (const key of textFields) {
    if (typeof merged[key] === 'string') {
      merged[key] = replaceOldBrandText(merged[key]);
    }
  }
  if (typeof merged.instagram_handle === 'string') {
    merged.instagram_handle = replaceOldHandle(merged.instagram_handle);
  }
  if (!String(merged.agency_name ?? '').trim()) {
    merged.agency_name = 'Smart Orga';
  }
  if (!String(merged.logo_url ?? '').trim()) {
    merged.logo_url = DEFAULT_SITE_SETTINGS.logo_url;
  }
  normalizeOfficialSiteContacts(merged);
  delete merged.demo_seeded_at;
  delete merged.demo_seed_version;
  return merged as unknown as SiteSettings;
}

function mapTripSummary(
  row: Record<string, unknown>,
  catMap: Map<number, { title: string; slug: string }>,
  imagesByTrip: Map<
    number,
    Array<{ url_thumb: string; url_card: string; url_large: string; is_primary: boolean }>
  >,
  departuresByTrip: Map<number, DepartureLike[]>,
  highlightsByTrip: Map<number, string[]>,
  packagesByTrip: Map<number, PackagePriceLike[]>
): TripSummary {
  const tripId = Number(row.id);
  const catId = row.category_id != null ? Number(row.category_id) : null;
  const cat = catId != null ? catMap.get(catId) : undefined;
  const imgs = imagesByTrip.get(tripId) ?? [];
  const primary = imgs[0];
  const steps = Array.isArray(row.itinerary_steps)
    ? (row.itinerary_steps as string[])
    : parseSafeJson<string[]>(String(row.itinerary_steps_json ?? '[]'), []);

  const schedule = {
    departure_mode: normalizeDepartureMode(row.departure_mode),
    recurrence_days: normalizeRecurrenceDays(row.recurrence_days ?? row.recurrence_days_json),
    recurrence_start: normalizeIsoDate(row.recurrence_start),
    recurrence_end: normalizeIsoDate(row.recurrence_end),
  };

  const resolvedPrice = computePriceFromPackages(
    packagesByTrip.get(tripId) ?? [],
    row.base_price,
    row.old_price
  );

  return {
    id: tripId,
    category_id: catId,
    category_title: cat?.title ?? '',
    category_slug: cat?.slug ?? '',
    title: String(row.title ?? ''),
    slug: String(row.slug ?? ''),
    short_description: String(row.short_description ?? ''),
    destination: String(row.destination ?? ''),
    region: String(row.region ?? ''),
    itinerary_steps: steps,
    duration_label: String(row.duration_label ?? ''),
    participants_range: String(row.participants_range ?? ''),
    departure_cities: String(row.departure_cities ?? ''),
    promo_banner_text: String(row.promo_banner_text ?? ''),
    base_price: resolvedPrice.base_price,
    old_price: resolvedPrice.old_price,
    offer_valid_until: String(row.offer_valid_until ?? ''),
    status: row.status === 'published' ? 'published' : 'draft',
    is_featured: Boolean(row.is_featured),
    is_weekly: Boolean(row.is_weekly),
    is_special_offer: Boolean(row.is_special_offer),
    is_popular: Boolean(row.is_popular),
    sort_order: Number(row.sort_order ?? 0),
    primary_image_thumb: primary?.url_thumb ?? '',
    primary_image_card: primary?.url_card ?? '',
    primary_image_large: primary?.url_large ?? '',
    image_count: imgs.length,
    primary_departure_label: pickPrimaryDepartureLabel(departuresByTrip.get(tripId) ?? [], schedule),
    departure_mode: schedule.departure_mode,
    recurrence_days: schedule.recurrence_days,
    recurrence_start: schedule.recurrence_start,
    recurrence_end: schedule.recurrence_end,
    highlights_preview: (highlightsByTrip.get(tripId) ?? []).slice(0, 3),
    is_demo: Boolean(row.is_demo),
  };
}

async function hydrateTripSummaries(
  rows: Array<Record<string, unknown>>,
  preloadedCatMap?: Map<number, { title: string; slug: string }>
): Promise<TripSummary[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || rows.length === 0) return [];
  const tripIds = rows.map((r) => Number(r.id));

  const [imgRes, depRes, hiRes, pkgRes, catRes] = await Promise.all([
    supabase
      .from('trip_images')
      .select('trip_id, url_thumb, url_card, url_large, is_primary, sort_order, id')
      .in('trip_id', tripIds)
      .order('is_primary', { ascending: false })
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('trip_departures')
      .select('trip_id, departure_date, label, is_active, sort_order, id')
      .in('trip_id', tripIds)
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('trip_highlights')
      .select('trip_id, label, sort_order, id')
      .in('trip_id', tripIds)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('trip_packages')
      .select('trip_id, price, old_price, is_default, sort_order, id')
      .in('trip_id', tripIds)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    preloadedCatMap
      ? Promise.resolve({ data: null, error: null })
      : supabase.from('trip_categories').select('id, title, slug'),
  ]);

  const hydrateError = catRes.error || imgRes.error || depRes.error || hiRes.error || pkgRes.error;
  if (hydrateError) throw new Error(hydrateError.message);

  const catMap = preloadedCatMap ?? new Map<number, { title: string; slug: string }>();
  if (!preloadedCatMap) {
    for (const c of catRes.data ?? []) {
      catMap.set(Number(c.id), { title: String(c.title ?? ''), slug: String(c.slug ?? '') });
    }
  }

  const imagesByTrip = new Map<
    number,
    Array<{ url_thumb: string; url_card: string; url_large: string; is_primary: boolean }>
  >();
  for (const im of imgRes.data ?? []) {
    const tid = Number(im.trip_id);
    const list = imagesByTrip.get(tid) ?? [];
    list.push({
      url_thumb: String(im.url_thumb),
      url_card: String(im.url_card),
      url_large: String(im.url_large),
      is_primary: Boolean(im.is_primary),
    });
    imagesByTrip.set(tid, list);
  }

  const departuresByTrip = new Map<number, DepartureLike[]>();
  for (const d of depRes.data ?? []) {
    const tid = Number(d.trip_id);
    const list = departuresByTrip.get(tid) ?? [];
    list.push({
      departure_date: String(d.departure_date ?? ''),
      label: String(d.label ?? ''),
      is_active: Boolean(d.is_active),
      sort_order: Number(d.sort_order ?? 0),
    });
    departuresByTrip.set(tid, list);
  }

  const highlightsByTrip = new Map<number, string[]>();
  for (const h of hiRes.data ?? []) {
    const tid = Number(h.trip_id);
    const list = highlightsByTrip.get(tid) ?? [];
    list.push(String(h.label));
    highlightsByTrip.set(tid, list);
  }

  const packagesByTrip = new Map<number, PackagePriceLike[]>();
  for (const p of pkgRes.data ?? []) {
    const tid = Number(p.trip_id);
    const list = packagesByTrip.get(tid) ?? [];
    list.push({
      price: Number(p.price),
      old_price: p.old_price != null ? Number(p.old_price) : null,
      is_default: Boolean(p.is_default),
    });
    packagesByTrip.set(tid, list);
  }

  return rows.map((r) =>
    mapTripSummary(r, catMap, imagesByTrip, departuresByTrip, highlightsByTrip, packagesByTrip)
  );
}

export async function fetchSupabaseBootstrap(opts?: {
  includeTrips?: boolean;
}): Promise<BootstrapData & { initialTrips?: TripSummary[] }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error('Client Supabase non configuré.');
  }
  const includeTrips = Boolean(opts?.includeTrips);

  const [
    siteRes,
    homeRes,
    secRes,
    catRes,
    pubTripsRes,
    testRes,
    teamRes,
    faqRes,
    igRes,
    customSecRes,
    customLinksRes,
  ] = await Promise.all([
    supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('homepage_settings').select('*').eq('id', 1).maybeSingle(),
    supabase
      .from('homepage_sections')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('trip_categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    includeTrips
      ? supabase
          .from('trips')
          .select('*')
          .eq('status', 'published')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: false })
      : supabase.from('trips').select('id, category_id').eq('status', 'published'),
    supabase
      .from('testimonials')
      .select('*')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: false }),
    supabase
      .from('team_members')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('faqs')
      .select('*')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('instagram_posts')
      .select('*')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('custom_homepage_sections')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('custom_homepage_section_trips')
      .select('section_id, trip_id, sort_order, id')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
  ]);

  const firstError =
    siteRes.error ||
    homeRes.error ||
    secRes.error ||
    catRes.error ||
    pubTripsRes.error ||
    testRes.error ||
    teamRes.error ||
    faqRes.error ||
    igRes.error;
  if (firstError) {
    throw new Error(`Impossible de charger les données Supabase : ${firstError.message}`);
  }

  const customMissing =
    isMissingRelationError(customSecRes.error) || isMissingRelationError(customLinksRes.error);
  if (!customMissing && (customSecRes.error || customLinksRes.error)) {
    const cErr = customSecRes.error || customLinksRes.error;
    throw new Error(`Erreur Supabase (sections personnalisées) : ${cErr?.message}`);
  }

  const publishedTrips = (pubTripsRes.data ?? []) as Array<Record<string, unknown>>;
  const counts = new Map<number, number>();
  for (const t of publishedTrips) {
    if (t.category_id != null) {
      const cid = Number(t.category_id);
      counts.set(cid, (counts.get(cid) ?? 0) + 1);
    }
  }

  const catMap = new Map<number, { title: string; slug: string }>();
  for (const c of catRes.data ?? []) {
    catMap.set(Number(c.id), { title: String(c.title ?? ''), slug: String(c.slug ?? '') });
  }

  let initialTrips: TripSummary[] | undefined;
  const tripSummaryMap = new Map<number, TripSummary>();
  if (includeTrips) {
    initialTrips = await hydrateTripSummaries(publishedTrips.slice(0, 24), catMap);
    for (const t of initialTrips) {
      tripSummaryMap.set(t.id, t);
    }
  }

  const customSectionsTableReady = !customMissing;
  let customSections: CustomHomepageSection[] = [];

  if (customSectionsTableReady) {
    const activeSecRows = (customSecRes.data ?? []) as Array<Record<string, unknown>>;
    const activeSecIds = new Set(activeSecRows.map((s) => Number(s.id)));
    const linksBySection = new Map<number, number[]>();
    const publishedIdSet = new Set(publishedTrips.map((t) => Number(t.id)));
    const missingTripIds = new Set<number>();

    for (const link of (customLinksRes.data ?? []) as Array<Record<string, unknown>>) {
      const secId = Number(link.section_id);
      const tripId = Number(link.trip_id);
      if (!activeSecIds.has(secId) || !publishedIdSet.has(tripId)) continue;
      const arr = linksBySection.get(secId) ?? [];
      if (!arr.includes(tripId)) arr.push(tripId);
      linksBySection.set(secId, arr);
      if (includeTrips && !tripSummaryMap.has(tripId)) {
        missingTripIds.add(tripId);
      }
    }

    if (includeTrips && missingTripIds.size > 0) {
      const missingRawRows = publishedTrips.filter((t) => missingTripIds.has(Number(t.id)));
      if (missingRawRows.length > 0) {
        const extraHydrated = await hydrateTripSummaries(missingRawRows, catMap);
        for (const t of extraHydrated) {
          tripSummaryMap.set(t.id, t);
        }
      }
    }

    customSections = activeSecRows.map((s) => {
      const id = Number(s.id);
      const tripIds = linksBySection.get(id) ?? [];
      const trips = includeTrips
        ? tripIds.map((tid) => tripSummaryMap.get(tid)).filter((t): t is TripSummary => Boolean(t))
        : [];
      return {
        id,
        title: String(s.title ?? ''),
        description: String(s.description ?? ''),
        sort_order: Number(s.sort_order ?? 0),
        is_active: Boolean(s.is_active),
        trip_ids: tripIds,
        trips,
      };
    });
  }

  const homeRow = (homeRes.data ?? null) as Record<string, unknown> | null;
  const parsedStats = homeRow
    ? Array.isArray(homeRow.stats_json)
      ? homeRow.stats_json
      : parseSafeJson(homeRow.stats_json, [])
    : [];
  const parsedWhy = homeRow
    ? Array.isArray(homeRow.why_items_json)
      ? homeRow.why_items_json
      : parseSafeJson(homeRow.why_items_json, [])
    : [];
  const parsedPillars = homeRow
    ? Array.isArray(homeRow.pillars_json)
      ? homeRow.pillars_json
      : parseSafeJson(homeRow.pillars_json, [])
    : [];

  const sanitizedHomeFields = homeRow
    ? Object.fromEntries(
        Object.entries(homeRow)
          .filter(([, v]) => v !== null && v !== undefined)
          .map(([k, v]) => [
            k,
            typeof v === 'string' && !k.endsWith('_json') && !k.endsWith('_url')
              ? replaceOldBrandText(v)
              : v,
          ])
      )
    : {};

  const homepageSettings = {
    ...DEFAULT_HOMEPAGE_SETTINGS,
    ...sanitizedHomeFields,
    category_showcase_id:
      homeRow && homeRow.category_showcase_id != null
        ? Number(homeRow.category_showcase_id)
        : null,
    mobile_hero_image_url: String(homeRow?.mobile_hero_image_url ?? ''),
    stats: parsedStats.length > 0 ? parsedStats : DEFAULT_HOMEPAGE_SETTINGS.stats,
    why_items: parsedWhy.length > 0 ? parsedWhy : DEFAULT_HOMEPAGE_SETTINGS.why_items,
    pillars: parsedPillars.length > 0 ? parsedPillars : DEFAULT_HOMEPAGE_SETTINGS.pillars,
  };

  const dbSections = (secRes.data ?? []).map((s) => ({
    id: Number(s.id),
    section_key: String(s.section_key),
    label: replaceOldBrandText(s.label),
    is_visible: Boolean(s.is_visible),
    sort_order: Number(s.sort_order ?? 0),
  }));

  const mobileHeroColumnReady = homeRow
    ? Object.prototype.hasOwnProperty.call(homeRow, 'mobile_hero_image_url')
    : true;
  const testimonialPhotoColumnReady =
    (testRes.data ?? []).length > 0
      ? Object.prototype.hasOwnProperty.call(
          testRes.data![0] as Record<string, unknown>,
          'photo_url'
        )
      : true;

  return {
    siteSettings: sanitizePublicSiteSettings(
      (siteRes.data as Record<string, unknown> | null) ?? null
    ),
    homepageSettings: homepageSettings as BootstrapData['homepageSettings'],
    homepageSections: dbSections.length > 0 ? dbSections : DEFAULT_HOMEPAGE_SECTIONS,
    customSections: customSections.map((s) => ({
      ...s,
      title: replaceOldBrandText(s.title),
      description: replaceOldBrandText(s.description),
    })),
    customSectionsTableReady,
    mobileHeroColumnReady,
    testimonialPhotoColumnReady,
    categories: (catRes.data ?? []).map((c) => ({
      id: Number(c.id),
      title: replaceOldBrandText(c.title),
      slug: String(c.slug ?? ''),
      description: replaceOldBrandText(c.description),
      image_url: String(c.image_url ?? ''),
      sort_order: Number(c.sort_order ?? 0),
      is_active: Boolean(c.is_active),
      is_demo: Boolean(c.is_demo),
      trip_count: counts.get(Number(c.id)) ?? 0,
    })),
    testimonials: (testRes.data ?? []).map((t) => ({
      id: Number(t.id),
      author_name: String(t.author_name ?? ''),
      author_city: String(t.author_city ?? ''),
      trip_title: replaceOldBrandText(t.trip_title),
      rating: Number(t.rating ?? 5),
      comment: replaceOldBrandText(t.comment),
      photo_url: String((t as Record<string, unknown>).photo_url ?? ''),
      published_date: String(t.published_date ?? ''),
      is_verified: Boolean(t.is_verified),
      is_published: Boolean(t.is_published),
      sort_order: Number(t.sort_order ?? 0),
      is_demo: Boolean(t.is_demo),
    })),
    team: (teamRes.data ?? []).map((m) => ({
      id: Number(m.id),
      name: replaceOldBrandText(m.name),
      role: replaceOldBrandText(m.role),
      bio: replaceOldBrandText(m.bio),
      full_bio: replaceOldBrandText(m.full_bio),
      photo_url: String(m.photo_url ?? ''),
      instagram_url: String(m.instagram_url ?? ''),
      sort_order: Number(m.sort_order ?? 0),
      is_active: Boolean(m.is_active),
      is_demo: Boolean(m.is_demo),
    })),
    faqs: (faqRes.data ?? []).map((f) => ({
      id: Number(f.id),
      question: replaceOldBrandText(f.question),
      answer: replaceOldBrandText(f.answer),
      sort_order: Number(f.sort_order ?? 0),
      is_published: Boolean(f.is_published),
      is_demo: Boolean(f.is_demo),
    })),
    instagram: (igRes.data ?? []).map((p) => ({
      id: Number(p.id),
      image_url: String(p.image_url ?? ''),
      caption: replaceOldBrandText(p.caption),
      post_url: String(p.post_url ?? ''),
      sort_order: Number(p.sort_order ?? 0),
      is_published: Boolean(p.is_published),
      is_demo: Boolean(p.is_demo),
    })),
    totalPublishedTrips: publishedTrips.length,
    ...(includeTrips ? { initialTrips } : {}),
  };
}

export interface SupabaseTripsQuery {
  q?: string;
  category?: string;
  destination?: string;
  region?: string;
  featured?: boolean;
  weekly?: boolean;
  special?: boolean;
  popular?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}

export async function fetchSupabaseTrips(opts: SupabaseTripsQuery) {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error('Client Supabase non configuré.');
  }

  const page = Math.max(1, opts.page ?? 1);
  const limit = Math.min(24, Math.max(1, opts.limit ?? 12));
  const offset = (page - 1) * limit;

  let query = supabase
    .from('trips')
    .select('*', { count: 'exact' })
    .eq('status', 'published');

  if (opts.q) {
    const safe = sanitizeOrSearchTerm(opts.q);
    if (safe) {
      query = query.or(
        `title.ilike.%${safe}%,destination.ilike.%${safe}%,short_description.ilike.%${safe}%,departure_cities.ilike.%${safe}%`
      );
    }
  }
  if (opts.category) {
    if (/^\d+$/.test(opts.category)) {
      query = query.eq('category_id', Number(opts.category));
    } else {
      const { data: cat, error: catErr } = await supabase
        .from('trip_categories')
        .select('id')
        .eq('slug', opts.category)
        .maybeSingle();
      if (catErr) throw new Error(catErr.message);
      if (!cat) {
        return { trips: [], total: 0, page, limit, totalPages: 1, destinations: [] as string[] };
      }
      query = query.eq('category_id', Number(cat.id));
    }
  }
  if (opts.destination) {
    query = query.ilike('destination', `%${escapeLikePattern(opts.destination)}%`);
  }
  if (opts.region) {
    query = query.ilike('region', `%${escapeLikePattern(opts.region)}%`);
  }
  if (opts.featured) query = query.eq('is_featured', true);
  if (opts.weekly) query = query.eq('is_weekly', true);
  if (opts.special) query = query.eq('is_special_offer', true);
  if (opts.popular) query = query.eq('is_popular', true);

  if (opts.sort === 'price_asc') {
    query = query.order('base_price', { ascending: true }).order('sort_order', { ascending: true });
  } else if (opts.sort === 'price_desc') {
    query = query.order('base_price', { ascending: false }).order('sort_order', { ascending: true });
  } else if (opts.sort === 'recent') {
    query = query.order('id', { ascending: false });
  } else {
    query = query.order('sort_order', { ascending: true }).order('id', { ascending: false });
  }

  const hasFilters = Boolean(
    opts.q ||
      opts.category ||
      opts.destination ||
      opts.region ||
      opts.featured ||
      opts.weekly ||
      opts.special ||
      opts.popular ||
      page > 1
  );

  const [{ data: rows, count, error }, destRes] = await Promise.all([
    query.range(offset, offset + limit - 1),
    hasFilters
      ? supabase.from('trips').select('destination').eq('status', 'published')
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (error) throw new Error(error.message);
  if (destRes.error) throw new Error(destRes.error.message);

  const total = count ?? 0;
  const rawRows = (rows ?? []) as Array<Record<string, unknown>>;
  let destSource: Array<{ destination?: unknown }>;
  if (destRes.data) {
    destSource = destRes.data as Array<{ destination?: unknown }>;
  } else if (total <= rawRows.length) {
    destSource = rawRows;
  } else {
    const extraDest = await supabase.from('trips').select('destination').eq('status', 'published');
    if (extraDest.error) throw new Error(extraDest.error.message);
    destSource = (extraDest.data ?? []) as Array<{ destination?: unknown }>;
  }

  const trips = await hydrateTripSummaries(rawRows);
  const destinations = Array.from(
    new Set(destSource.map((r) => String(r.destination ?? '')).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'fr'));

  return {
    trips,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    destinations,
  };
}

export async function fetchSupabaseTripDetail(slug: string): Promise<{
  trip: TripDetail;
  similarTrips: TripSummary[];
} | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error('Client Supabase non configuré.');
  }

  const { data: row, error } = await supabase
    .from('trips')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) return null;

  const tripId = Number(row.id);
  const catId = row.category_id != null ? Number(row.category_id) : null;

  const [catRes, imgRes, depRes, pkgRes, dayRes, hiRes, incRes, excRes, secRes, similarRawRes] =
    await Promise.all([
      catId != null
        ? supabase.from('trip_categories').select('id, title, slug').eq('id', catId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from('trip_images')
        .select('*')
        .eq('trip_id', tripId)
        .order('is_primary', { ascending: false })
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true }),
      supabase
        .from('trip_departures')
        .select('*')
        .eq('trip_id', tripId)
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true }),
      supabase
        .from('trip_packages')
        .select('*')
        .eq('trip_id', tripId)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true }),
      supabase
        .from('trip_itinerary_days')
        .select('*')
        .eq('trip_id', tripId)
        .order('day_number', { ascending: true })
        .order('id', { ascending: true }),
      supabase
        .from('trip_highlights')
        .select('*')
        .eq('trip_id', tripId)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true }),
      supabase
        .from('trip_inclusions')
        .select('*')
        .eq('trip_id', tripId)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true }),
      supabase
        .from('trip_exclusions')
        .select('*')
        .eq('trip_id', tripId)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true }),
      supabase
        .from('trip_sections')
        .select('*')
        .eq('trip_id', tripId)
        .eq('is_visible', true)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true }),
      supabase
        .from('trips')
        .select(
          'id, category_id, title, slug, short_description, destination, region, itinerary_steps, duration_label, participants_range, departure_cities, promo_banner_text, base_price, old_price, offer_valid_until, status, is_featured, is_weekly, is_special_offer, is_popular, sort_order, is_demo'
        )
        .eq('status', 'published')
        .neq('id', tripId)
        .order('sort_order', { ascending: true })
        .limit(12),
    ]);

  const childError =
    catRes.error ||
    imgRes.error ||
    depRes.error ||
    pkgRes.error ||
    dayRes.error ||
    hiRes.error ||
    incRes.error ||
    excRes.error ||
    secRes.error ||
    similarRawRes.error;
  if (childError) throw new Error(childError.message);

  const images = (imgRes.data ?? []).map((r) => ({
    id: Number(r.id),
    url_thumb: String(r.url_thumb),
    url_card: String(r.url_card),
    url_large: String(r.url_large),
    alt_text: String(r.alt_text ?? ''),
    is_primary: Boolean(r.is_primary),
    sort_order: Number(r.sort_order ?? 0),
  }));
  const departures = (depRes.data ?? []).map((r) => ({
    id: Number(r.id),
    departure_date: String(r.departure_date ?? ''),
    label: String(r.label),
    seats_info: String(r.seats_info ?? ''),
    is_active: Boolean(r.is_active),
    sort_order: Number(r.sort_order ?? 0),
  }));
  const highlights = (hiRes.data ?? []).map((r) => ({
    id: Number(r.id),
    label: String(r.label),
    sort_order: Number(r.sort_order ?? 0),
  }));

  const primaryImg = images[0];
  const schedule = {
    departure_mode: normalizeDepartureMode(row.departure_mode),
    recurrence_days: normalizeRecurrenceDays(row.recurrence_days ?? row.recurrence_days_json),
    recurrence_start: normalizeIsoDate(row.recurrence_start),
    recurrence_end: normalizeIsoDate(row.recurrence_end),
  };
  const upcomingDepartures = filterUpcomingDepartures(departures);
  const steps = Array.isArray(row.itinerary_steps)
    ? (row.itinerary_steps as string[])
    : parseSafeJson<string[]>(String(row.itinerary_steps_json ?? '[]'), []);

  const packages = (pkgRes.data ?? []).map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    description: String(r.description ?? ''),
    price: Number(r.price),
    old_price: r.old_price != null ? Number(r.old_price) : null,
    included_services: String(r.included_services ?? ''),
    conditions: String(r.conditions ?? ''),
    is_default: Boolean(r.is_default),
    sort_order: Number(r.sort_order ?? 0),
  }));
  const resolvedPrice = computePriceFromPackages(packages, row.base_price, row.old_price);

  const trip: TripDetail = {
    id: tripId,
    category_id: catId,
    category_title: catRes.data ? String(catRes.data.title ?? '') : '',
    category_slug: catRes.data ? String(catRes.data.slug ?? '') : '',
    title: String(row.title ?? ''),
    slug: String(row.slug ?? ''),
    short_description: String(row.short_description ?? ''),
    destination: String(row.destination ?? ''),
    region: String(row.region ?? ''),
    itinerary_steps: steps,
    duration_label: String(row.duration_label ?? ''),
    participants_range: String(row.participants_range ?? ''),
    departure_cities: String(row.departure_cities ?? ''),
    promo_banner_text: String(row.promo_banner_text ?? ''),
    base_price: resolvedPrice.base_price,
    old_price: resolvedPrice.old_price,
    offer_valid_until: String(row.offer_valid_until ?? ''),
    status: row.status === 'published' ? 'published' : 'draft',
    is_featured: Boolean(row.is_featured),
    is_weekly: Boolean(row.is_weekly),
    is_special_offer: Boolean(row.is_special_offer),
    is_popular: Boolean(row.is_popular),
    sort_order: Number(row.sort_order ?? 0),
    primary_image_thumb: primaryImg?.url_thumb ?? '',
    primary_image_card: primaryImg?.url_card ?? '',
    primary_image_large: primaryImg?.url_large ?? '',
    image_count: images.length,
    primary_departure_label: pickPrimaryDepartureLabel(departures, schedule),
    departure_mode: schedule.departure_mode,
    recurrence_days: schedule.recurrence_days,
    recurrence_start: schedule.recurrence_start,
    recurrence_end: schedule.recurrence_end,
    highlights_preview: highlights.slice(0, 3).map((h) => h.label),
    is_demo: Boolean(row.is_demo),
    full_description: replaceOldBrandText(row.full_description),
    program_text: replaceOldBrandText(row.program_text),
    program_column_ready: Object.prototype.hasOwnProperty.call(row, 'program_text'),
    seo_title: replaceOldBrandText(row.seo_title),
    seo_description: replaceOldBrandText(row.seo_description),
    cancellation_policy: replaceOldBrandText(row.cancellation_policy),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
    images,
    departures: upcomingDepartures,
    packages,
    itinerary_days: (dayRes.data ?? []).map((r) => ({
      id: Number(r.id),
      day_number: Number(r.day_number),
      title: String(r.title),
      description: String(r.description ?? ''),
      activities: Array.isArray(r.activities) ? (r.activities as string[]) : [],
      image_url: String(r.image_url ?? ''),
    })),
    highlights,
    inclusions: (incRes.data ?? []).map((r) => ({
      id: Number(r.id),
      label: replaceOldBrandText(r.label),
      sort_order: Number(r.sort_order ?? 0),
    })),
    exclusions: (excRes.data ?? []).map((r) => ({
      id: Number(r.id),
      label: replaceOldBrandText(r.label),
      sort_order: Number(r.sort_order ?? 0),
    })),
    sections: (secRes.data ?? []).map((r) => ({
      id: Number(r.id),
      block_type: String(r.block_type) as TripSectionBlock['block_type'],
      title: String(r.title),
      payload: (r.payload as Record<string, unknown>) ?? {},
      is_visible: Boolean(r.is_visible),
      sort_order: Number(r.sort_order ?? 0),
    })),
  };

  const sortedSimilar = (similarRawRes.data ?? []).sort((a, b) => {
    const aMatch = catId != null && Number(a.category_id) === catId ? 0 : 1;
    const bMatch = catId != null && Number(b.category_id) === catId ? 0 : 1;
    return aMatch - bMatch;
  });
  const similarTrips = await hydrateTripSummaries(
    sortedSimilar.slice(0, 3) as Array<Record<string, unknown>>
  );

  return { trip, similarTrips };
}
