import {
  computePriceFromPackages,
  normalizeSingleDefaultPackage,
} from '../shared/tripForm.ts';
import {
  dedupeDeparturesForSave,
  normalizeDepartureMode,
  normalizeIsoDate,
  normalizeRecurrenceDays,
  pickPrimaryDepartureLabel,
  type DepartureMode,
} from '../shared/tripSchedule.ts';
import { db } from './db.ts';

export interface TripSummaryRow {
  id: number;
  category_id: number | null;
  category_title: string;
  category_slug: string;
  title: string;
  slug: string;
  short_description: string;
  destination: string;
  region: string;
  itinerary_steps: string[];
  duration_label: string;
  participants_range: string;
  departure_cities: string;
  promo_banner_text: string;
  base_price: number;
  old_price: number | null;
  offer_valid_until: string;
  status: 'draft' | 'published';
  is_featured: boolean;
  is_weekly: boolean;
  is_special_offer: boolean;
  is_popular: boolean;
  sort_order: number;
  primary_image_thumb: string;
  primary_image_card: string;
  primary_image_large: string;
  image_count: number;
  primary_departure_label: string;
  departure_mode?: DepartureMode | null;
  recurrence_days?: number[];
  recurrence_start?: string;
  recurrence_end?: string;
  highlights_preview: string[];
}

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || `sejour-${Date.now()}`;
}

export function hydrateTripSummary(row: Record<string, unknown>): TripSummaryRow {
  const tripId = Number(row.id);
  const images = db
    .prepare(
      'SELECT url_thumb, url_card, url_large, is_primary FROM trip_images WHERE trip_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC'
    )
    .all(tripId) as Array<{
    url_thumb: string;
    url_card: string;
    url_large: string;
    is_primary: number;
  }>;

  const activeDepartures = db
    .prepare(
      'SELECT departure_date, label, is_active, sort_order FROM trip_departures WHERE trip_id = ? AND is_active = 1 ORDER BY sort_order ASC, id ASC'
    )
    .all(tripId) as Array<{
    departure_date: string;
    label: string;
    is_active: number;
    sort_order: number;
  }>;

  const schedule = {
    departure_mode: normalizeDepartureMode(row.departure_mode),
    recurrence_days: normalizeRecurrenceDays(row.recurrence_days_json),
    recurrence_start: normalizeIsoDate(row.recurrence_start),
    recurrence_end: normalizeIsoDate(row.recurrence_end),
  };

  const highlights = db
    .prepare('SELECT label FROM trip_highlights WHERE trip_id = ? ORDER BY sort_order ASC, id ASC LIMIT 3')
    .all(tripId) as Array<{ label: string }>;

  const packagePrices = db
    .prepare(
      'SELECT price, old_price, is_default FROM trip_packages WHERE trip_id = ? ORDER BY sort_order ASC, id ASC'
    )
    .all(tripId) as Array<{ price: number; old_price: number | null; is_default: number }>;

  const resolvedPrice = computePriceFromPackages(
    packagePrices.map((p) => ({
      price: Number(p.price),
      old_price: p.old_price != null ? Number(p.old_price) : null,
      is_default: Boolean(p.is_default),
    })),
    row.base_price,
    row.old_price
  );

  const primary = images[0];
  return {
    id: tripId,
    category_id: row.category_id != null ? Number(row.category_id) : null,
    category_title: String(row.category_title ?? ''),
    category_slug: String(row.category_slug ?? ''),
    title: String(row.title),
    slug: String(row.slug),
    short_description: String(row.short_description ?? ''),
    destination: String(row.destination ?? ''),
    region: String(row.region ?? ''),
    itinerary_steps: parseJsonSafe<string[]>(String(row.itinerary_steps_json ?? '[]'), []),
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
    image_count: images.length,
    primary_departure_label: pickPrimaryDepartureLabel(
      activeDepartures.map((d) => ({
        departure_date: d.departure_date,
        label: d.label,
        is_active: Boolean(d.is_active),
        sort_order: d.sort_order,
      })),
      schedule
    ),
    departure_mode: schedule.departure_mode,
    recurrence_days: schedule.recurrence_days,
    recurrence_start: schedule.recurrence_start,
    recurrence_end: schedule.recurrence_end,
    highlights_preview: highlights.map((h) => h.label),
  };
}

