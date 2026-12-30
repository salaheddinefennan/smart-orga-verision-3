import {
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_HOMEPAGE_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  normalizeOfficialSiteContacts,
} from '../shared/defaults.ts';
import {
  computePriceFromPackages,
  normalizeSingleDefaultPackage,
  type PackagePriceLike,
} from '../shared/tripForm.ts';
import {
  dedupeDeparturesForSave,
  normalizeDepartureMode,
  normalizeIsoDate,
  normalizeRecurrenceDays,
  pickPrimaryDepartureLabel,
  type DepartureLike,
} from '../shared/tripSchedule.ts';
import { validateInstagramPostUrl } from '../shared/instagram.ts';
import { db } from './db.ts';
import { ensureDemoDataSeeded } from './demoSeed.ts';
import {
  getTripFullByIdOrSlug,
  hydrateTripSummary,
  saveTrip,
  slugify,
  type TripSummaryRow,
  type TripWritePayload,
} from './queries.ts';
import { removeUnreferencedStorageUrls } from './storage.ts';
import { getSupabaseAdmin } from './supabase.ts';

function parseSafeJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeDateOrNull(val: unknown): string | null {
  const s = typeof val === 'string' ? val.trim() : '';
  return s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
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

function isMissingColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: unknown; message?: unknown; details?: unknown };
  const code = String(e.code ?? '');
  const text = `${String(e.message ?? '')} ${String(e.details ?? '')}`.toLowerCase();
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    text.includes('does not exist') ||
    text.includes('could not find the')
  );
}

function normalizeUniquePositiveIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const item of raw) {
    const n = Number(item);
    if (Number.isInteger(n) && n > 0 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

function mapPgTripSummary(
  row: Record<string, unknown>,
  catMap: Map<number, { title: string; slug: string }>,
  imagesByTrip: Map<number, Array<{ url_thumb: string; url_card: string; url_large: string; is_primary: boolean }>>,
  departuresByTrip: Map<number, DepartureLike[]>,
  highlightsByTrip: Map<number, string[]>,
  packagesByTrip: Map<number, PackagePriceLike[]>
): TripSummaryRow {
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
  } as TripSummaryRow;
}

async function hydratePgTripSummaries(
  rows: Array<Record<string, unknown>>,
  preloadedCatMap?: Map<number, { title: string; slug: string }>
): Promise<TripSummaryRow[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase || rows.length === 0) return [];
  const tripIds = rows.map((r) => Number(r.id));

  const imgPromise = supabase
    .from('trip_images')
    .select('trip_id, url_thumb, url_card, url_large, is_primary, sort_order, id')
    .in('trip_id', tripIds)
    .order('is_primary', { ascending: false })
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });
  const depPromise = supabase
    .from('trip_departures')
    .select('trip_id, departure_date, label, is_active, sort_order, id')
    .in('trip_id', tripIds)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });
  const hiPromise = supabase
    .from('trip_highlights')
    .select('trip_id, label, sort_order, id')
    .in('trip_id', tripIds)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });
  const pkgPromise = supabase
    .from('trip_packages')
    .select('trip_id, price, old_price, is_default, sort_order, id')
    .in('trip_id', tripIds)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });

  const [imgRes, depRes, hiRes, pkgRes, catRes] = await Promise.all([
    imgPromise,
    depPromise,
    hiPromise,
    pkgPromise,
    preloadedCatMap
      ? Promise.resolve({ data: null, error: null })
      : supabase.from('trip_categories').select('id, title, slug'),
  ]);

  const hydrateError = catRes.error || imgRes.error || depRes.error || hiRes.error || pkgRes.error;
  if (hydrateError) throw hydrateError;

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
    mapPgTripSummary(r, catMap, imagesByTrip, departuresByTrip, highlightsByTrip, packagesByTrip)
  );
}

// =============================================================================
// SITEMAP
// =============================================================================
export async function listPublishedSlugsForSitemap(): Promise<
  Array<{ slug: string; updated_at: string }>
> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('trips')
      .select('slug, updated_at')
      .eq('status', 'published')
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((t) => ({
      slug: String(t.slug),
      updated_at: String(t.updated_at ?? ''),
    }));
  }

  return db
    .prepare("SELECT slug, updated_at FROM trips WHERE status = 'published' ORDER BY sort_order ASC")
    .all() as Array<{ slug: string; updated_at: string }>;
}

// =============================================================================
// BOOTSTRAP
// =============================================================================
function sanitizePublicSiteSettings(raw: Record<string, unknown> | null): Record<string, unknown> {
  if (!raw) {
    const cleanDefault = { ...DEFAULT_SITE_SETTINGS } as Record<string, unknown>;
    delete cleanDefault.demo_seeded_at;
    delete cleanDefault.demo_seed_version;
    return { ...cleanDefault, id: 1 };
  }
  const merged: Record<string, unknown> = {
    ...DEFAULT_SITE_SETTINGS,
    // Préserve les chaînes volontairement vidées par l'administrateur (remplace uniquement null/undefined)
    ...Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== null && v !== undefined)),
    id: 1,
  };
  if (!String(merged.agency_name ?? '').trim()) {
    merged.agency_name = 'SMART ORGA';
  }
  normalizeOfficialSiteContacts(merged);
  // Ne jamais exposer les métadonnées techniques d'initialisation dans l'API publique
  delete merged.demo_seeded_at;
  delete merged.demo_seed_version;
  return merged;
}

export async function getBootstrapData(opts?: { includeTrips?: boolean }) {
  const includeTrips = Boolean(opts?.includeTrips);
  const supabase = getSupabaseAdmin();
  if (supabase) {
    await ensureDemoDataSeeded();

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
      supabase.from('homepage_sections').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true }),
      supabase.from('trip_categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }).order('id', { ascending: true }),
      includeTrips
        ? supabase
            .from('trips')
            .select('*')
            .eq('status', 'published')
            .order('sort_order', { ascending: true })
            .order('id', { ascending: false })
        : supabase.from('trips').select('id, category_id').eq('status', 'published'),
      supabase.from('testimonials').select('*').eq('is_published', true).order('sort_order', { ascending: true }).order('id', { ascending: false }),
      supabase.from('team_members').select('*').eq('is_active', true).order('sort_order', { ascending: true }).order('id', { ascending: true }),
      supabase.from('faqs').select('*').eq('is_published', true).order('sort_order', { ascending: true }).order('id', { ascending: true }),
      supabase.from('instagram_posts').select('*').eq('is_published', true).order('sort_order', { ascending: true }).order('id', { ascending: true }),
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
      throw new Error(`Erreur Supabase lors du chargement initial : ${firstError.message}`);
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

    let initialTrips: TripSummaryRow[] | undefined;
    const tripSummaryMap = new Map<number, TripSummaryRow>();
    if (includeTrips) {
      initialTrips = await hydratePgTripSummaries(publishedTrips.slice(0, 24), catMap);
      for (const t of initialTrips) {
        tripSummaryMap.set(Number(t.id), t);
      }
    }

    const customSectionsTableReady = !customMissing;
    let customSections: Array<{
      id: number;
      title: string;
      description: string;
      sort_order: number;
      is_active: boolean;
      trip_ids: number[];
      trips: TripSummaryRow[];
    }> = [];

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
          const extraHydrated = await hydratePgTripSummaries(missingRawRows, catMap);
          for (const t of extraHydrated) {
            tripSummaryMap.set(Number(t.id), t);
          }
        }
      }

      customSections = activeSecRows.map((s) => {
        const id = Number(s.id);
        const tripIds = linksBySection.get(id) ?? [];
        const trips = includeTrips
          ? tripIds.map((tid) => tripSummaryMap.get(tid)).filter((t): t is TripSummaryRow => Boolean(t))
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

    const siteSettings = sanitizePublicSiteSettings(
      (siteRes.data as Record<string, unknown> | null) ?? null
    );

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

    const homepageSettings = {
      ...DEFAULT_HOMEPAGE_SETTINGS,
      ...(homeRow
        ? Object.fromEntries(
            Object.entries(homeRow).filter(([, v]) => v !== null && v !== undefined)
          )
        : {}),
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
      ...s,
      is_visible: Boolean(s.is_visible),
    }));

    const mobileHeroColumnReady = homeRow
      ? Object.prototype.hasOwnProperty.call(homeRow, 'mobile_hero_image_url')
      : true;

    const testimonialPhotoColumnReady =
      (testRes.data ?? []).length > 0
        ? Object.prototype.hasOwnProperty.call(testRes.data![0] as Record<string, unknown>, 'photo_url')
        : true;

    return {
      siteSettings,
      homepageSettings,
      homepageSections: dbSections.length > 0 ? dbSections : DEFAULT_HOMEPAGE_SECTIONS,
      customSections,
      customSectionsTableReady,
      mobileHeroColumnReady,
      testimonialPhotoColumnReady,
      categories: (catRes.data ?? []).map((c) => ({
        ...c,
        is_active: Boolean(c.is_active),
        is_demo: Boolean(c.is_demo),
        trip_count: counts.get(Number(c.id)) ?? 0,
      })),
      testimonials: (testRes.data ?? []).map((t) => ({
        ...t,
        photo_url: String((t as Record<string, unknown>).photo_url ?? ''),
        is_verified: Boolean(t.is_verified),
        is_published: Boolean(t.is_published),
        is_demo: Boolean(t.is_demo),
      })),
      team: (teamRes.data ?? []).map((m) => ({
        ...m,
        full_bio: String((m as Record<string, unknown>).full_bio ?? ''),
        is_active: Boolean(m.is_active),
        is_demo: Boolean(m.is_demo),
      })),
      faqs: (faqRes.data ?? []).map((f) => ({
        ...f,
        is_published: Boolean(f.is_published),
        is_demo: Boolean(f.is_demo),
      })),
      instagram: (igRes.data ?? []).map((p) => ({
        ...p,
        is_published: Boolean(p.is_published),
        is_demo: Boolean(p.is_demo),
      })),
      totalPublishedTrips: publishedTrips.length,
      ...(includeTrips ? { initialTrips } : {}),
    };
  }

  const siteSettings = db.prepare('SELECT * FROM site_settings WHERE id = 1').get();
  const homeRow = db.prepare('SELECT * FROM homepage_settings WHERE id = 1').get() as Record<string, unknown>;
  const homepageSettings = {
    ...homeRow,
    mobile_hero_image_url: String(homeRow.mobile_hero_image_url ?? ''),
    stats: parseSafeJson(homeRow.stats_json, []),
    why_items: parseSafeJson(homeRow.why_items_json, []),
    pillars: parseSafeJson(homeRow.pillars_json, []),
  };
  const homepageSections = db
    .prepare('SELECT * FROM homepage_sections ORDER BY sort_order ASC, id ASC')
    .all()
    .map((s: Record<string, unknown>) => ({ ...s, is_visible: Boolean(s.is_visible) }));

  const categories = db
    .prepare(`
      SELECT c.*, (
        SELECT COUNT(*) FROM trips t WHERE t.category_id = c.id AND t.status = 'published'
      ) as trip_count
      FROM trip_categories c
      WHERE c.is_active = 1
      ORDER BY c.sort_order ASC, c.id ASC
    `)
    .all()
    .map((c: Record<string, unknown>) => ({ ...c, is_active: Boolean(c.is_active) }));

  const testimonials = db
    .prepare('SELECT * FROM testimonials WHERE is_published = 1 ORDER BY sort_order ASC, id DESC')
    .all()
    .map((t: Record<string, unknown>) => ({
      ...t,
      photo_url: String(t.photo_url ?? ''),
      is_verified: Boolean(t.is_verified),
      is_published: Boolean(t.is_published),
    }));

  const team = db
    .prepare('SELECT * FROM team_members WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all()
    .map((m: Record<string, unknown>) => ({
      ...m,
      full_bio: String(m.full_bio ?? ''),
      is_active: Boolean(m.is_active),
    }));

  const faqs = db
    .prepare('SELECT * FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC, id ASC')
    .all()
    .map((f: Record<string, unknown>) => ({ ...f, is_published: Boolean(f.is_published) }));

  const instagram = db
    .prepare('SELECT * FROM instagram_posts WHERE is_published = 1 ORDER BY sort_order ASC, id ASC')
    .all()
    .map((p: Record<string, unknown>) => ({ ...p, is_published: Boolean(p.is_published) }));

  const totalPublishedRow = db
    .prepare("SELECT COUNT(*) as total FROM trips WHERE status = 'published'")
    .get() as { total: number };

  let initialTrips: TripSummaryRow[] | undefined;
  const tripSummaryMap = new Map<number, TripSummaryRow>();
  if (includeTrips) {
    const tripRows = db
      .prepare(
        `SELECT t.*, COALESCE(c.title, '') as category_title, COALESCE(c.slug, '') as category_slug
         FROM trips t
         LEFT JOIN trip_categories c ON c.id = t.category_id
         WHERE t.status = 'published'
         ORDER BY t.sort_order ASC, t.id DESC
         LIMIT 24`
      )
      .all() as Array<Record<string, unknown>>;
    initialTrips = tripRows.map(hydrateTripSummary);
    for (const t of initialTrips) {
      tripSummaryMap.set(Number(t.id), t);
    }
  }

  const activeCustomSecRows = db
    .prepare('SELECT * FROM custom_homepage_sections WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all() as Array<Record<string, unknown>>;

  const customLinkRows = db
    .prepare(
      `SELECT cst.section_id, cst.trip_id
       FROM custom_homepage_section_trips cst
       INNER JOIN custom_homepage_sections s ON s.id = cst.section_id AND s.is_active = 1
       INNER JOIN trips t ON t.id = cst.trip_id AND t.status = 'published'
       ORDER BY cst.sort_order ASC, cst.id ASC`
    )
    .all() as Array<{ section_id: number; trip_id: number }>;

  const linksBySection = new Map<number, number[]>();
  const missingTripIds = new Set<number>();
  for (const link of customLinkRows) {
    const secId = Number(link.section_id);
    const tripId = Number(link.trip_id);
    const arr = linksBySection.get(secId) ?? [];
    if (!arr.includes(tripId)) arr.push(tripId);
    linksBySection.set(secId, arr);
    if (includeTrips && !tripSummaryMap.has(tripId)) {
      missingTripIds.add(tripId);
    }
  }

  if (includeTrips && missingTripIds.size > 0) {
    const ids = Array.from(missingTripIds);
    const placeholders = ids.map(() => '?').join(',');
    const extraRows = db
      .prepare(
        `SELECT t.*, COALESCE(c.title, '') as category_title, COALESCE(c.slug, '') as category_slug
         FROM trips t
         LEFT JOIN trip_categories c ON c.id = t.category_id
         WHERE t.status = 'published' AND t.id IN (${placeholders})`
      )
      .all(...ids) as Array<Record<string, unknown>>;
    for (const row of extraRows) {
      const hydrated = hydrateTripSummary(row);
      tripSummaryMap.set(Number(hydrated.id), hydrated);
    }
  }

  const customSections = activeCustomSecRows.map((s) => {
    const id = Number(s.id);
    const tripIds = linksBySection.get(id) ?? [];
    const trips = includeTrips
      ? tripIds.map((tid) => tripSummaryMap.get(tid)).filter((t): t is TripSummaryRow => Boolean(t))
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

  return {
    siteSettings,
    homepageSettings,
    homepageSections,
    customSections,
    customSectionsTableReady: true,
    mobileHeroColumnReady: true,
    testimonialPhotoColumnReady: true,
    tripProgramColumnReady: true,
    categories,
    testimonials,
    team,
    faqs,
    instagram,
    totalPublishedTrips: totalPublishedRow.total,
    ...(includeTrips ? { initialTrips } : {}),
  };
}

// =============================================================================
// TRIPS PUBLIC
// =============================================================================
export interface TripsQueryOptions {
  q: string;
  category: string;
  destination: string;
  region: string;
  featured: boolean;
  weekly: boolean;
  special: boolean;
  popular: boolean;
  sort: string;
  page: number;
  limit: number;
}

export async function listPublicTrips(opts: TripsQueryOptions) {
  const supabase = getSupabaseAdmin();
  const offset = (opts.page - 1) * opts.limit;

  if (supabase) {
    await ensureDemoDataSeeded();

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
        if (catErr) throw catErr;
        if (!cat) {
          return { trips: [], total: 0, page: opts.page, limit: opts.limit, totalPages: 1, destinations: [] };
        }
        query = query.eq('category_id', Number(cat.id));
      }
    }
    if (opts.destination) query = query.ilike('destination', `%${escapeLikePattern(opts.destination)}%`);
    if (opts.region) query = query.ilike('region', `%${escapeLikePattern(opts.region)}%`);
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
        opts.page > 1
    );

    const [{ data: rows, count, error }, destRes] = await Promise.all([
      query.range(offset, offset + opts.limit - 1),
      hasFilters
        ? supabase.from('trips').select('destination').eq('status', 'published')
        : Promise.resolve({ data: null, error: null }),
    ]);
    if (error) throw error;
    if (destRes.error) throw destRes.error;

    const total = count ?? 0;
    const rawRows = (rows ?? []) as Array<Record<string, unknown>>;
    let destSource: Array<{ destination?: unknown }>;
    if (destRes.data) {
      destSource = destRes.data as Array<{ destination?: unknown }>;
    } else if (total <= rawRows.length) {
      destSource = rawRows;
    } else {
      const extraDest = await supabase.from('trips').select('destination').eq('status', 'published');
      if (extraDest.error) throw extraDest.error;
      destSource = (extraDest.data ?? []) as Array<{ destination?: unknown }>;
    }

    const trips = await hydratePgTripSummaries(rawRows);
    const destinations = Array.from(
      new Set(destSource.map((r) => String(r.destination ?? '')).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'fr'));

    return {
      trips,
      total,
      page: opts.page,
      limit: opts.limit,
      totalPages: Math.max(1, Math.ceil(total / opts.limit)),
      destinations,
    };
  }

  const conditions: string[] = ["t.status = 'published'"];
  const params: Array<string | number> = [];

  if (opts.q) {
    conditions.push('(t.title LIKE ? OR t.destination LIKE ? OR t.short_description LIKE ? OR t.departure_cities LIKE ?)');
    const like = `%${opts.q}%`;
    params.push(like, like, like, like);
  }
  if (opts.category) {
    if (/^\d+$/.test(opts.category)) {
      conditions.push('t.category_id = ?');
      params.push(Number(opts.category));
    } else {
      conditions.push('c.slug = ?');
      params.push(opts.category);
    }
  }
  if (opts.destination) {
    conditions.push('t.destination LIKE ?');
    params.push(`%${opts.destination}%`);
  }
  if (opts.region) {
    conditions.push('t.region LIKE ?');
    params.push(`%${opts.region}%`);
  }
  if (opts.featured) conditions.push('t.is_featured = 1');
  if (opts.weekly) conditions.push('t.is_weekly = 1');
  if (opts.special) conditions.push('t.is_special_offer = 1');
  if (opts.popular) conditions.push('t.is_popular = 1');

  const whereSql = conditions.join(' AND ');
  const orderSql =
    opts.sort === 'price_asc'
      ? 't.base_price ASC, t.sort_order ASC'
      : opts.sort === 'price_desc'
        ? 't.base_price DESC, t.sort_order ASC'
        : opts.sort === 'recent'
          ? 't.id DESC'
          : 't.sort_order ASC, t.id DESC';

  const countRow = db
    .prepare(
      `SELECT COUNT(*) as total FROM trips t LEFT JOIN trip_categories c ON c.id = t.category_id WHERE ${whereSql}`
    )
    .get(...params) as { total: number };

  const rows = db
    .prepare(
      `SELECT t.*, COALESCE(c.title, '') as category_title, COALESCE(c.slug, '') as category_slug
       FROM trips t
       LEFT JOIN trip_categories c ON c.id = t.category_id
       WHERE ${whereSql}
       ORDER BY ${orderSql}
       LIMIT ? OFFSET ?`
    )
    .all(...params, opts.limit, offset) as Array<Record<string, unknown>>;

  const destinations = db
    .prepare("SELECT DISTINCT destination FROM trips WHERE status = 'published' ORDER BY destination ASC")
    .all()
    .map((r: Record<string, unknown>) => String(r.destination));

  return {
    trips: rows.map(hydrateTripSummary),
    total: countRow.total,
    page: opts.page,
    limit: opts.limit,
    totalPages: Math.max(1, Math.ceil(countRow.total / opts.limit)),
    destinations,
  };
}

export async function getTripDetail(idOrSlug: number | string, includeDrafts = false) {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    let q = supabase.from('trips').select('*');
    if (typeof idOrSlug === 'number') {
      q = q.eq('id', idOrSlug);
    } else {
      q = q.eq('slug', idOrSlug);
    }
    if (!includeDrafts) q = q.eq('status', 'published');
    const { data: row, error } = await q.maybeSingle();
    if (error) throw error;
    if (!row) return null;

    return buildPgTripDetailFromRow(row as Record<string, unknown>);
  }

  return getTripFullByIdOrSlug(idOrSlug, includeDrafts);
}

async function buildPgTripDetailFromRow(row: Record<string, unknown>) {
  const supabase = getSupabaseAdmin()!;
  const tripId = Number(row.id);
  const catId = row.category_id != null ? Number(row.category_id) : null;

  const [catRes, imgRes, depRes, pkgRes, dayRes, hiRes, incRes, excRes, secRes] =
    await Promise.all([
      catId != null
        ? supabase.from('trip_categories').select('id, title, slug').eq('id', catId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase.from('trip_images').select('*').eq('trip_id', tripId).order('is_primary', { ascending: false }).order('sort_order', { ascending: true }).order('id', { ascending: true }),
      supabase.from('trip_departures').select('*').eq('trip_id', tripId).order('sort_order', { ascending: true }).order('id', { ascending: true }),
      supabase.from('trip_packages').select('*').eq('trip_id', tripId).order('sort_order', { ascending: true }).order('id', { ascending: true }),
      supabase.from('trip_itinerary_days').select('*').eq('trip_id', tripId).order('day_number', { ascending: true }).order('id', { ascending: true }),
      supabase.from('trip_highlights').select('*').eq('trip_id', tripId).order('sort_order', { ascending: true }).order('id', { ascending: true }),
      supabase.from('trip_inclusions').select('*').eq('trip_id', tripId).order('sort_order', { ascending: true }).order('id', { ascending: true }),
      supabase.from('trip_exclusions').select('*').eq('trip_id', tripId).order('sort_order', { ascending: true }).order('id', { ascending: true }),
      supabase.from('trip_sections').select('*').eq('trip_id', tripId).order('sort_order', { ascending: true }).order('id', { ascending: true }),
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
    secRes.error;
  if (childError) throw childError;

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

  return {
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
    full_description: String(row.full_description ?? ''),
    program_text: String(row.program_text ?? ''),
    program_column_ready: Object.prototype.hasOwnProperty.call(row, 'program_text'),
    seo_title: String(row.seo_title ?? ''),
    seo_description: String(row.seo_description ?? ''),
    cancellation_policy: String(row.cancellation_policy ?? ''),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
    images,
    departures,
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
      label: String(r.label),
      sort_order: Number(r.sort_order ?? 0),
    })),
    exclusions: (excRes.data ?? []).map((r) => ({
      id: Number(r.id),
      label: String(r.label),
      sort_order: Number(r.sort_order ?? 0),
    })),
    sections: (secRes.data ?? []).map((r) => ({
      id: Number(r.id),
      block_type: String(r.block_type),
      title: String(r.title),
      payload: (r.payload as Record<string, unknown>) ?? {},
      is_visible: Boolean(r.is_visible),
      sort_order: Number(r.sort_order ?? 0),
    })),
  };
}

export async function getTripDetailWithSimilar(slug: string) {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: row, error } = await supabase
      .from('trips')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();
    if (error) throw error;
    if (!row) return null;

    const tripId = Number(row.id);
    const categoryId = row.category_id != null ? Number(row.category_id) : null;

    const [trip, similarTrips] = await Promise.all([
      buildPgTripDetailFromRow(row as Record<string, unknown>),
      getSimilarTrips(tripId, categoryId),
    ]);
    return { trip, similarTrips };
  }

  const trip = getTripFullByIdOrSlug(slug, false);
  if (!trip) return null;
  const similarTrips = await getSimilarTrips(trip.id, trip.category_id ?? null);
  return { trip, similarTrips };
}

export async function getSimilarTrips(tripId: number, categoryId: number | null) {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: rows, error } = await supabase
      .from('trips')
      .select(
        'id, category_id, title, slug, short_description, destination, region, itinerary_steps, duration_label, participants_range, departure_cities, promo_banner_text, base_price, old_price, offer_valid_until, status, is_featured, is_weekly, is_special_offer, is_popular, sort_order, is_demo'
      )
      .eq('status', 'published')
      .neq('id', tripId)
      .order('sort_order', { ascending: true })
      .limit(12);
    if (error) throw error;

    const sorted = (rows ?? []).sort((a, b) => {
      const aMatch = categoryId != null && Number(a.category_id) === categoryId ? 0 : 1;
      const bMatch = categoryId != null && Number(b.category_id) === categoryId ? 0 : 1;
      return aMatch - bMatch;
    });
    return hydratePgTripSummaries(sorted.slice(0, 3) as Array<Record<string, unknown>>);
  }

  const similarRows = db
    .prepare(
      `SELECT t.*, COALESCE(c.title, '') as category_title, COALESCE(c.slug, '') as category_slug
       FROM trips t
       LEFT JOIN trip_categories c ON c.id = t.category_id
       WHERE t.status = 'published' AND t.id != ?
       ORDER BY (CASE WHEN t.category_id = ? THEN 0 ELSE 1 END), t.sort_order ASC
       LIMIT 3`
    )
    .all(tripId, categoryId ?? -1) as Array<Record<string, unknown>>;

  return similarRows.map(hydrateTripSummary);
}