export function getTripFullByIdOrSlug(idOrSlug: number | string, includeDrafts = false) {
  const isId = typeof idOrSlug === 'number';
  const whereClause = isId
    ? includeDrafts
      ? 't.id = ?'
      : "t.id = ? AND t.status = 'published'"
    : includeDrafts
      ? 't.slug = ?'
      : "t.slug = ? AND t.status = 'published'";

  const row = db
    .prepare(
      `SELECT t.*, COALESCE(c.title, '') as category_title, COALESCE(c.slug, '') as category_slug
       FROM trips t
       LEFT JOIN trip_categories c ON c.id = t.category_id
       WHERE ${whereClause}`
    )
    .get(idOrSlug) as Record<string, unknown> | undefined;

  if (!row) return null;
  const tripId = Number(row.id);

  const images = db
    .prepare(
      'SELECT id, url_thumb, url_card, url_large, alt_text, is_primary, sort_order FROM trip_images WHERE trip_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC'
    )
    .all(tripId)
    .map((r: Record<string, unknown>) => ({
      id: Number(r.id),
      url_thumb: String(r.url_thumb),
      url_card: String(r.url_card),
      url_large: String(r.url_large),
      alt_text: String(r.alt_text ?? ''),
      is_primary: Boolean(r.is_primary),
      sort_order: Number(r.sort_order ?? 0),
    }));

  const departures = db
    .prepare(
      'SELECT id, departure_date, label, seats_info, is_active, sort_order FROM trip_departures WHERE trip_id = ? ORDER BY sort_order ASC, id ASC'
    )
    .all(tripId)
    .map((r: Record<string, unknown>) => ({
      id: Number(r.id),
      departure_date: String(r.departure_date ?? ''),
      label: String(r.label),
      seats_info: String(r.seats_info ?? ''),
      is_active: Boolean(r.is_active),
      sort_order: Number(r.sort_order ?? 0),
    }));

  const packages = db
    .prepare(
      'SELECT id, name, description, price, old_price, included_services, conditions, is_default, sort_order FROM trip_packages WHERE trip_id = ? ORDER BY sort_order ASC, id ASC'
    )
    .all(tripId)
    .map((r: Record<string, unknown>) => ({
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

  const itinerary_days = db
    .prepare(
      'SELECT id, day_number, title, description, activities_json, image_url FROM trip_itinerary_days WHERE trip_id = ? ORDER BY day_number ASC, id ASC'
    )
    .all(tripId)
    .map((r: Record<string, unknown>) => ({
      id: Number(r.id),
      day_number: Number(r.day_number),
      title: String(r.title),
      description: String(r.description),
      activities: parseJsonSafe<string[]>(String(r.activities_json ?? '[]'), []),
      image_url: String(r.image_url ?? ''),
    }));

  const highlights = db
    .prepare('SELECT id, label, sort_order FROM trip_highlights WHERE trip_id = ? ORDER BY sort_order ASC, id ASC')
    .all(tripId)
    .map((r: Record<string, unknown>) => ({
      id: Number(r.id),
      label: String(r.label),
      sort_order: Number(r.sort_order ?? 0),
    }));

  const inclusions = db
    .prepare('SELECT id, label, sort_order FROM trip_inclusions WHERE trip_id = ? ORDER BY sort_order ASC, id ASC')
    .all(tripId)
    .map((r: Record<string, unknown>) => ({
      id: Number(r.id),
      label: String(r.label),
      sort_order: Number(r.sort_order ?? 0),
    }));

  const exclusions = db
    .prepare('SELECT id, label, sort_order FROM trip_exclusions WHERE trip_id = ? ORDER BY sort_order ASC, id ASC')
    .all(tripId)
    .map((r: Record<string, unknown>) => ({
      id: Number(r.id),
      label: String(r.label),
      sort_order: Number(r.sort_order ?? 0),
    }));

  const sections = db
    .prepare(
      'SELECT id, block_type, title, payload_json, is_visible, sort_order FROM trip_sections WHERE trip_id = ? ORDER BY sort_order ASC, id ASC'
    )
    .all(tripId)
    .map((r: Record<string, unknown>) => ({
      id: Number(r.id),
      block_type: String(r.block_type),
      title: String(r.title),
      payload: parseJsonSafe<Record<string, unknown>>(String(r.payload_json ?? '{}'), {}),
      is_visible: Boolean(r.is_visible),
      sort_order: Number(r.sort_order ?? 0),
    }));

  return {
    ...hydrateTripSummary(row),
    full_description: String(row.full_description ?? ''),
    program_text: String(row.program_text ?? ''),
    program_column_ready: true,
    seo_title: String(row.seo_title ?? ''),
    seo_description: String(row.seo_description ?? ''),
    cancellation_policy: String(row.cancellation_policy ?? ''),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
    images,
    departures,
    packages,
    itinerary_days,
    highlights,
    inclusions,
    exclusions,
    sections,
  };
}

export interface TripWritePayload {
  category_id: number | null;
  title: string;
  slug?: string;
  short_description: string;
  full_description: string;
  destination: string;
  region?: string;
  itinerary_steps?: string[];
  duration_label: string;
  participants_range: string;
  departure_cities: string;
  promo_banner_text?: string;
  base_price: number;
  old_price?: number | null;
  offer_valid_until?: string;
  status: 'draft' | 'published';
  is_featured?: boolean;
  is_weekly?: boolean;
  is_special_offer?: boolean;
  is_popular?: boolean;
  sort_order?: number;
  seo_title?: string;
  seo_description?: string;
  cancellation_policy?: string;
  program_text?: string;
  preserve_legacy_itinerary_days?: boolean;
  departure_mode?: DepartureMode | null;
  recurrence_days?: number[];
  recurrence_start?: string;
  recurrence_end?: string;
  images?: Array<{
    url_thumb: string;
    url_card: string;
    url_large: string;
    alt_text?: string;
    is_primary?: boolean;
    sort_order?: number;
  }>;
  departures?: Array<{
    departure_date?: string;
    label?: string;
    seats_info?: string;
    is_active?: boolean;
    sort_order?: number;
  }>;
  packages?: Array<{
    name: string;
    description?: string;
    price: number;
    old_price?: number | null;
    included_services?: string;
    conditions?: string;
    is_default?: boolean;
    sort_order?: number;
  }>;
  itinerary_days?: Array<{
    day_number: number;
    title: string;
    description: string;
    activities?: string[];
    image_url?: string;
  }>;
  highlights?: Array<{ label: string; sort_order?: number }>;
  inclusions?: Array<{ label: string; sort_order?: number }>;
  exclusions?: Array<{ label: string; sort_order?: number }>;
  sections?: Array<{
    block_type: string;
    title: string;
    payload: Record<string, unknown>;
    is_visible?: boolean;
    sort_order?: number;
  }>;
}

export function saveTrip(payload: TripWritePayload, existingId?: number): number {
  const baseSlug = slugify(payload.slug?.trim() || payload.title);
  let uniqueSlug = baseSlug;
  let counter = 2;
  while (true) {
    const clash = db
      .prepare('SELECT id FROM trips WHERE slug = ?')
      .get(uniqueSlug) as { id: number } | undefined;
    if (!clash || (existingId !== undefined && clash.id === existingId)) {
      break;
    }
    uniqueSlug = `${baseSlug}-${counter++}`;
  }

  const normalizedPackages = normalizeSingleDefaultPackage(
    (payload.packages ?? [])
      .filter((pkg) => pkg.name.trim())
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

  const runTx = () => {
    let tripId = existingId;
    if (tripId !== undefined) {
      const existing = db.prepare('SELECT id FROM trips WHERE id = ?').get(tripId) as { id: number } | undefined;
      if (!existing) {
        throw Object.assign(new Error('Voyage introuvable.'), { status: 404 });
      }
      db.prepare(`
        UPDATE trips SET
          category_id = ?, title = ?, slug = ?, short_description = ?, full_description = ?,
          destination = ?, region = ?, itinerary_steps_json = ?, duration_label = ?,
          participants_range = ?, departure_cities = ?, promo_banner_text = ?,
          base_price = ?, old_price = ?, offer_valid_until = ?, status = ?,
          is_featured = ?, is_weekly = ?, is_special_offer = ?, is_popular = ?,
          sort_order = ?, seo_title = ?, seo_description = ?, cancellation_policy = ?,
          program_text = ?,
          departure_mode = ?, recurrence_days_json = ?, recurrence_start = ?, recurrence_end = ?,
          updated_at = datetime('now')
        WHERE id = ?
      `).run(
        payload.category_id ?? null,
        payload.title.trim(),
        uniqueSlug,
        (payload.short_description ?? '').trim(),
        (payload.full_description ?? '').trim(),
        payload.destination.trim(),
        (payload.region ?? '').trim(),
        JSON.stringify(payload.itinerary_steps ?? []),
        (payload.duration_label ?? '').trim(),
        (payload.participants_range ?? '').trim(),
        (payload.departure_cities ?? '').trim(),
        (payload.promo_banner_text ?? '').trim(),
        derivedPrice.base_price,
        derivedPrice.old_price,
        (payload.offer_valid_until ?? '').trim(),
        payload.status === 'published' ? 'published' : 'draft',
        payload.is_featured ? 1 : 0,
        payload.is_weekly ? 1 : 0,
        payload.is_special_offer ? 1 : 0,
        payload.is_popular ? 1 : 0,
        Number(payload.sort_order ?? 0),
        (payload.seo_title ?? '').trim(),
        (payload.seo_description ?? '').trim(),
        (payload.cancellation_policy ?? '').trim(),
        (payload.program_text ?? '').trim(),
        normalizeDepartureMode(payload.departure_mode),
        JSON.stringify(normalizeRecurrenceDays(payload.recurrence_days)),
        normalizeIsoDate(payload.recurrence_start),
        normalizeIsoDate(payload.recurrence_end),
        tripId
      );

      const tablesToClear = [
        'trip_images',
        'trip_departures',
        'trip_packages',
        ...(payload.preserve_legacy_itinerary_days ? [] : ['trip_itinerary_days']),
        'trip_highlights',
        'trip_inclusions',
        'trip_exclusions',
        'trip_sections',
      ];
      for (const tbl of tablesToClear) {
        db.prepare(`DELETE FROM ${tbl} WHERE trip_id = ?`).run(tripId);
      }
    } else {
      const res = db
        .prepare(`
          INSERT INTO trips (
            category_id, title, slug, short_description, full_description,
            destination, region, itinerary_steps_json, duration_label,
            participants_range, departure_cities, promo_banner_text,
            base_price, old_price, offer_valid_until, status,
            is_featured, is_weekly, is_special_offer, is_popular,
            sort_order, seo_title, seo_description, cancellation_policy,
            program_text,
            departure_mode, recurrence_days_json, recurrence_start, recurrence_end
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          payload.category_id ?? null,
          payload.title.trim(),
          uniqueSlug,
          (payload.short_description ?? '').trim(),
          (payload.full_description ?? '').trim(),
          payload.destination.trim(),
          (payload.region ?? '').trim(),
          JSON.stringify(payload.itinerary_steps ?? []),
          (payload.duration_label ?? '').trim(),
          (payload.participants_range ?? '').trim(),
          (payload.departure_cities ?? '').trim(),
          (payload.promo_banner_text ?? '').trim(),
          derivedPrice.base_price,
          derivedPrice.old_price,
          (payload.offer_valid_until ?? '').trim(),
          payload.status === 'published' ? 'published' : 'draft',
          payload.is_featured ? 1 : 0,
          payload.is_weekly ? 1 : 0,
          payload.is_special_offer ? 1 : 0,
          payload.is_popular ? 1 : 0,
          Number(payload.sort_order ?? 0),
          (payload.seo_title ?? '').trim(),
          (payload.seo_description ?? '').trim(),
          (payload.cancellation_policy ?? '').trim(),
          (payload.program_text ?? '').trim(),
          normalizeDepartureMode(payload.departure_mode),
          JSON.stringify(normalizeRecurrenceDays(payload.recurrence_days)),
          normalizeIsoDate(payload.recurrence_start),
          normalizeIsoDate(payload.recurrence_end)
        );
      tripId = Number(res.lastInsertRowid);
    }

    const imgStmt = db.prepare(
      'INSERT INTO trip_images (trip_id, url_thumb, url_card, url_large, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    (payload.images ?? []).forEach((img, idx) => {
      imgStmt.run(
        tripId!,
        img.url_thumb,
        img.url_card || img.url_thumb,
        img.url_large || img.url_card || img.url_thumb,
        img.alt_text ?? '',
        img.is_primary ? 1 : idx === 0 && !(payload.images ?? []).some((x) => x.is_primary) ? 1 : 0,
        img.sort_order ?? idx
      );
    });

    const depStmt = db.prepare(
      'INSERT INTO trip_departures (trip_id, departure_date, label, seats_info, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    dedupeDeparturesForSave(payload.departures ?? []).forEach((dep) => {
      depStmt.run(
        tripId!,
        dep.departure_date,
        dep.label,
        dep.seats_info,
        dep.is_active ? 1 : 0,
        dep.sort_order
      );
    });

    const pkgStmt = db.prepare(
      'INSERT INTO trip_packages (trip_id, name, description, price, old_price, included_services, conditions, is_default, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    normalizedPackages.forEach((pkg) => {
      pkgStmt.run(
        tripId!,
        pkg.name,
        pkg.description,
        pkg.price,
        pkg.old_price,
        pkg.included_services,
        pkg.conditions,
        pkg.is_default ? 1 : 0,
        pkg.sort_order
      );
    });

    if (!payload.preserve_legacy_itinerary_days) {
      const dayStmt = db.prepare(
        'INSERT INTO trip_itinerary_days (trip_id, day_number, title, description, activities_json, image_url) VALUES (?, ?, ?, ?, ?, ?)'
      );
      (payload.itinerary_days ?? []).forEach((day, idx) => {
        if (!day.title.trim()) return;
        dayStmt.run(
          tripId!,
          day.day_number || idx + 1,
          day.title.trim(),
          day.description ?? '',
          JSON.stringify(day.activities ?? []),
          day.image_url ?? ''
        );
      });
    }

    const hiStmt = db.prepare('INSERT INTO trip_highlights (trip_id, label, sort_order) VALUES (?, ?, ?)');
    (payload.highlights ?? []).forEach((item, idx) => {
      if (!item.label.trim()) return;
      hiStmt.run(tripId!, item.label.trim(), item.sort_order ?? idx);
    });

    const incStmt = db.prepare('INSERT INTO trip_inclusions (trip_id, label, sort_order) VALUES (?, ?, ?)');
    (payload.inclusions ?? []).forEach((item, idx) => {
      if (!item.label.trim()) return;
      incStmt.run(tripId!, item.label.trim(), item.sort_order ?? idx);
    });

    const excStmt = db.prepare('INSERT INTO trip_exclusions (trip_id, label, sort_order) VALUES (?, ?, ?)');
    (payload.exclusions ?? []).forEach((item, idx) => {
      if (!item.label.trim()) return;
      excStmt.run(tripId!, item.label.trim(), item.sort_order ?? idx);
    });

    const secStmt = db.prepare(
      'INSERT INTO trip_sections (trip_id, block_type, title, payload_json, is_visible, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const allowedBlockTypes = new Set(['text', 'image_text', 'gallery', 'highlights', 'faq', 'info']);
    (payload.sections ?? []).forEach((sec, idx) => {
      if (!sec.title.trim() || !allowedBlockTypes.has(sec.block_type)) return;
      secStmt.run(
        tripId!,
        sec.block_type,
        sec.title.trim(),
        JSON.stringify(sec.payload ?? {}),
        sec.is_visible === false ? 0 : 1,
        sec.sort_order ?? idx
      );
    });

    return tripId!;
  };

  db.exec('BEGIN');
  try {
    const id = runTx();
    db.exec('COMMIT');
    return id;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