// =============================================================================
// BOOKINGS & TESTIMONIALS PUBLIC
// =============================================================================
export async function createPublicBooking(input: {
  source: 'web' | 'devis_prive';
  tripIdRaw: number | null;
  packageIdRaw: number | null;
  customDestination: string;
  budgetLabel: string;
  departureLabel: string;
  participantsCount: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerNotes: string;
}): Promise<{
  status: number;
  body: Record<string, unknown>;
}> {
  const supabase = getSupabaseAdmin();
  let tripTitleSnapshot = 'Demande de voyage privé sur-mesure';
  let packageNameSnapshot = '';
  let referencePriceSnapshot = 0;
  let verifiedTripId: number | null = null;
  let verifiedPackageId: number | null = null;

  if (input.source === 'web') {
    if (!input.tripIdRaw) {
      return { status: 400, body: { error: 'Voyage sélectionné manquant.' } };
    }

    if (supabase) {
      const { data: trip } = await supabase
        .from('trips')
        .select('id, title, base_price')
        .eq('id', input.tripIdRaw)
        .eq('status', 'published')
        .maybeSingle();

      if (!trip) {
        return { status: 404, body: { error: "Le voyage demandé n'est plus disponible." } };
      }

      verifiedTripId = Number(trip.id);
      tripTitleSnapshot = String(trip.title);
      referencePriceSnapshot = Number(trip.base_price);

      if (input.packageIdRaw) {
        const { data: pkg } = await supabase
          .from('trip_packages')
          .select('id, name, price')
          .eq('id', input.packageIdRaw)
          .eq('trip_id', verifiedTripId)
          .maybeSingle();
        if (pkg) {
          verifiedPackageId = Number(pkg.id);
          packageNameSnapshot = String(pkg.name);
          referencePriceSnapshot = Number(pkg.price);
        }
      }
    } else {
      const trip = db
        .prepare("SELECT id, title, base_price FROM trips WHERE id = ? AND status = 'published'")
        .get(input.tripIdRaw) as { id: number; title: string; base_price: number } | undefined;

      if (!trip) {
        return { status: 404, body: { error: "Le voyage demandé n'est plus disponible." } };
      }

      verifiedTripId = trip.id;
      tripTitleSnapshot = trip.title;
      referencePriceSnapshot = trip.base_price;

      if (input.packageIdRaw) {
        const pkg = db
          .prepare('SELECT id, name, price FROM trip_packages WHERE id = ? AND trip_id = ?')
          .get(input.packageIdRaw, trip.id) as { id: number; name: string; price: number } | undefined;
        if (pkg) {
          verifiedPackageId = pkg.id;
          packageNameSnapshot = pkg.name;
          referencePriceSnapshot = pkg.price;
        }
      }
    }
  } else {
    tripTitleSnapshot = input.customDestination
      ? `Voyage privé sur-mesure — ${input.customDestination}`
      : 'Demande de voyage privé sur-mesure';
    packageNameSnapshot = input.budgetLabel || 'Devis personnalisé';
  }

  let newId = 0;
  if (supabase) {
    const { data, error } = await supabase
      .from('bookings')
      .insert({
        trip_id: verifiedTripId,
        package_id: verifiedPackageId,
        trip_title_snapshot: tripTitleSnapshot,
        package_name_snapshot: packageNameSnapshot,
        reference_price_snapshot: referencePriceSnapshot,
        departure_label: input.departureLabel,
        participants_count: input.participantsCount,
        customer_name: input.customerName,
        customer_phone: input.customerPhone,
        customer_email: input.customerEmail,
        customer_notes: input.customerNotes,
        internal_notes: '',
        status: 'nouvelle',
        source: input.source,
      })
      .select('id')
      .single();
    if (error) throw error;
    newId = Number(data.id);
  } else {
    const insert = db
      .prepare(`
        INSERT INTO bookings (
          trip_id, package_id, trip_title_snapshot, package_name_snapshot,
          reference_price_snapshot, departure_label, participants_count,
          customer_name, customer_phone, customer_email, customer_notes,
          status, source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'nouvelle', ?)
      `)
      .run(
        verifiedTripId,
        verifiedPackageId,
        tripTitleSnapshot,
        packageNameSnapshot,
        referencePriceSnapshot,
        input.departureLabel,
        input.participantsCount,
        input.customerName,
        input.customerPhone,
        input.customerEmail,
        input.customerNotes,
        input.source
      );
    newId = Number(insert.lastInsertRowid);
  }

  return {
    status: 201,
    body: {
      id: newId,
      message:
        'Votre demande de réservation a bien été transmise à SMART ORGA. Un conseiller vous contactera prochainement pour confirmer les disponibilités.',
      snapshot: {
        trip_title: tripTitleSnapshot,
        package_name: packageNameSnapshot,
        reference_price: referencePriceSnapshot,
      },
    },
  };
}

export async function createPublicTestimonial(input: {
  authorName: string;
  authorCity: string;
  tripTitle: string;
  rating: number;
  comment: string;
  formattedDate: string;
}) {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from('testimonials').insert({
      author_name: input.authorName,
      author_city: input.authorCity,
      trip_title: input.tripTitle,
      rating: input.rating,
      comment: input.comment,
      published_date: input.formattedDate,
      is_verified: false,
      is_published: false,
      sort_order: 99,
    });
    if (error) throw error;
    return;
  }

  db.prepare(
    'INSERT INTO testimonials (author_name, author_city, trip_title, rating, comment, published_date, is_verified, is_published, sort_order) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 99)'
  ).run(input.authorName, input.authorCity, input.tripTitle, input.rating, input.comment, input.formattedDate);
}

// =============================================================================
// ADMIN OVERVIEW & TRIPS
// =============================================================================
export async function getAdminOverview() {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const [tripsRes, bookingsRes, recentRes] = await Promise.all([
      supabase.from('trips').select('status'),
      supabase.from('bookings').select('status'),
      supabase.from('bookings').select('*').order('id', { ascending: false }).limit(6),
    ]);

    const overviewError = tripsRes.error || bookingsRes.error || recentRes.error;
    if (overviewError) throw overviewError;

    const tList = tripsRes.data ?? [];
    const bList = bookingsRes.data ?? [];
    return {
      kpis: {
        totalTrips: tList.length,
        publishedTrips: tList.filter((t) => t.status === 'published').length,
        draftTrips: tList.filter((t) => t.status === 'draft').length,
        totalBookings: bList.length,
        newBookings: bList.filter((b) => b.status === 'nouvelle').length,
        confirmedBookings: bList.filter((b) => b.status === 'confirmee').length,
        pendingBookings: bList.filter((b) => b.status === 'en_cours').length,
      },
      recentBookings: recentRes.data ?? [],
    };
  }

  const tripStats = db
    .prepare(`
      SELECT
        COUNT(*) as totalTrips,
        SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as publishedTrips,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draftTrips
      FROM trips
    `)
    .get() as Record<string, number>;

  const bookingStats = db
    .prepare(`
      SELECT
        COUNT(*) as totalBookings,
        SUM(CASE WHEN status = 'nouvelle' THEN 1 ELSE 0 END) as newBookings,
        SUM(CASE WHEN status = 'confirmee' THEN 1 ELSE 0 END) as confirmedBookings,
        SUM(CASE WHEN status = 'en_cours' THEN 1 ELSE 0 END) as pendingBookings
      FROM bookings
    `)
    .get() as Record<string, number>;

  const recentBookings = db.prepare('SELECT * FROM bookings ORDER BY id DESC LIMIT 6').all();
  return {
    kpis: {
      totalTrips: Number(tripStats.totalTrips ?? 0),
      publishedTrips: Number(tripStats.publishedTrips ?? 0),
      draftTrips: Number(tripStats.draftTrips ?? 0),
      totalBookings: Number(bookingStats.totalBookings ?? 0),
      newBookings: Number(bookingStats.newBookings ?? 0),
      confirmedBookings: Number(bookingStats.confirmedBookings ?? 0),
      pendingBookings: Number(bookingStats.pendingBookings ?? 0),
    },
    recentBookings,
  };
}

export async function listAdminTrips() {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: rows, error } = await supabase
      .from('trips')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: false });
    if (error) throw error;
    return hydratePgTripSummaries((rows ?? []) as Array<Record<string, unknown>>);
  }

  const rows = db
    .prepare(
      `SELECT t.*, COALESCE(c.title, '') as category_title, COALESCE(c.slug, '') as category_slug
       FROM trips t
       LEFT JOIN trip_categories c ON c.id = t.category_id
       ORDER BY t.sort_order ASC, t.id DESC`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map(hydrateTripSummary);
}

export async function saveTripRecord(payload: TripWritePayload, existingId?: number): Promise<number> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return saveTrip(payload, existingId);
  }

  const baseSlug = slugify(payload.slug?.trim() || payload.title);
  let uniqueSlug = baseSlug;
  let counter = 2;
  while (true) {
    const { data: clash } = await supabase
      .from('trips')
      .select('id')
      .eq('slug', uniqueSlug)
      .maybeSingle();
    if (!clash || (existingId !== undefined && Number(clash.id) === existingId)) break;
    uniqueSlug = `${baseSlug}-${counter++}`;
  }

  const normalizedPackages = normalizeSingleDefaultPackage(
    (payload.packages ?? [])
      .filter((p) => p.name.trim())
      .map((pkg, idx) => ({
        name: pkg.name.trim(),
        description: pkg.description ?? '',
        price: Math.max(0, Math.round(Number(pkg.price) || 0)),
        old_price:
          pkg.old_price != null && Number(pkg.old_price) > 0
            ? Math.round(Number(pkg.old_price))
            : null,
        included_services: pkg.included_services ?? '',
        conditions: pkg.conditions ?? '',
        is_default: Boolean(pkg.is_default),
        sort_order: pkg.sort_order ?? idx,
      }))
  );
  const derivedPrice = computePriceFromPackages(
    normalizedPackages,
    payload.base_price,
    payload.old_price
  );

  const baseTripRow = {
    category_id: payload.category_id ?? null,
    title: payload.title.trim(),
    slug: uniqueSlug,
    short_description: (payload.short_description ?? '').trim(),
    full_description: (payload.full_description ?? '').trim(),
    destination: payload.destination.trim(),
    region: (payload.region ?? '').trim(),
    itinerary_steps: payload.itinerary_steps ?? [],
    duration_label: (payload.duration_label ?? '').trim(),
    participants_range: (payload.participants_range ?? '').trim(),
    departure_cities: (payload.departure_cities ?? '').trim(),
    promo_banner_text: (payload.promo_banner_text ?? '').trim(),
    base_price: derivedPrice.base_price,
    old_price: derivedPrice.old_price,
    offer_valid_until: normalizeDateOrNull(payload.offer_valid_until),
    status: payload.status === 'published' ? 'published' : 'draft',
    is_featured: Boolean(payload.is_featured),
    is_weekly: Boolean(payload.is_weekly),
    is_special_offer: Boolean(payload.is_special_offer),
    is_popular: Boolean(payload.is_popular),
    sort_order: Number(payload.sort_order ?? 0),
    seo_title: (payload.seo_title ?? '').trim(),
    seo_description: (payload.seo_description ?? '').trim(),
    cancellation_policy: (payload.cancellation_policy ?? '').trim(),
  };

  const hasProgramTextField = Object.prototype.hasOwnProperty.call(payload, 'program_text');
  const programTextValue = (payload.program_text ?? '').trim();

  const tripRowWithSchedule = {
    ...baseTripRow,
    departure_mode: normalizeDepartureMode(payload.departure_mode),
    recurrence_days: normalizeRecurrenceDays(payload.recurrence_days),
    recurrence_start: normalizeDateOrNull(payload.recurrence_start),
    recurrence_end: normalizeDateOrNull(payload.recurrence_end),
  };

  const tripRowWithProgram = hasProgramTextField
    ? { ...tripRowWithSchedule, program_text: programTextValue }
    : tripRowWithSchedule;

  const isMissingProgramTextColumnError = (err: unknown): boolean => {
    if (!err || typeof err !== 'object') return false;
    const e = err as { code?: string; message?: string; details?: string };
    const code = String(e.code ?? '');
    const msg = `${e.message ?? ''} ${e.details ?? ''}`.toLowerCase();
    return (code === 'PGRST204' || code === '42703') && msg.includes('program_text');
  };

  let programColumnMissing = false;

  const childTables = [
    'trip_images',
    'trip_departures',
    'trip_packages',
    'trip_itinerary_days',
    'trip_highlights',
    'trip_inclusions',
    'trip_exclusions',
    'trip_sections',
  ] as const;

  let prevTripRow: Record<string, unknown> | null = null;
  let prevChildren: Record<string, Array<Record<string, unknown>>> = {};

  let tripId = existingId;
  if (tripId !== undefined) {
    const { data: existingTrip, error: fetchErr } = await supabase
      .from('trips')
      .select('*')
      .eq('id', tripId)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!existingTrip) {
      throw Object.assign(new Error('Voyage introuvable.'), { status: 404 });
    }
    prevTripRow = existingTrip as Record<string, unknown>;

    const snapshots = await Promise.all(
      childTables.map((tbl) => supabase.from(tbl).select('*').eq('trip_id', tripId!))
    );
    childTables.forEach((tbl, idx) => {
      if (snapshots[idx].error) throw snapshots[idx].error;
      prevChildren[tbl] = (snapshots[idx].data ?? []) as Array<Record<string, unknown>>;
    });

    let { error: updErr } = await supabase
      .from('trips')
      .update(tripRowWithProgram)
      .eq('id', tripId);
    if (updErr && isMissingProgramTextColumnError(updErr)) {
      if (programTextValue !== '' && !payload.preserve_legacy_itinerary_days) {
        throw new StoreError(
          "Impossible d'enregistrer le programme : la colonne program_text est absente de la table trips dans Supabase.",
          409,
          "Exécutez le fichier supabase/migrations/011_trip_program_text.sql dans l'éditeur SQL Supabase, puis réessayez."
        );
      }
      programColumnMissing = true;
      const retry = await supabase.from('trips').update(tripRowWithSchedule).eq('id', tripId);
      updErr = retry.error;
    }
    if (updErr && isMissingColumnError(updErr)) {
      const fallbackRow =
        hasProgramTextField && !programColumnMissing
          ? { ...baseTripRow, program_text: programTextValue }
          : baseTripRow;
      const retry = await supabase.from('trips').update(fallbackRow).eq('id', tripId);
      updErr = retry.error;
      if (updErr && isMissingProgramTextColumnError(updErr)) {
        if (programTextValue !== '' && !payload.preserve_legacy_itinerary_days) {
          throw new StoreError(
            "Impossible d'enregistrer le programme : la colonne program_text est absente de la table trips dans Supabase.",
            409,
            "Exécutez le fichier supabase/migrations/011_trip_program_text.sql dans l'éditeur SQL Supabase, puis réessayez."
          );
        }
        programColumnMissing = true;
        const retry2 = await supabase.from('trips').update(baseTripRow).eq('id', tripId);
        updErr = retry2.error;
      }
    }
    if (updErr) throw updErr;

    const shouldPreserveLegacyDays =
      programColumnMissing || Boolean(payload.preserve_legacy_itinerary_days);
    const tablesToDelete = shouldPreserveLegacyDays
      ? childTables.filter((tbl) => tbl !== 'trip_itinerary_days')
      : childTables;

    const delResults = await Promise.all(
      tablesToDelete.map((tbl) => supabase.from(tbl).delete().eq('trip_id', tripId!))
    );
    const delFail = delResults.find((r) => r.error);
    if (delFail?.error) {
      // Restauration défensive du voyage et des enfants en cas d'échec partiel de suppression
      await supabase.from('trips').update(prevTripRow).eq('id', tripId);
      for (const tbl of tablesToDelete) {
        const rows = prevChildren[tbl];
        if (rows && rows.length > 0) {
          await supabase.from(tbl).upsert(rows);
        }
      }
      throw delFail.error;
    }
  } else {
    let { data, error } = await supabase
      .from('trips')
      .insert(tripRowWithProgram)
      .select('id')
      .single();
    if (error && isMissingProgramTextColumnError(error)) {
      if (programTextValue !== '' && !payload.preserve_legacy_itinerary_days) {
        throw new StoreError(
          "Impossible d'enregistrer le programme : la colonne program_text est absente de la table trips dans Supabase.",
          409,
          "Exécutez le fichier supabase/migrations/011_trip_program_text.sql dans l'éditeur SQL Supabase, puis réessayez."
        );
      }
      programColumnMissing = true;
      const retry = await supabase
        .from('trips')
        .insert(tripRowWithSchedule)
        .select('id')
        .single();
      data = retry.data;
      error = retry.error;
    }
    if (error && isMissingColumnError(error)) {
      const fallbackRow =
        hasProgramTextField && !programColumnMissing
          ? { ...baseTripRow, program_text: programTextValue }
          : baseTripRow;
      const retry = await supabase.from('trips').insert(fallbackRow).select('id').single();
      data = retry.data;
      error = retry.error;
      if (error && isMissingProgramTextColumnError(error)) {
        if (programTextValue !== '' && !payload.preserve_legacy_itinerary_days) {
          throw new StoreError(
            "Impossible d'enregistrer le programme : la colonne program_text est absente de la table trips dans Supabase.",
            409,
            "Exécutez le fichier supabase/migrations/011_trip_program_text.sql dans l'éditeur SQL Supabase, puis réessayez."
          );
        }
        programColumnMissing = true;
        const retry2 = await supabase.from('trips').insert(baseTripRow).select('id').single();
        data = retry2.data;
        error = retry2.error;
      }
    }
    if (error || !data) throw error ?? new Error('Impossible de créer le voyage.');
    tripId = Number(data.id);
  }

  const images = payload.images ?? [];
  const hasPrimaryImg = images.some((x) => x.is_primary);
  const allowedBlockTypes = new Set(['text', 'image_text', 'gallery', 'highlights', 'faq', 'info']);

  const ops: Array<PromiseLike<{ error: unknown }>> = [];
  if (images.length > 0) {
    ops.push(
      supabase.from('trip_images').insert(
        images.map((img, idx) => ({
          trip_id: tripId!,
          url_thumb: img.url_thumb,
          url_card: img.url_card || img.url_thumb,
          url_large: img.url_large || img.url_card || img.url_thumb,
          alt_text: img.alt_text ?? '',
          is_primary: img.is_primary ? true : idx === 0 && !hasPrimaryImg,
          sort_order: img.sort_order ?? idx,
        }))
      )
    );
  }
  const departures = dedupeDeparturesForSave(payload.departures ?? []);
  if (departures.length > 0) {
    ops.push(
      supabase.from('trip_departures').insert(
        departures.map((dep) => ({
          trip_id: tripId!,
          departure_date: normalizeDateOrNull(dep.departure_date),
          label: dep.label,
          seats_info: dep.seats_info,
          is_active: dep.is_active,
          sort_order: dep.sort_order,
        }))
      )
    );
  }
  if (normalizedPackages.length > 0) {
    ops.push(
      supabase.from('trip_packages').insert(
        normalizedPackages.map((pkg) => ({
          trip_id: tripId!,
          name: pkg.name,
          description: pkg.description,
          price: pkg.price,
          old_price: pkg.old_price,
          included_services: pkg.included_services,
          conditions: pkg.conditions,
          is_default: pkg.is_default,
          sort_order: pkg.sort_order,
        }))
      )
    );
  }
  const days = (payload.itinerary_days ?? []).filter((d) => d.title.trim());
  if (!programColumnMissing && !payload.preserve_legacy_itinerary_days && days.length > 0) {
    ops.push(
      supabase.from('trip_itinerary_days').insert(
        days.map((day, idx) => ({
          trip_id: tripId!,
          day_number: day.day_number || idx + 1,
          title: day.title.trim(),
          description: day.description ?? '',
          activities: day.activities ?? [],
          image_url: day.image_url ?? '',
        }))
      )
    );
  }
  const highlights = (payload.highlights ?? []).filter((h) => h.label.trim());
  if (highlights.length > 0) {
    ops.push(
      supabase.from('trip_highlights').insert(
        highlights.map((h, idx) => ({
          trip_id: tripId!,
          label: h.label.trim(),
          sort_order: h.sort_order ?? idx,
        }))
      )
    );
  }
  const inclusions = (payload.inclusions ?? []).filter((h) => h.label.trim());
  if (inclusions.length > 0) {
    ops.push(
      supabase.from('trip_inclusions').insert(
        inclusions.map((h, idx) => ({
          trip_id: tripId!,
          label: h.label.trim(),
          sort_order: h.sort_order ?? idx,
        }))
      )
    );
  }
  const exclusions = (payload.exclusions ?? []).filter((h) => h.label.trim());
  if (exclusions.length > 0) {
    ops.push(
      supabase.from('trip_exclusions').insert(
        exclusions.map((h, idx) => ({
          trip_id: tripId!,
          label: h.label.trim(),
          sort_order: h.sort_order ?? idx,
        }))
      )
    );
  }
  const sections = (payload.sections ?? []).filter(
    (s) => s.title.trim() && allowedBlockTypes.has(s.block_type)
  );
  if (sections.length > 0) {
    ops.push(
      supabase.from('trip_sections').insert(
        sections.map((sec, idx) => ({
          trip_id: tripId!,
          block_type: sec.block_type,
          title: sec.title.trim(),
          payload: sec.payload ?? {},
          is_visible: sec.is_visible !== false,
          sort_order: sec.sort_order ?? idx,
        }))
      )
    );
  }

  const results = await Promise.all(ops);
  const failed = results.find((r) => r.error);
  if (failed) {
    // Restauration défensive en cas d'échec d'insertion d'une table enfant
    if (existingId !== undefined && prevTripRow) {
      await Promise.all(childTables.map((tbl) => supabase.from(tbl).delete().eq('trip_id', tripId!)));
      await supabase.from('trips').update(prevTripRow).eq('id', tripId!);
      for (const tbl of childTables) {
        const rows = prevChildren[tbl];
        if (rows && rows.length > 0) {
          await supabase.from(tbl).insert(rows);
        }
      }
    } else if (existingId === undefined) {
      await supabase.from('trips').delete().eq('id', tripId!);
    }
    throw failed.error;
  }
  if (existingId !== undefined && prevChildren) {
    const oldUrls: string[] = [];
    for (const r of prevChildren.trip_images ?? []) {
      oldUrls.push(String(r.url_thumb ?? ''), String(r.url_card ?? ''), String(r.url_large ?? ''));
    }
    for (const r of prevChildren.trip_itinerary_days ?? []) {
      oldUrls.push(String(r.image_url ?? ''));
    }
    if (oldUrls.length > 0) {
      await removeUnreferencedStorageUrls(oldUrls);
    }
  }
  return tripId;
}

export async function patchTripFlags(id: number, body: Record<string, unknown>): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: current, error: fetchErr } = await supabase
      .from('trips')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!current) return false;
    const updateData = {
      status:
        body.status === 'published' || body.status === 'draft' ? body.status : current.status,
      is_featured: typeof body.is_featured === 'boolean' ? body.is_featured : current.is_featured,
      is_weekly: typeof body.is_weekly === 'boolean' ? body.is_weekly : current.is_weekly,
      is_special_offer:
        typeof body.is_special_offer === 'boolean'
          ? body.is_special_offer
          : current.is_special_offer,
      is_popular: typeof body.is_popular === 'boolean' ? body.is_popular : current.is_popular,
      sort_order:
        typeof body.sort_order === 'number' ? Math.round(body.sort_order) : current.sort_order,
    };
    const { error } = await supabase.from('trips').update(updateData).eq('id', id);
    if (error) throw error;
    return true;
  }

  const current = db.prepare('SELECT * FROM trips WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!current) return false;

  const status =
    body.status === 'published' || body.status === 'draft' ? body.status : String(current.status);
  const is_featured =
    typeof body.is_featured === 'boolean' ? (body.is_featured ? 1 : 0) : Number(current.is_featured);
  const is_weekly =
    typeof body.is_weekly === 'boolean' ? (body.is_weekly ? 1 : 0) : Number(current.is_weekly);
  const is_special_offer =
    typeof body.is_special_offer === 'boolean'
      ? body.is_special_offer
        ? 1
        : 0
      : Number(current.is_special_offer);
  const is_popular =
    typeof body.is_popular === 'boolean' ? (body.is_popular ? 1 : 0) : Number(current.is_popular);
  const sort_order =
    typeof body.sort_order === 'number' ? Math.round(body.sort_order) : Number(current.sort_order);

  db.prepare(
    `UPDATE trips SET status = ?, is_featured = ?, is_weekly = ?, is_special_offer = ?, is_popular = ?, sort_order = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(status, is_featured, is_weekly, is_special_offer, is_popular, sort_order, id);
  return true;
}

export async function deleteTripRecord(id: number): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const [imgRes, dayRes] = await Promise.all([
      supabase.from('trip_images').select('url_thumb, url_card, url_large').eq('trip_id', id),
      supabase.from('trip_itinerary_days').select('image_url').eq('trip_id', id),
    ]);
    const oldUrls: string[] = [];
    for (const r of imgRes.data ?? []) {
      oldUrls.push(String(r.url_thumb ?? ''), String(r.url_card ?? ''), String(r.url_large ?? ''));
    }
    for (const r of dayRes.data ?? []) {
      oldUrls.push(String(r.image_url ?? ''));
    }

    const { error } = await supabase.from('trips').delete().eq('id', id);
    if (error) throw error;
    if (oldUrls.length > 0) {
      await removeUnreferencedStorageUrls(oldUrls);
    }
    return;
  }
  db.prepare('DELETE FROM trips WHERE id = ?').run(id);
}

// =============================================================================
// CATEGORIES
// =============================================================================
export async function listAdminCategories() {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('trip_categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((c) => ({ ...c, is_active: Boolean(c.is_active) }));
  }
  return db
    .prepare('SELECT * FROM trip_categories ORDER BY sort_order ASC, id ASC')
    .all()
    .map((c: Record<string, unknown>) => ({ ...c, is_active: Boolean(c.is_active) }));
}

export async function createCategory(b: Record<string, unknown>): Promise<number> {
  const title = String(b.title ?? '').trim();
  const slug = slugify(String(b.slug ?? '') || title);
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('trip_categories')
      .insert({
        title,
        slug,
        description: String(b.description ?? '').trim(),
        image_url: String(b.image_url ?? '').trim(),
        sort_order: Number(b.sort_order ?? 0),
        is_active: b.is_active !== false,
      })
      .select('id')
      .single();
    if (error) throw error;
    return Number(data.id);
  }
  const r = db
    .prepare(
      'INSERT INTO trip_categories (title, slug, description, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(title, slug, String(b.description ?? '').trim(), String(b.image_url ?? '').trim(), Number(b.sort_order ?? 0), b.is_active === false ? 0 : 1);
  return Number(r.lastInsertRowid);
}

export async function updateCategory(id: number, b: Record<string, unknown>): Promise<boolean> {
  const title = String(b.title ?? '').trim();
  const slug = slugify(String(b.slug ?? '') || title);
  const nextImageUrl = String(b.image_url ?? '').trim();
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: prev } = await supabase
      .from('trip_categories')
      .select('image_url')
      .eq('id', id)
      .maybeSingle();
    const { data, error } = await supabase
      .from('trip_categories')
      .update({
        title,
        slug,
        description: String(b.description ?? '').trim(),
        image_url: nextImageUrl,
        sort_order: Number(b.sort_order ?? 0),
        is_active: b.is_active !== false,
      })
      .eq('id', id)
      .select('id');
    if (error) throw error;
    if ((data ?? []).length === 0) return false;
    if (prev?.image_url && prev.image_url !== nextImageUrl) {
      await removeUnreferencedStorageUrls([String(prev.image_url)]);
    }
    return true;
  }
  const r = db.prepare(
    'UPDATE trip_categories SET title = ?, slug = ?, description = ?, image_url = ?, sort_order = ?, is_active = ? WHERE id = ?'
  ).run(title, slug, String(b.description ?? '').trim(), nextImageUrl, Number(b.sort_order ?? 0), b.is_active === false ? 0 : 1, id);
  return Number(r.changes ?? 0) > 0;
}

export async function deleteCategory(id: number): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: prev } = await supabase
      .from('trip_categories')
      .select('image_url')
      .eq('id', id)
      .maybeSingle();
    const { error } = await supabase.from('trip_categories').delete().eq('id', id);
    if (error) throw error;
    if (prev?.image_url) {
      await removeUnreferencedStorageUrls([String(prev.image_url)]);
    }
    return;
  }
  db.prepare('DELETE FROM trip_categories WHERE id = ?').run(id);
}

// =============================================================================
// HOMEPAGE
// =============================================================================
function sanitizeOptionalImageUrl(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return s;
  } catch {
    // Reject invalid URLs
  }
  return '';
}

function isMissingMobileHeroImageColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string };
  const code = String(e.code ?? '');
  const msg = `${e.message ?? ''} ${e.details ?? ''}`.toLowerCase();
  return (code === 'PGRST204' || code === '42703') && msg.includes('mobile_hero_image_url');
}

export class StoreError extends Error {
  status: number;
  detail?: string;

  constructor(message: string, status = 400, detail?: string) {
    super(message);
    this.name = 'StoreError';
    this.status = status;
    this.detail = detail;
  }
}

export interface UpdateHomepageResult {
  mobile_hero_image_url: string;
  mobileHeroColumnReady: boolean;
}

const MISSING_MOBILE_HERO_MESSAGE =
  "Impossible d'enregistrer l'image Hero mobile : la colonne mobile_hero_image_url est absente de la table homepage_settings dans Supabase.";
const MISSING_MOBILE_HERO_DETAIL =
  "Exécutez le fichier supabase/migrations/008_mobile_hero_image.sql dans l'éditeur SQL Supabase, puis réessayez.";

export async function updateHomepage(
  settings: Record<string, unknown> | undefined,
  sections: Array<Record<string, unknown>> | undefined
): Promise<UpdateHomepageResult> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    let finalMobileHeroUrl = '';
    let mobileHeroColumnReady = true;

    if (settings) {
      const hasMobileHeroField = Object.prototype.hasOwnProperty.call(
        settings,
        'mobile_hero_image_url'
      );
      const rawMobileHeroUrl = hasMobileHeroField
        ? String(settings.mobile_hero_image_url ?? '').trim()
        : '';
      const nextMobileHeroUrl = hasMobileHeroField
        ? sanitizeOptionalImageUrl(rawMobileHeroUrl)
        : '';

      if (hasMobileHeroField && rawMobileHeroUrl !== '' && nextMobileHeroUrl === '') {
        throw new StoreError(
          "L'URL de l'image de fond Hero mobile est invalide.",
          400,
          'Utilisez une image téléversée via le bouton « Importer une image » (JPG, PNG, WebP ou AVIF).'
        );
      }

      let prevMobileHeroUrl = '';
      if (hasMobileHeroField) {
        const { data: prevRow, error: prevErr } = await supabase
          .from('homepage_settings')
          .select('mobile_hero_image_url')
          .eq('id', 1)
          .maybeSingle();
        if (prevErr && isMissingMobileHeroImageColumnError(prevErr)) {
          mobileHeroColumnReady = false;
          if (nextMobileHeroUrl !== '') {
            throw new StoreError(
              MISSING_MOBILE_HERO_MESSAGE,
              409,
              MISSING_MOBILE_HERO_DETAIL
            );
          }
        } else if (prevErr) {
          throw prevErr;
        } else if (prevRow) {
          prevMobileHeroUrl = String(
            (prevRow as Record<string, unknown>).mobile_hero_image_url ?? ''
          );
        }
      }

      const payload: Record<string, unknown> = {
        hero_badge: String(settings.hero_badge ?? ''),
        hero_description: String(settings.hero_description ?? ''),
        hero_primary_cta_label: String(settings.hero_primary_cta_label ?? ''),
        hero_secondary_cta_label: String(settings.hero_secondary_cta_label ?? ''),
        stats_json: settings.stats ?? [],
        featured_kicker: String(settings.featured_kicker ?? ''),
        featured_title: String(settings.featured_title ?? ''),
        featured_subtitle: String(settings.featured_subtitle ?? ''),
        weekly_title: String(settings.weekly_title ?? ''),
        weekly_subtitle: String(settings.weekly_subtitle ?? ''),
        category_showcase_id:
          settings.category_showcase_id != null &&
          Number.isInteger(Number(settings.category_showcase_id)) &&
          Number(settings.category_showcase_id) > 0
            ? Number(settings.category_showcase_id)
            : null,
        special_offers_title: String(settings.special_offers_title ?? ''),
        special_offers_subtitle: String(settings.special_offers_subtitle ?? ''),
        private_badge: String(settings.private_badge ?? ''),
        private_title: String(settings.private_title ?? ''),
        private_description: String(settings.private_description ?? ''),
        private_cta_label: String(settings.private_cta_label ?? ''),
        why_kicker: String(settings.why_kicker ?? ''),
        why_title: String(settings.why_title ?? ''),
        why_subtitle: String(settings.why_subtitle ?? ''),
        why_items_json: settings.why_items ?? [],
        team_kicker: String(settings.team_kicker ?? ''),
        team_title: String(settings.team_title ?? ''),
        team_subtitle: String(settings.team_subtitle ?? ''),
        pillars_title: String(settings.pillars_title ?? ''),
        pillars_json: settings.pillars ?? [],
        testimonials_badge: String(settings.testimonials_badge ?? ''),
        testimonials_title: String(settings.testimonials_title ?? ''),
        testimonials_subtitle: String(settings.testimonials_subtitle ?? ''),
        instagram_title: String(settings.instagram_title ?? ''),
        instagram_subtitle: String(settings.instagram_subtitle ?? ''),
        faq_kicker: String(settings.faq_kicker ?? ''),
        faq_title: String(settings.faq_title ?? ''),
        faq_subtitle: String(settings.faq_subtitle ?? ''),
      };
      if (hasMobileHeroField && mobileHeroColumnReady) {
        payload.mobile_hero_image_url = nextMobileHeroUrl;
      }
      // Préserve les colonnes hero_title_* existantes en base si absentes de la requête Dashboard
      if (typeof settings.hero_title_line1 === 'string') {
        payload.hero_title_line1 = settings.hero_title_line1;
      }
      if (typeof settings.hero_title_highlight === 'string') {
        payload.hero_title_highlight = settings.hero_title_highlight;
      }
      if (typeof settings.hero_title_line2 === 'string') {
        payload.hero_title_line2 = settings.hero_title_line2;
      }

      let persistedMobileHeroColumn = hasMobileHeroField && mobileHeroColumnReady;
      let { data: updatedRows, error: updateErr } = await supabase
        .from('homepage_settings')
        .update(payload)
        .eq('id', 1)
        .select('id');

      if (updateErr && persistedMobileHeroColumn && isMissingMobileHeroImageColumnError(updateErr)) {
        mobileHeroColumnReady = false;
        persistedMobileHeroColumn = false;
        if (nextMobileHeroUrl !== '') {
          throw new StoreError(
            MISSING_MOBILE_HERO_MESSAGE,
            409,
            MISSING_MOBILE_HERO_DETAIL
          );
        }
        const { mobile_hero_image_url: _omit, ...fallbackPayload } = payload;
        void _omit;
        const retryRes = await supabase
          .from('homepage_settings')
          .update(fallbackPayload)
          .eq('id', 1)
          .select('id');
        updatedRows = retryRes.data;
        updateErr = retryRes.error;
      }

      if (updateErr) throw updateErr;
      if (!updatedRows || updatedRows.length === 0) {
        const insertPayload: Record<string, unknown> = {
          id: 1,
          hero_title_line1: DEFAULT_HOMEPAGE_SETTINGS.hero_title_line1,
          hero_title_highlight: DEFAULT_HOMEPAGE_SETTINGS.hero_title_highlight,
          hero_title_line2: DEFAULT_HOMEPAGE_SETTINGS.hero_title_line2,
          ...payload,
        };
        if (!persistedMobileHeroColumn) {
          delete insertPayload.mobile_hero_image_url;
        }
        let { error: insertErr } = await supabase.from('homepage_settings').insert(insertPayload);
        if (insertErr && persistedMobileHeroColumn && isMissingMobileHeroImageColumnError(insertErr)) {
          mobileHeroColumnReady = false;
          persistedMobileHeroColumn = false;
          if (nextMobileHeroUrl !== '') {
            throw new StoreError(
              MISSING_MOBILE_HERO_MESSAGE,
              409,
              MISSING_MOBILE_HERO_DETAIL
            );
          }
          delete insertPayload.mobile_hero_image_url;
          const retryIns = await supabase.from('homepage_settings').insert(insertPayload);
          insertErr = retryIns.error;
        }
        if (insertErr) throw insertErr;
      }

      if (persistedMobileHeroColumn) {
        finalMobileHeroUrl = nextMobileHeroUrl;
        if (prevMobileHeroUrl && prevMobileHeroUrl !== nextMobileHeroUrl) {
          await removeUnreferencedStorageUrls([prevMobileHeroUrl]);
        }
      }
    }
    if (Array.isArray(sections)) {
      for (const s of sections) {
        const secId = Number(s.id);
        if (!Number.isInteger(secId) || secId <= 0) continue;
        const { error } = await supabase
          .from('homepage_sections')
          .update({
            is_visible: Boolean(s.is_visible),
            sort_order: Math.round(Number(s.sort_order ?? 0) || 0),
          })
          .eq('id', secId);
        if (error) throw error;
      }
    }
    return {
      mobile_hero_image_url: finalMobileHeroUrl,
      mobileHeroColumnReady,
    };
  }

  let sqliteMobileHeroUrl = '';
  if (settings) {
    const hasMobileHeroField = Object.prototype.hasOwnProperty.call(
      settings,
      'mobile_hero_image_url'
    );
    const rawMobileHeroUrl = hasMobileHeroField
      ? String(settings.mobile_hero_image_url ?? '').trim()
      : '';
    const sanitizedMobileHeroUrl = hasMobileHeroField
      ? sanitizeOptionalImageUrl(rawMobileHeroUrl)
      : '';
    if (hasMobileHeroField && rawMobileHeroUrl !== '' && sanitizedMobileHeroUrl === '') {
      throw new StoreError(
        "L'URL de l'image de fond Hero mobile est invalide.",
        400,
        'Utilisez une image téléversée via le bouton « Importer une image » (JPG, PNG, WebP ou AVIF).'
      );
    }

    const existingHome = db
      .prepare('SELECT mobile_hero_image_url FROM homepage_settings WHERE id = 1')
      .get() as { mobile_hero_image_url?: string } | undefined;
    const mobileHeroUrlToSave = hasMobileHeroField
      ? sanitizedMobileHeroUrl
      : String(existingHome?.mobile_hero_image_url ?? '');
    sqliteMobileHeroUrl = mobileHeroUrlToSave;

    db.prepare(`
      UPDATE homepage_settings SET
        hero_badge = ?,
        hero_description = ?, hero_primary_cta_label = ?, hero_secondary_cta_label = ?,
        mobile_hero_image_url = ?,
        stats_json = ?, featured_kicker = ?, featured_title = ?, featured_subtitle = ?,
        weekly_title = ?, weekly_subtitle = ?, category_showcase_id = ?,
        special_offers_title = ?, special_offers_subtitle = ?,
        private_badge = ?, private_title = ?, private_description = ?, private_cta_label = ?,
        why_kicker = ?, why_title = ?, why_subtitle = ?, why_items_json = ?,
        team_kicker = ?, team_title = ?, team_subtitle = ?,
        pillars_title = ?, pillars_json = ?,
        testimonials_badge = ?, testimonials_title = ?, testimonials_subtitle = ?,
        instagram_title = ?, instagram_subtitle = ?,
        faq_kicker = ?, faq_title = ?, faq_subtitle = ?,
        updated_at = datetime('now')
      WHERE id = 1
    `).run(
      String(settings.hero_badge ?? ''),
      String(settings.hero_description ?? ''),
      String(settings.hero_primary_cta_label ?? ''),
      String(settings.hero_secondary_cta_label ?? ''),
      mobileHeroUrlToSave,
      JSON.stringify(settings.stats ?? []),
      String(settings.featured_kicker ?? ''),
      String(settings.featured_title ?? ''),
      String(settings.featured_subtitle ?? ''),
      String(settings.weekly_title ?? ''),
      String(settings.weekly_subtitle ?? ''),
      settings.category_showcase_id != null ? Number(settings.category_showcase_id) : null,
      String(settings.special_offers_title ?? ''),
      String(settings.special_offers_subtitle ?? ''),
      String(settings.private_badge ?? ''),
      String(settings.private_title ?? ''),
      String(settings.private_description ?? ''),
      String(settings.private_cta_label ?? ''),
      String(settings.why_kicker ?? ''),
      String(settings.why_title ?? ''),
      String(settings.why_subtitle ?? ''),
      JSON.stringify(settings.why_items ?? []),
      String(settings.team_kicker ?? ''),
      String(settings.team_title ?? ''),
      String(settings.team_subtitle ?? ''),
      String(settings.pillars_title ?? ''),
      JSON.stringify(settings.pillars ?? []),
      String(settings.testimonials_badge ?? ''),
      String(settings.testimonials_title ?? ''),
      String(settings.testimonials_subtitle ?? ''),
      String(settings.instagram_title ?? ''),
      String(settings.instagram_subtitle ?? ''),
      String(settings.faq_kicker ?? ''),
      String(settings.faq_title ?? ''),
      String(settings.faq_subtitle ?? '')
    );
  }
  if (Array.isArray(sections)) {
    const stmt = db.prepare('UPDATE homepage_sections SET is_visible = ?, sort_order = ? WHERE id = ?');
    for (const s of sections) {
      stmt.run(s.is_visible ? 1 : 0, Number(s.sort_order ?? 0), Number(s.id));
    }
  }
  return {
    mobile_hero_image_url: sqliteMobileHeroUrl,
    mobileHeroColumnReady: true,
  };
}

// =============================================================================
// BOOKINGS ADMIN
// =============================================================================
export async function listAdminBookings(status: string) {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    let q = supabase.from('bookings').select('*').order('id', { ascending: false });
    if (status) q = q.eq('status', status);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  }
  return status
    ? db.prepare('SELECT * FROM bookings WHERE status = ? ORDER BY id DESC').all(status)
    : db.prepare('SELECT * FROM bookings ORDER BY id DESC').all();
}

export async function updateAdminBooking(
  id: number,
  status: string,
  internalNotes: string
): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('bookings')
      .update({ status, internal_notes: internalNotes })
      .eq('id', id)
      .select('id');
    if (error) throw error;
    return (data ?? []).length > 0;
  }
  const res = db
    .prepare(
      "UPDATE bookings SET status = ?, internal_notes = ?, updated_at = datetime('now') WHERE id = ?"
    )
    .run(status, internalNotes, id);
  return Number(res.changes ?? 0) > 0;
}

export async function deleteAdminBooking(id: number): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from('bookings').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  db.prepare('DELETE FROM bookings WHERE id = ?').run(id);
}

// =============================================================================
// TESTIMONIALS ADMIN
// =============================================================================
function isMissingTestimonialPhotoColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string };
  const code = String(e.code ?? '');
  const msg = `${e.message ?? ''} ${e.details ?? ''}`.toLowerCase();
  return (code === 'PGRST204' || code === '42703') && msg.includes('photo_url');
}

const MISSING_TESTIMONIAL_PHOTO_MESSAGE =
  "Impossible d'enregistrer la photo du client : la colonne photo_url est absente de la table testimonials dans Supabase.";
const MISSING_TESTIMONIAL_PHOTO_DETAIL =
  "Exécutez le fichier supabase/migrations/010_testimonial_photo.sql dans l'éditeur SQL Supabase, puis réessayez.";

function validateOptionalPhotoUrl(raw: unknown, label: string): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  const safe = sanitizeOptionalImageUrl(trimmed);
  if (!safe) {
    throw new StoreError(
      `L'URL de ${label} est invalide.`,
      400,
      'Importez une image au format JPG, PNG ou WebP.'
    );
  }
  return safe;
}

export async function listAdminTestimonials() {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('testimonials')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((t) => ({
      ...t,
      photo_url: String((t as Record<string, unknown>).photo_url ?? ''),
      is_verified: Boolean(t.is_verified),
      is_published: Boolean(t.is_published),
    }));
  }
  return db
    .prepare('SELECT * FROM testimonials ORDER BY sort_order ASC, id DESC')
    .all()
    .map((t: Record<string, unknown>) => ({
      ...t,
      photo_url: String(t.photo_url ?? ''),
      is_verified: Boolean(t.is_verified),
      is_published: Boolean(t.is_published),
    }));
}

export async function createAdminTestimonial(b: Record<string, unknown>): Promise<number> {
  const pubDate =
    String(b.published_date ?? '').trim() ||
    new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date());
  const nextPhotoUrl = validateOptionalPhotoUrl(b.photo_url, 'la photo du client');

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const payload: Record<string, unknown> = {
      author_name: String(b.author_name ?? '').trim(),
      author_city: String(b.author_city ?? '').trim(),
      trip_title: String(b.trip_title ?? '').trim(),
      rating: Math.min(5, Math.max(1, Number(b.rating ?? 5) || 5)),
      comment: String(b.comment ?? '').trim(),
      photo_url: nextPhotoUrl,
      published_date: pubDate,
      is_verified: b.is_verified !== false,
      is_published: b.is_published !== false,
      sort_order: Number(b.sort_order ?? 0),
    };
    let { data, error } = await supabase
      .from('testimonials')
      .insert(payload)
      .select('id')
      .single();

    if (error && isMissingTestimonialPhotoColumnError(error)) {
      if (nextPhotoUrl !== '') {
        throw new StoreError(
          MISSING_TESTIMONIAL_PHOTO_MESSAGE,
          409,
          MISSING_TESTIMONIAL_PHOTO_DETAIL
        );
      }
      const { photo_url: _omit, ...fallbackPayload } = payload;
      void _omit;
      const retry = await supabase
        .from('testimonials')
        .insert(fallbackPayload)
        .select('id')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;
    return Number(data!.id);
  }
  const r = db
    .prepare(
      'INSERT INTO testimonials (author_name, author_city, trip_title, rating, comment, photo_url, published_date, is_verified, is_published, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      String(b.author_name ?? '').trim(),
      String(b.author_city ?? '').trim(),
      String(b.trip_title ?? '').trim(),
      Math.min(5, Math.max(1, Number(b.rating ?? 5) || 5)),
      String(b.comment ?? '').trim(),
      nextPhotoUrl,
      pubDate,
      b.is_verified === false ? 0 : 1,
      b.is_published === false ? 0 : 1,
      Number(b.sort_order ?? 0)
    );
  return Number(r.lastInsertRowid);
}

export async function updateAdminTestimonial(id: number, b: Record<string, unknown>): Promise<boolean> {
  const hasPhotoField = Object.prototype.hasOwnProperty.call(b, 'photo_url');
  const nextPhotoUrl = hasPhotoField
    ? validateOptionalPhotoUrl(b.photo_url, 'la photo du client')
    : '';

  const supabase = getSupabaseAdmin();
  if (supabase) {
    let prevPhotoUrl = '';
    let photoColumnReady = true;
    if (hasPhotoField) {
      const { data: prevRow, error: prevErr } = await supabase
        .from('testimonials')
        .select('photo_url')
        .eq('id', id)
        .maybeSingle();
      if (prevErr && isMissingTestimonialPhotoColumnError(prevErr)) {
        photoColumnReady = false;
        if (nextPhotoUrl !== '') {
          throw new StoreError(
            MISSING_TESTIMONIAL_PHOTO_MESSAGE,
            409,
            MISSING_TESTIMONIAL_PHOTO_DETAIL
          );
        }
      } else if (prevErr) {
        throw prevErr;
      } else if (prevRow) {
        prevPhotoUrl = String((prevRow as Record<string, unknown>).photo_url ?? '');
      }
    }

    const payload: Record<string, unknown> = {
      author_name: String(b.author_name ?? '').trim(),
      author_city: String(b.author_city ?? '').trim(),
      trip_title: String(b.trip_title ?? '').trim(),
      rating: Math.min(5, Math.max(1, Number(b.rating ?? 5) || 5)),
      comment: String(b.comment ?? '').trim(),
      published_date: String(b.published_date ?? '').trim(),
      is_verified: Boolean(b.is_verified),
      is_published: Boolean(b.is_published),
      sort_order: Number(b.sort_order ?? 0),
    };
    if (hasPhotoField && photoColumnReady) {
      payload.photo_url = nextPhotoUrl;
    }

    let { data, error } = await supabase
      .from('testimonials')
      .update(payload)
      .eq('id', id)
      .select('id');

    if (error && hasPhotoField && photoColumnReady && isMissingTestimonialPhotoColumnError(error)) {
      photoColumnReady = false;
      if (nextPhotoUrl !== '') {
        throw new StoreError(
          MISSING_TESTIMONIAL_PHOTO_MESSAGE,
          409,
          MISSING_TESTIMONIAL_PHOTO_DETAIL
        );
      }
      const { photo_url: _omit, ...fallbackPayload } = payload;
      void _omit;
      const retry = await supabase
        .from('testimonials')
        .update(fallbackPayload)
        .eq('id', id)
        .select('id');
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;
    const updated = (data ?? []).length > 0;
    if (updated && hasPhotoField && photoColumnReady && prevPhotoUrl && prevPhotoUrl !== nextPhotoUrl) {
      await removeUnreferencedStorageUrls([prevPhotoUrl]);
    }
    return updated;
  }

  const prevRow = db
    .prepare('SELECT photo_url FROM testimonials WHERE id = ?')
    .get(id) as { photo_url?: string } | undefined;
  const photoToSave = hasPhotoField ? nextPhotoUrl : String(prevRow?.photo_url ?? '');

  const r = db.prepare(
    'UPDATE testimonials SET author_name = ?, author_city = ?, trip_title = ?, rating = ?, comment = ?, photo_url = ?, published_date = ?, is_verified = ?, is_published = ?, sort_order = ? WHERE id = ?'
  ).run(
    String(b.author_name ?? '').trim(),
    String(b.author_city ?? '').trim(),
    String(b.trip_title ?? '').trim(),
    Math.min(5, Math.max(1, Number(b.rating ?? 5) || 5)),
    String(b.comment ?? '').trim(),
    photoToSave,
    String(b.published_date ?? '').trim(),
    b.is_verified ? 1 : 0,
    b.is_published ? 1 : 0,
    Number(b.sort_order ?? 0),
    id
  );
  return Number(r.changes ?? 0) > 0;
}

export async function deleteAdminTestimonial(id: number): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    let prevPhotoUrl = '';
    const { data: prevRow, error: prevErr } = await supabase
      .from('testimonials')
      .select('photo_url')
      .eq('id', id)
      .maybeSingle();
    if (!prevErr && prevRow) {
      prevPhotoUrl = String((prevRow as Record<string, unknown>).photo_url ?? '');
    }
    const { error } = await supabase.from('testimonials').delete().eq('id', id);
    if (error) throw error;
    if (prevPhotoUrl) {
      await removeUnreferencedStorageUrls([prevPhotoUrl]);
    }
    return;
  }
  db.prepare('DELETE FROM testimonials WHERE id = ?').run(id);
}

// =============================================================================
// TEAM ADMIN
// =============================================================================
function normalizeSafeHttpOrRelativeUrl(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject invalid URLs
  }
  return '';
}

function isMissingFullBioColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string };
  const code = String(e.code ?? '');
  const msg = `${e.message ?? ''} ${e.details ?? ''}`.toLowerCase();
  return (code === 'PGRST204' || code === '42703') && msg.includes('full_bio');
}

export async function listAdminTeam() {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('team_members')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((m) => ({
      ...m,
      full_bio: String((m as Record<string, unknown>).full_bio ?? ''),
      is_active: Boolean(m.is_active),
    }));
  }
  return db
    .prepare('SELECT * FROM team_members ORDER BY sort_order ASC, id ASC')
    .all()
    .map((m: Record<string, unknown>) => ({
      ...m,
      full_bio: String(m.full_bio ?? ''),
      is_active: Boolean(m.is_active),
    }));
}

export async function createAdminTeamMember(b: Record<string, unknown>): Promise<number> {
  const name = String(b.name ?? '').trim();
  const role = String(b.role ?? '').trim();
  const bio = String(b.bio ?? '').trim();
  const fullBio = String(b.full_bio ?? '').trim();
  const photoUrl = normalizeSafeHttpOrRelativeUrl(b.photo_url);
  const instagramUrl = normalizeSafeHttpOrRelativeUrl(b.instagram_url);
  const sortOrder = Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : 0;
  const isActive = b.is_active !== false;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const basePayload = {
      name,
      role,
      bio,
      photo_url: photoUrl,
      instagram_url: instagramUrl,
      sort_order: sortOrder,
      is_active: isActive,
    };
    const { data, error } = await supabase
      .from('team_members')
      .insert({ ...basePayload, full_bio: fullBio })
      .select('id')
      .single();
    if (error && isMissingFullBioColumnError(error)) {
      const retry = await supabase
        .from('team_members')
        .insert(basePayload)
        .select('id')
        .single();
      if (retry.error) throw retry.error;
      return Number(retry.data.id);
    }
    if (error) throw error;
    return Number(data.id);
  }
  const r = db
    .prepare(
      'INSERT INTO team_members (name, role, bio, full_bio, photo_url, instagram_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(name, role, bio, fullBio, photoUrl, instagramUrl, sortOrder, isActive ? 1 : 0);
  return Number(r.lastInsertRowid);
}

export async function updateAdminTeamMember(id: number, b: Record<string, unknown>): Promise<boolean> {
  const name = String(b.name ?? '').trim();
  const role = String(b.role ?? '').trim();
  const bio = String(b.bio ?? '').trim();
  const fullBio = String(b.full_bio ?? '').trim();
  const nextPhoto = normalizeSafeHttpOrRelativeUrl(b.photo_url);
  const instagramUrl = normalizeSafeHttpOrRelativeUrl(b.instagram_url);
  const sortOrder = Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : 0;
  const isActive = b.is_active !== false;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: prev } = await supabase
      .from('team_members')
      .select('photo_url')
      .eq('id', id)
      .maybeSingle();
    const basePayload = {
      name,
      role,
      bio,
      photo_url: nextPhoto,
      instagram_url: instagramUrl,
      sort_order: sortOrder,
      is_active: isActive,
    };
    let { data, error } = await supabase
      .from('team_members')
      .update({ ...basePayload, full_bio: fullBio })
      .eq('id', id)
      .select('id');
    if (error && isMissingFullBioColumnError(error)) {
      const retry = await supabase
        .from('team_members')
        .update(basePayload)
        .eq('id', id)
        .select('id');
      data = retry.data;
      error = retry.error;
    }
    if (error) throw error;
    if ((data ?? []).length === 0) return false;
    if (prev?.photo_url && prev.photo_url !== nextPhoto) {
      await removeUnreferencedStorageUrls([String(prev.photo_url)]);
    }
    return true;
  }
  const r = db
    .prepare(
      'UPDATE team_members SET name = ?, role = ?, bio = ?, full_bio = ?, photo_url = ?, instagram_url = ?, sort_order = ?, is_active = ? WHERE id = ?'
    )
    .run(name, role, bio, fullBio, nextPhoto, instagramUrl, sortOrder, isActive ? 1 : 0, id);
  return Number(r.changes ?? 0) > 0;
}

export async function deleteAdminTeamMember(id: number): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: prev } = await supabase
      .from('team_members')
      .select('photo_url')
      .eq('id', id)
      .maybeSingle();
    const { error } = await supabase.from('team_members').delete().eq('id', id);
    if (error) throw error;
    if (prev?.photo_url) {
      await removeUnreferencedStorageUrls([String(prev.photo_url)]);
    }
    return;
  }
  db.prepare('DELETE FROM team_members WHERE id = ?').run(id);
}

// =============================================================================
// FAQ ADMIN
// =============================================================================
export async function listAdminFaqs() {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('faqs')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((f) => ({ ...f, is_published: Boolean(f.is_published) }));
  }
  return db
    .prepare('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC')
    .all()
    .map((f: Record<string, unknown>) => ({ ...f, is_published: Boolean(f.is_published) }));
}

export async function createAdminFaq(b: Record<string, unknown>): Promise<number> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('faqs')
      .insert({
        question: String(b.question ?? '').trim(),
        answer: String(b.answer ?? '').trim(),
        sort_order: Number(b.sort_order ?? 0),
        is_published: b.is_published !== false,
      })
      .select('id')
      .single();
    if (error) throw error;
    return Number(data.id);
  }
  const r = db
    .prepare('INSERT INTO faqs (question, answer, sort_order, is_published) VALUES (?, ?, ?, ?)')
    .run(String(b.question ?? '').trim(), String(b.answer ?? '').trim(), Number(b.sort_order ?? 0), b.is_published === false ? 0 : 1);
  return Number(r.lastInsertRowid);
}

export async function updateAdminFaq(id: number, b: Record<string, unknown>): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('faqs')
      .update({
        question: String(b.question ?? '').trim(),
        answer: String(b.answer ?? '').trim(),
        sort_order: Number(b.sort_order ?? 0),
        is_published: b.is_published !== false,
      })
      .eq('id', id)
      .select('id');
    if (error) throw error;
    return (data ?? []).length > 0;
  }
  const r = db.prepare('UPDATE faqs SET question = ?, answer = ?, sort_order = ?, is_published = ? WHERE id = ?').run(
    String(b.question ?? '').trim(),
    String(b.answer ?? '').trim(),
    Number(b.sort_order ?? 0),
    b.is_published === false ? 0 : 1,
    id
  );
  return Number(r.changes ?? 0) > 0;
}

export async function deleteAdminFaq(id: number): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from('faqs').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  db.prepare('DELETE FROM faqs WHERE id = ?').run(id);
}

// =============================================================================
// INSTAGRAM & SITE SETTINGS ADMIN
// =============================================================================
export async function listAdminInstagram() {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('instagram_posts')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((p) => ({ ...p, is_published: Boolean(p.is_published) }));
  }
  return db
    .prepare('SELECT * FROM instagram_posts ORDER BY sort_order ASC, id ASC')
    .all()
    .map((p: Record<string, unknown>) => ({ ...p, is_published: Boolean(p.is_published) }));
}

function validateInstagramPostUrlOrThrow(raw: unknown): string {
  const result = validateInstagramPostUrl(raw === undefined || raw === null ? '' : String(raw));
  if (!result.valid) {
    throw new StoreError(
      result.error || "L'URL de la publication Instagram est invalide.",
      400,
      'Exemple : https://www.instagram.com/p/C9xyz123/'
    );
  }
  return result.normalizedUrl;
}

export async function createAdminInstagram(b: Record<string, unknown>): Promise<number> {
  const imageUrl = validateOptionalPhotoUrl(b.image_url, 'la photo Instagram');
  if (!imageUrl) {
    throw new StoreError("L'URL de l'image est obligatoire.", 400);
  }
  const postUrl = validateInstagramPostUrlOrThrow(b.post_url);
  const caption = String(b.caption ?? '').trim() || 'Souvenir SMART ORGA';
  const hasExplicitSort =
    b.sort_order !== undefined && b.sort_order !== null && b.sort_order !== '' && Number.isFinite(Number(b.sort_order));

  const supabase = getSupabaseAdmin();
  if (supabase) {
    let sortOrder = hasExplicitSort ? Number(b.sort_order) : 1;
    if (!hasExplicitSort) {
      const { data: maxRow } = await supabase
        .from('instagram_posts')
        .select('sort_order')
        .order('sort_order', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (maxRow && typeof maxRow.sort_order === 'number') {
        sortOrder = maxRow.sort_order + 1;
      }
    }
    const { data, error } = await supabase
      .from('instagram_posts')
      .insert({
        image_url: imageUrl,
        caption,
        post_url: postUrl,
        sort_order: sortOrder,
        is_published: b.is_published !== false,
      })
      .select('id')
      .single();
    if (error) throw error;
    return Number(data.id);
  }

  let sortOrder = hasExplicitSort ? Number(b.sort_order) : 1;
  if (!hasExplicitSort) {
    const row = db
      .prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM instagram_posts')
      .get() as { max_order: number } | undefined;
    sortOrder = Number(row?.max_order ?? 0) + 1;
  }
  const r = db
    .prepare('INSERT INTO instagram_posts (image_url, caption, post_url, sort_order, is_published) VALUES (?, ?, ?, ?, ?)')
    .run(
      imageUrl,
      caption,
      postUrl,
      sortOrder,
      b.is_published === false ? 0 : 1
    );
  return Number(r.lastInsertRowid);
}

export async function updateAdminInstagram(id: number, b: Record<string, unknown>): Promise<void> {
  const hasImageField = Object.prototype.hasOwnProperty.call(b, 'image_url');
  const hasPostUrlField = Object.prototype.hasOwnProperty.call(b, 'post_url');
  const hasCaptionField = Object.prototype.hasOwnProperty.call(b, 'caption');
  const hasSortField =
    Object.prototype.hasOwnProperty.call(b, 'sort_order') &&
    b.sort_order !== undefined &&
    b.sort_order !== null &&
    b.sort_order !== '' &&
    Number.isFinite(Number(b.sort_order));
  const hasPublishedField = Object.prototype.hasOwnProperty.call(b, 'is_published');

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: prev, error: prevError } = await supabase
      .from('instagram_posts')
      .select('id, image_url, caption, post_url, sort_order, is_published')
      .eq('id', id)
      .maybeSingle();
    if (prevError) throw prevError;
    if (!prev) {
      throw new StoreError('Publication Instagram introuvable.', 404);
    }

    const nextImageUrl = hasImageField
      ? validateOptionalPhotoUrl(b.image_url, 'la photo Instagram')
      : String(prev.image_url ?? '').trim();
    if (!nextImageUrl) {
      throw new StoreError("L'URL de l'image est obligatoire.", 400);
    }
    const nextPostUrl = hasPostUrlField
      ? validateInstagramPostUrlOrThrow(b.post_url)
      : String(prev.post_url ?? '').trim();
    const nextCaption = hasCaptionField
      ? String(b.caption ?? '').trim()
      : String(prev.caption ?? '').trim();
    const nextSortOrder = hasSortField ? Number(b.sort_order) : Number(prev.sort_order ?? 0);
    const nextPublished = hasPublishedField ? Boolean(b.is_published) : Boolean(prev.is_published);

    const { error } = await supabase
      .from('instagram_posts')
      .update({
        image_url: nextImageUrl,
        caption: nextCaption,
        post_url: nextPostUrl,
        sort_order: nextSortOrder,
        is_published: nextPublished,
      })
      .eq('id', id);
    if (error) throw error;

    const prevImageUrl = String(prev.image_url ?? '').trim();
    if (prevImageUrl && prevImageUrl !== nextImageUrl) {
      await removeUnreferencedStorageUrls([prevImageUrl]);
    }
    return;
  }

  const prev = db
    .prepare('SELECT id, image_url, caption, post_url, sort_order, is_published FROM instagram_posts WHERE id = ?')
    .get(id) as
    | {
        id: number;
        image_url: string;
        caption: string;
        post_url: string;
        sort_order: number;
        is_published: number;
      }
    | undefined;
  if (!prev) {
    throw new StoreError('Publication Instagram introuvable.', 404);
  }

  const nextImageUrl = hasImageField
    ? validateOptionalPhotoUrl(b.image_url, 'la photo Instagram')
    : String(prev.image_url ?? '').trim();
  if (!nextImageUrl) {
    throw new StoreError("L'URL de l'image est obligatoire.", 400);
  }
  const nextPostUrl = hasPostUrlField
    ? validateInstagramPostUrlOrThrow(b.post_url)
    : String(prev.post_url ?? '').trim();
  const nextCaption = hasCaptionField
    ? String(b.caption ?? '').trim()
    : String(prev.caption ?? '').trim();
  const nextSortOrder = hasSortField ? Number(b.sort_order) : Number(prev.sort_order ?? 0);
  const nextPublished = hasPublishedField ? (b.is_published ? 1 : 0) : Number(prev.is_published ?? 1);

  db.prepare(
    'UPDATE instagram_posts SET image_url = ?, caption = ?, post_url = ?, sort_order = ?, is_published = ? WHERE id = ?'
  ).run(nextImageUrl, nextCaption, nextPostUrl, nextSortOrder, nextPublished, id);
}

export async function deleteAdminInstagram(id: number): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: prev } = await supabase
      .from('instagram_posts')
      .select('image_url')
      .eq('id', id)
      .maybeSingle();
    const { error } = await supabase.from('instagram_posts').delete().eq('id', id);
    if (error) throw error;
    if (prev?.image_url) {
      await removeUnreferencedStorageUrls([String(prev.image_url)]);
    }
    return;
  }
  db.prepare('DELETE FROM instagram_posts WHERE id = ?').run(id);
}

export async function updateSiteSettings(b: Record<string, unknown>): Promise<void> {
  const nextLogo = String(b.logo_url ?? '').trim();
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: prev } = await supabase
      .from('site_settings')
      .select('logo_url')
      .eq('id', 1)
      .maybeSingle();
    const { error } = await supabase.from('site_settings').upsert({
      id: 1,
      agency_name: String(b.agency_name ?? 'SMART ORGA').trim() || 'SMART ORGA',
      logo_url: nextLogo,
      tagline: String(b.tagline ?? '').trim(),
      top_bar_departures: String(b.top_bar_departures ?? '').trim(),
      top_bar_destinations: String(b.top_bar_destinations ?? '').trim(),
      phone: String(b.phone ?? '').trim(),
      whatsapp: String(b.whatsapp ?? '').trim(),
      email: String(b.email ?? '').trim(),
      address: String(b.address ?? '').trim(),
      instagram_url: String(b.instagram_url ?? '').trim(),
      instagram_handle: String(b.instagram_handle ?? '').trim(),
      facebook_url: String(b.facebook_url ?? '').trim(),
      tiktok_url: String(b.tiktok_url ?? '').trim(),
      footer_description: String(b.footer_description ?? '').trim(),
      terms_content: String(b.terms_content ?? '').trim(),
      privacy_content: String(b.privacy_content ?? '').trim(),
      cancellation_general_content: String(b.cancellation_general_content ?? '').trim(),
    });
    if (error) throw error;
    if (prev?.logo_url && prev.logo_url !== nextLogo) {
      await removeUnreferencedStorageUrls([String(prev.logo_url)]);
    }
    return;
  }

  db.prepare(`
    UPDATE site_settings SET
      agency_name = ?, logo_url = ?, tagline = ?,
      top_bar_departures = ?, top_bar_destinations = ?,
      phone = ?, whatsapp = ?, email = ?, address = ?,
      instagram_url = ?, instagram_handle = ?, facebook_url = ?, tiktok_url = ?,
      footer_description = ?, terms_content = ?, privacy_content = ?, cancellation_general_content = ?,
      updated_at = datetime('now')
    WHERE id = 1
  `).run(
    String(b.agency_name ?? 'SMART ORGA').trim() || 'SMART ORGA',
    String(b.logo_url ?? '').trim(),
    String(b.tagline ?? '').trim(),
    String(b.top_bar_departures ?? '').trim(),
    String(b.top_bar_destinations ?? '').trim(),
    String(b.phone ?? '').trim(),
    String(b.whatsapp ?? '').trim(),
    String(b.email ?? '').trim(),
    String(b.address ?? '').trim(),
    String(b.instagram_url ?? '').trim(),
    String(b.instagram_handle ?? '').trim(),
    String(b.facebook_url ?? '').trim(),
    String(b.tiktok_url ?? '').trim(),
    String(b.footer_description ?? '').trim(),
    String(b.terms_content ?? '').trim(),
    String(b.privacy_content ?? '').trim(),
    String(b.cancellation_general_content ?? '').trim()
  );
}

// =============================================================================
// CUSTOM HOMEPAGE SECTIONS ADMIN
// =============================================================================
export interface AdminCustomSectionRecord {
  id: number;
  title: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  trip_ids: number[];
  created_at?: string;
  updated_at?: string;
}

export async function listAdminCustomSections(): Promise<{
  sections: AdminCustomSectionRecord[];
  tableReady: boolean;
}> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const [secRes, linkRes] = await Promise.all([
      supabase
        .from('custom_homepage_sections')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true }),
      supabase
        .from('custom_homepage_section_trips')
        .select('section_id, trip_id, sort_order, id')
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true }),
    ]);
    if (isMissingRelationError(secRes.error) || isMissingRelationError(linkRes.error)) {
      return { sections: [], tableReady: false };
    }
    if (secRes.error) throw secRes.error;
    if (linkRes.error) throw linkRes.error;

    const linksBySec = new Map<number, number[]>();
    for (const row of (linkRes.data ?? []) as Array<Record<string, unknown>>) {
      const sid = Number(row.section_id);
      const tid = Number(row.trip_id);
      const arr = linksBySec.get(sid) ?? [];
      if (!arr.includes(tid)) arr.push(tid);
      linksBySec.set(sid, arr);
    }

    const sections: AdminCustomSectionRecord[] = ((secRes.data ?? []) as Array<Record<string, unknown>>).map((s) => ({
      id: Number(s.id),
      title: String(s.title ?? ''),
      description: String(s.description ?? ''),
      sort_order: Number(s.sort_order ?? 0),
      is_active: Boolean(s.is_active),
      trip_ids: linksBySec.get(Number(s.id)) ?? [],
      created_at: s.created_at ? String(s.created_at) : undefined,
      updated_at: s.updated_at ? String(s.updated_at) : undefined,
    }));
    return { sections, tableReady: true };
  }

  const secRows = db
    .prepare('SELECT * FROM custom_homepage_sections ORDER BY sort_order ASC, id ASC')
    .all() as Array<Record<string, unknown>>;
  const linkRows = db
    .prepare('SELECT section_id, trip_id FROM custom_homepage_section_trips ORDER BY sort_order ASC, id ASC')
    .all() as Array<{ section_id: number; trip_id: number }>;

  const linksBySec = new Map<number, number[]>();
  for (const l of linkRows) {
    const sid = Number(l.section_id);
    const tid = Number(l.trip_id);
    const arr = linksBySec.get(sid) ?? [];
    if (!arr.includes(tid)) arr.push(tid);
    linksBySec.set(sid, arr);
  }

  const sections: AdminCustomSectionRecord[] = secRows.map((s) => ({
    id: Number(s.id),
    title: String(s.title ?? ''),
    description: String(s.description ?? ''),
    sort_order: Number(s.sort_order ?? 0),
    is_active: Boolean(s.is_active),
    trip_ids: linksBySec.get(Number(s.id)) ?? [],
    created_at: s.created_at ? String(s.created_at) : undefined,
    updated_at: s.updated_at ? String(s.updated_at) : undefined,
  }));
  return { sections, tableReady: true };
}

export async function getAdminCustomSectionById(id: number): Promise<AdminCustomSectionRecord | null> {
  const { sections } = await listAdminCustomSections();
  return sections.find((s) => s.id === id) ?? null;
}

async function replaceSectionTripsLinks(sectionId: number, rawTripIds: unknown): Promise<number[]> {
  const requestedIds = normalizeUniquePositiveIds(rawTripIds);
  const supabase = getSupabaseAdmin();
  if (supabase) {
    let validIds: number[] = [];
    if (requestedIds.length > 0) {
      const { data: existingTrips, error: tErr } = await supabase
        .from('trips')
        .select('id')
        .in('id', requestedIds);
      if (tErr) throw tErr;
      const existingSet = new Set((existingTrips ?? []).map((t) => Number(t.id)));
      validIds = requestedIds.filter((tid) => existingSet.has(tid));
    }

    const { error: delErr } = await supabase
      .from('custom_homepage_section_trips')
      .delete()
      .eq('section_id', sectionId);
    if (delErr) throw delErr;

    if (validIds.length > 0) {
      const payload = validIds.map((tid, idx) => ({
        section_id: sectionId,
        trip_id: tid,
        sort_order: idx + 1,
      }));
      const { error: insErr } = await supabase.from('custom_homepage_section_trips').insert(payload);
      if (insErr) throw insErr;
    }
    return validIds;
  }

  let validIds: number[] = [];
  if (requestedIds.length > 0) {
    const placeholders = requestedIds.map(() => '?').join(',');
    const existingRows = db
      .prepare(`SELECT id FROM trips WHERE id IN (${placeholders})`)
      .all(...requestedIds) as Array<{ id: number }>;
    const existingSet = new Set(existingRows.map((r) => Number(r.id)));
    validIds = requestedIds.filter((tid) => existingSet.has(tid));
  }

  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM custom_homepage_section_trips WHERE section_id = ?').run(sectionId);
    const ins = db.prepare(
      'INSERT INTO custom_homepage_section_trips (section_id, trip_id, sort_order) VALUES (?, ?, ?)'
    );
    validIds.forEach((tid, idx) => ins.run(sectionId, tid, idx + 1));
    db.prepare("UPDATE custom_homepage_sections SET updated_at = datetime('now') WHERE id = ?").run(sectionId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return validIds;
}

export async function createCustomSection(b: Record<string, unknown>): Promise<AdminCustomSectionRecord> {
  const title = String(b.title ?? '').trim();
  const description = String(b.description ?? '').trim();
  const isActive = b.is_active !== false;
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data: maxRow, error: maxErr } = await supabase
      .from('custom_homepage_sections')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (maxErr) throw maxErr;
    const nextOrder = Number(maxRow?.sort_order ?? 0) + 1;

    const { data, error } = await supabase
      .from('custom_homepage_sections')
      .insert({
        title,
        description,
        sort_order: nextOrder,
        is_active: isActive,
      })
      .select('*')
      .single();
    if (error) throw error;
    const id = Number(data.id);
    const tripIds = Array.isArray(b.trip_ids) ? await replaceSectionTripsLinks(id, b.trip_ids) : [];
    return {
      id,
      title: String(data.title ?? ''),
      description: String(data.description ?? ''),
      sort_order: Number(data.sort_order ?? nextOrder),
      is_active: Boolean(data.is_active),
      trip_ids: tripIds,
      created_at: data.created_at ? String(data.created_at) : undefined,
      updated_at: data.updated_at ? String(data.updated_at) : undefined,
    };
  }

  const maxRow = db
    .prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM custom_homepage_sections')
    .get() as { m: number };
  const nextOrder = Number(maxRow.m ?? 0) + 1;
  const res = db
    .prepare('INSERT INTO custom_homepage_sections (title, description, sort_order, is_active) VALUES (?, ?, ?, ?)')
    .run(title, description, nextOrder, isActive ? 1 : 0);
  const id = Number(res.lastInsertRowid);
  const tripIds = Array.isArray(b.trip_ids) ? await replaceSectionTripsLinks(id, b.trip_ids) : [];
  return {
    id,
    title,
    description,
    sort_order: nextOrder,
    is_active: isActive,
    trip_ids: tripIds,
  };
}

export async function updateCustomSection(
  id: number,
  b: Record<string, unknown>
): Promise<AdminCustomSectionRecord | null> {
  const title = String(b.title ?? '').trim();
  const description = String(b.description ?? '').trim();
  const hasIsActive = typeof b.is_active === 'boolean';
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const payload: Record<string, unknown> = { title, description };
    if (hasIsActive) payload.is_active = b.is_active;
    const { data, error } = await supabase
      .from('custom_homepage_sections')
      .update(payload)
      .eq('id', id)
      .select('id');
    if (error) throw error;
    if ((data ?? []).length === 0) return null;
    if (Array.isArray(b.trip_ids)) {
      await replaceSectionTripsLinks(id, b.trip_ids);
    }
    return getAdminCustomSectionById(id);
  }

  const existing = db
    .prepare('SELECT id, is_active FROM custom_homepage_sections WHERE id = ?')
    .get(id) as { id: number; is_active: number } | undefined;
  if (!existing) return null;

  const nextActive = hasIsActive ? (b.is_active ? 1 : 0) : existing.is_active;
  db.prepare(
    "UPDATE custom_homepage_sections SET title = ?, description = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(title, description, nextActive, id);

  if (Array.isArray(b.trip_ids)) {
    await replaceSectionTripsLinks(id, b.trip_ids);
  }
  return getAdminCustomSectionById(id);
}

export async function updateCustomSectionTrips(
  id: number,
  tripIds: unknown
): Promise<AdminCustomSectionRecord | null> {
  const existing = await getAdminCustomSectionById(id);
  if (!existing) return null;
  await replaceSectionTripsLinks(id, tripIds);
  return getAdminCustomSectionById(id);
}

export async function toggleCustomSection(
  id: number,
  isActive: boolean
): Promise<AdminCustomSectionRecord | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('custom_homepage_sections')
      .update({ is_active: isActive })
      .eq('id', id)
      .select('id');
    if (error) throw error;
    if ((data ?? []).length === 0) return null;
    return getAdminCustomSectionById(id);
  }

  const r = db
    .prepare("UPDATE custom_homepage_sections SET is_active = ?, updated_at = datetime('now') WHERE id = ?")
    .run(isActive ? 1 : 0, id);
  if (Number(r.changes ?? 0) === 0) return null;
  return getAdminCustomSectionById(id);
}

export async function reorderCustomSections(rawOrderedIds: unknown): Promise<boolean> {
  const orderedIds = normalizeUniquePositiveIds(rawOrderedIds);
  if (orderedIds.length === 0) return false;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: allRows, error: listErr } = await supabase
      .from('custom_homepage_sections')
      .select('id')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    if (listErr) throw listErr;
    const allIds = (allRows ?? []).map((r) => Number(r.id));
    const validSet = new Set(allIds);
    const finalOrder = [
      ...orderedIds.filter((id) => validSet.has(id)),
      ...allIds.filter((id) => !orderedIds.includes(id)),
    ];
    await Promise.all(
      finalOrder.map(async (secId, idx) => {
        const { error } = await supabase
          .from('custom_homepage_sections')
          .update({ sort_order: idx + 1 })
          .eq('id', secId);
        if (error) throw error;
      })
    );
    return true;
  }

  const allRows = db
    .prepare('SELECT id FROM custom_homepage_sections ORDER BY sort_order ASC, id ASC')
    .all() as Array<{ id: number }>;
  const allIds = allRows.map((r) => Number(r.id));
  const validSet = new Set(allIds);
  const finalOrder = [
    ...orderedIds.filter((id) => validSet.has(id)),
    ...allIds.filter((id) => !orderedIds.includes(id)),
  ];

  db.exec('BEGIN');
  try {
    const stmt = db.prepare(
      "UPDATE custom_homepage_sections SET sort_order = ?, updated_at = datetime('now') WHERE id = ?"
    );
    finalOrder.forEach((secId, idx) => stmt.run(idx + 1, secId));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return true;
}

export async function deleteCustomSection(id: number): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('custom_homepage_sections')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) throw error;
    return (data ?? []).length > 0;
  }

  const r = db.prepare('DELETE FROM custom_homepage_sections WHERE id = ?').run(id);
  return Number(r.changes ?? 0) > 0;
}
