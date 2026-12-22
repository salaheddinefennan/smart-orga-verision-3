import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_HOMEPAGE_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  DEMO_CATEGORIES,
  DEMO_FAQS,
  DEMO_INSTAGRAM_POSTS,
  DEMO_SEED_VERSION,
  DEMO_TEAM,
  DEMO_TESTIMONIALS,
  DEMO_TRIPS,
} from '../shared/defaults.ts';
import { getSupabaseAdmin } from './supabase.ts';

let seedCompletedInProcess = false;
let inFlightSeed: Promise<void> | null = null;

function isMissingColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code) : '';
  const message = 'message' in err ? String((err as { message?: unknown }).message) : '';
  return code === '42703' || code === 'PGRST204' || message.includes('demo_seeded_at') || message.includes('is_demo');
}

function stripDemoFlag<T extends Record<string, unknown>>(rows: T[]): Array<Omit<T, 'is_demo'>> {
  return rows.map((row) => {
    const copy = { ...row };
    delete copy.is_demo;
    return copy;
  });
}

async function insertWithOptionalDemoFlag(
  supabase: SupabaseClient,
  table: string,
  rows: Array<Record<string, unknown>>,
  supportsIsDemo: boolean
): Promise<void> {
  if (rows.length === 0) return;
  const payload = supportsIsDemo ? rows : stripDemoFlag(rows);
  const { error } = await supabase.from(table).insert(payload);
  if (error) {
    throw new Error(`Erreur d'initialisation sur ${table} : ${error.message}`);
  }
}

async function runDemoSeedIfNeeded(supabase: SupabaseClient): Promise<void> {
  // 1. Vérifie d'abord le verrou persistant site_settings.demo_seeded_at (migration 003)
  let supportsTrackingColumns = true;
  const lockRes = await supabase
    .from('site_settings')
    .select('id, demo_seeded_at')
    .eq('id', 1)
    .maybeSingle();

  if (lockRes.error) {
    if (isMissingColumnError(lockRes.error)) {
      supportsTrackingColumns = false;
    } else {
      throw new Error(`Impossible de vérifier l'état Supabase (site_settings) : ${lockRes.error.message}`);
    }
  } else if (lockRes.data?.demo_seeded_at) {
    // Déjà initialisé auparavant : ne JAMAIS réinsérer de données supprimées.
    seedCompletedInProcess = true;
    return;
  }

  // 2. Vérifie si la base contient déjà des données (réelles ou seed.sql)
  const [tripsCnt, catsCnt, sectionsCnt, testimonialsCnt, faqsCnt] = await Promise.all([
    supabase.from('trips').select('id', { count: 'exact', head: true }),
    supabase.from('trip_categories').select('id', { count: 'exact', head: true }),
    supabase.from('homepage_sections').select('id', { count: 'exact', head: true }),
    supabase.from('testimonials').select('id', { count: 'exact', head: true }),
    supabase.from('faqs').select('id', { count: 'exact', head: true }),
  ]);

  const countErr =
    tripsCnt.error || catsCnt.error || sectionsCnt.error || testimonialsCnt.error || faqsCnt.error;
  if (countErr) {
    throw new Error(`Impossible de lire les tables Supabase : ${countErr.message}`);
  }

  const hasExistingData =
    (tripsCnt.count ?? 0) > 0 ||
    (catsCnt.count ?? 0) > 0 ||
    (sectionsCnt.count ?? 0) > 0 ||
    (testimonialsCnt.count ?? 0) > 0 ||
    (faqsCnt.count ?? 0) > 0;

  // Vérifie si site_settings existe déjà (même sans voyages)
  const existingSite = await supabase
    .from('site_settings')
    .select('id')
    .eq('id', 1)
    .maybeSingle();
  if (existingSite.error) {
    throw new Error(`Impossible de lire site_settings : ${existingSite.error.message}`);
  }

  const existingHome = await supabase
    .from('homepage_settings')
    .select('id')
    .eq('id', 1)
    .maybeSingle();
  if (existingHome.error) {
    throw new Error(`Impossible de lire homepage_settings : ${existingHome.error.message}`);
  }

  const nowIso = new Date().toISOString();

  // Si des données existent déjà, NE RIEN ÉCRASER ; poser uniquement le verrou si la migration 003 est appliquée.
  if (hasExistingData) {
    if (supportsTrackingColumns) {
      if (existingSite.data) {
        await supabase
          .from('site_settings')
          .update({ demo_seeded_at: nowIso, demo_seed_version: 'existing' })
          .eq('id', 1);
      } else {
        await supabase.from('site_settings').upsert({
          ...DEFAULT_SITE_SETTINGS,
          demo_seeded_at: nowIso,
          demo_seed_version: 'existing',
        });
      }
    }
    seedCompletedInProcess = true;
    return;
  }

  // 3. Base intégralement vide : poser d'abord un verrou atomique (anti-race entre instances Vercel)
  if (!existingSite.data) {
    const sitePayload: Record<string, unknown> = {
      ...DEFAULT_SITE_SETTINGS,
      ...(supportsTrackingColumns
        ? { demo_seeded_at: nowIso, demo_seed_version: DEMO_SEED_VERSION }
        : {}),
    };
    const { error: siteErr } = await supabase.from('site_settings').insert(sitePayload);
    if (siteErr) {
      if (siteErr.code === '23505') {
        // Une autre instance serverless vient de démarrer l'initialisation.
        seedCompletedInProcess = true;
        return;
      }
      throw new Error(`Erreur lors de l'initialisation de site_settings : ${siteErr.message}`);
    }
  } else if (supportsTrackingColumns) {
    const { data: claimed, error: lockErr } = await supabase
      .from('site_settings')
      .update({ demo_seeded_at: nowIso, demo_seed_version: DEMO_SEED_VERSION })
      .eq('id', 1)
      .is('demo_seeded_at', null)
      .select('id');
    if (lockErr) {
      throw new Error(`Erreur lors du verrouillage demo_seeded_at : ${lockErr.message}`);
    }
    if (!claimed || claimed.length === 0) {
      seedCompletedInProcess = true;
      return;
    }
  }

  // 4. Vérifie si la table trip_categories accepte is_demo
  let supportsIsDemo = supportsTrackingColumns;
  if (supportsIsDemo) {
    const probe = await supabase.from('trips').select('is_demo').limit(1);
    if (probe.error && isMissingColumnError(probe.error)) {
      supportsIsDemo = false;
    }
  }

  // 5. Catégories (insérées avant homepage_settings pour la clé étrangère category_showcase_id)
  const categoryPayloads = DEMO_CATEGORIES.map((c) => ({
    title: c.title,
    slug: c.slug,
    description: c.description,
    image_url: c.image_url,
    sort_order: c.sort_order,
    is_active: true,
    ...(supportsIsDemo ? { is_demo: true } : {}),
  }));
  const { data: insertedCats, error: catsErr } = await supabase
    .from('trip_categories')
    .upsert(categoryPayloads, { onConflict: 'slug' })
    .select('id, slug');
  if (catsErr) {
    throw new Error(`Erreur lors de l'initialisation des catégories : ${catsErr.message}`);
  }
  const catIdBySlug = new Map<string, number>();
  for (const c of insertedCats ?? []) {
    catIdBySlug.set(String(c.slug), Number(c.id));
  }

  // 6. Paramètres & sections de la page d'accueil
  if (!existingHome.data) {
    const { error: homeErr } = await supabase.from('homepage_settings').upsert(
      {
        id: 1,
        hero_badge: DEFAULT_HOMEPAGE_SETTINGS.hero_badge,
        hero_title_line1: DEFAULT_HOMEPAGE_SETTINGS.hero_title_line1,
        hero_title_highlight: DEFAULT_HOMEPAGE_SETTINGS.hero_title_highlight,
        hero_title_line2: DEFAULT_HOMEPAGE_SETTINGS.hero_title_line2,
        hero_description: DEFAULT_HOMEPAGE_SETTINGS.hero_description,
        hero_primary_cta_label: DEFAULT_HOMEPAGE_SETTINGS.hero_primary_cta_label,
        hero_secondary_cta_label: DEFAULT_HOMEPAGE_SETTINGS.hero_secondary_cta_label,
        stats_json: DEFAULT_HOMEPAGE_SETTINGS.stats,
        featured_kicker: DEFAULT_HOMEPAGE_SETTINGS.featured_kicker,
        featured_title: DEFAULT_HOMEPAGE_SETTINGS.featured_title,
        featured_subtitle: DEFAULT_HOMEPAGE_SETTINGS.featured_subtitle,
        weekly_title: DEFAULT_HOMEPAGE_SETTINGS.weekly_title,
        weekly_subtitle: DEFAULT_HOMEPAGE_SETTINGS.weekly_subtitle,
        category_showcase_id: catIdBySlug.get('desert-aventure') ?? null,
        special_offers_title: DEFAULT_HOMEPAGE_SETTINGS.special_offers_title,
        special_offers_subtitle: DEFAULT_HOMEPAGE_SETTINGS.special_offers_subtitle,
        private_badge: DEFAULT_HOMEPAGE_SETTINGS.private_badge,
        private_title: DEFAULT_HOMEPAGE_SETTINGS.private_title,
        private_description: DEFAULT_HOMEPAGE_SETTINGS.private_description,
        private_cta_label: DEFAULT_HOMEPAGE_SETTINGS.private_cta_label,
        why_kicker: DEFAULT_HOMEPAGE_SETTINGS.why_kicker,
        why_title: DEFAULT_HOMEPAGE_SETTINGS.why_title,
        why_subtitle: DEFAULT_HOMEPAGE_SETTINGS.why_subtitle,
        why_items_json: DEFAULT_HOMEPAGE_SETTINGS.why_items,
        team_kicker: DEFAULT_HOMEPAGE_SETTINGS.team_kicker,
        team_title: DEFAULT_HOMEPAGE_SETTINGS.team_title,
        team_subtitle: DEFAULT_HOMEPAGE_SETTINGS.team_subtitle,
        pillars_title: DEFAULT_HOMEPAGE_SETTINGS.pillars_title,
        pillars_json: DEFAULT_HOMEPAGE_SETTINGS.pillars,
        testimonials_badge: DEFAULT_HOMEPAGE_SETTINGS.testimonials_badge,
        testimonials_title: DEFAULT_HOMEPAGE_SETTINGS.testimonials_title,
        testimonials_subtitle: DEFAULT_HOMEPAGE_SETTINGS.testimonials_subtitle,
        instagram_title: DEFAULT_HOMEPAGE_SETTINGS.instagram_title,
        instagram_subtitle: DEFAULT_HOMEPAGE_SETTINGS.instagram_subtitle,
        faq_kicker: DEFAULT_HOMEPAGE_SETTINGS.faq_kicker,
        faq_title: DEFAULT_HOMEPAGE_SETTINGS.faq_title,
        faq_subtitle: DEFAULT_HOMEPAGE_SETTINGS.faq_subtitle,
      },
      { onConflict: 'id' }
    );
    if (homeErr) {
      throw new Error(`Erreur lors de l'initialisation de homepage_settings : ${homeErr.message}`);
    }
  }

  const { error: secErr } = await supabase.from('homepage_sections').upsert(
    DEFAULT_HOMEPAGE_SECTIONS.map((s) => ({
      section_key: s.section_key,
      label: s.label,
      is_visible: s.is_visible,
      sort_order: s.sort_order,
    })),
    { onConflict: 'section_key' }
  );
  if (secErr) {
    throw new Error(`Erreur lors de l'initialisation des sections : ${secErr.message}`);
  }

  // 7. Voyages de démonstration + tables enfants
  for (const trip of DEMO_TRIPS) {
    const tripPayload: Record<string, unknown> = {
      category_id: catIdBySlug.get(trip.category_slug) ?? null,
      title: trip.title,
      slug: trip.slug,
      short_description: trip.short_description,
      full_description: trip.full_description,
      destination: trip.destination,
      region: trip.region,
      itinerary_steps: trip.itinerary_steps,
      duration_label: trip.duration_label,
      participants_range: trip.participants_range,
      departure_cities: trip.departure_cities,
      promo_banner_text: trip.promo_banner_text,
      base_price: trip.base_price,
      old_price: trip.old_price,
      offer_valid_until: trip.offer_valid_until,
      status: trip.status,
      is_featured: trip.is_featured,
      is_weekly: trip.is_weekly,
      is_special_offer: trip.is_special_offer,
      is_popular: trip.is_popular,
      sort_order: trip.sort_order,
      seo_title: trip.seo_title,
      seo_description: trip.seo_description,
      cancellation_policy: trip.cancellation_policy,
      ...(supportsIsDemo ? { is_demo: true } : {}),
    };

    const { data: insertedTrip, error: tripErr } = await supabase
      .from('trips')
      .upsert(tripPayload, { onConflict: 'slug' })
      .select('id')
      .single();
    if (tripErr || !insertedTrip) {
      throw new Error(`Erreur lors de l'insertion du voyage "${trip.slug}" : ${tripErr?.message}`);
    }
    const tripId = Number(insertedTrip.id);

    const childOps: Array<PromiseLike<{ error: { message: string } | null }>> = [];
    if (trip.images.length > 0) {
      childOps.push(
        supabase.from('trip_images').insert(
          trip.images.map((im, idx) => ({
            trip_id: tripId,
            url_thumb: im.url,
            url_card: im.url,
            url_large: im.url,
            alt_text: im.alt,
            is_primary: im.is_primary,
            sort_order: idx,
          }))
        )
      );
    }
    if (trip.departures.length > 0) {
      childOps.push(
        supabase.from('trip_departures').insert(
          trip.departures.map((d, idx) => ({
            trip_id: tripId,
            departure_date: d.departure_date,
            label: d.label,
            seats_info: d.seats_info,
            is_active: true,
            sort_order: idx,
          }))
        )
      );
    }
    if (trip.packages.length > 0) {
      childOps.push(
        supabase.from('trip_packages').insert(
          trip.packages.map((p, idx) => ({
            trip_id: tripId,
            name: p.name,
            description: p.description,
            price: p.price,
            old_price: p.old_price,
            included_services: p.included_services,
            conditions: p.conditions,
            is_default: p.is_default,
            sort_order: idx,
          }))
        )
      );
    }
    if (trip.days.length > 0) {
      childOps.push(
        supabase.from('trip_itinerary_days').insert(
          trip.days.map((d) => ({
            trip_id: tripId,
            day_number: d.day_number,
            title: d.title,
            description: d.description,
            activities: d.activities,
            image_url: '',
          }))
        )
      );
    }
    if (trip.highlights.length > 0) {
      childOps.push(
        supabase.from('trip_highlights').insert(
          trip.highlights.map((label, idx) => ({ trip_id: tripId, label, sort_order: idx }))
        )
      );
    }
    if (trip.inclusions.length > 0) {
      childOps.push(
        supabase.from('trip_inclusions').insert(
          trip.inclusions.map((label, idx) => ({ trip_id: tripId, label, sort_order: idx }))
        )
      );
    }
    if (trip.exclusions.length > 0) {
      childOps.push(
        supabase.from('trip_exclusions').insert(
          trip.exclusions.map((label, idx) => ({ trip_id: tripId, label, sort_order: idx }))
        )
      );
    }
    if (trip.sections && trip.sections.length > 0) {
      childOps.push(
        supabase.from('trip_sections').insert(
          trip.sections.map((s, idx) => ({
            trip_id: tripId,
            block_type: s.block_type,
            title: s.title,
            payload: s.payload,
            is_visible: true,
            sort_order: idx,
          }))
        )
      );
    }

    const childRes = await Promise.all(childOps);
    const failedChild = childRes.find((r) => r.error);
    if (failedChild?.error) {
      throw new Error(`Erreur enfant pour "${trip.slug}" : ${failedChild.error.message}`);
    }
  }

  // 8. Témoignages, Équipe, FAQ, Instagram
  await Promise.all([
    insertWithOptionalDemoFlag(
      supabase,
      'testimonials',
      DEMO_TESTIMONIALS.map((t) => ({ ...t, is_demo: true })),
      supportsIsDemo
    ),
    insertWithOptionalDemoFlag(
      supabase,
      'team_members',
      DEMO_TEAM.map((m) => ({ ...m, is_demo: true })),
      supportsIsDemo
    ),
    insertWithOptionalDemoFlag(
      supabase,
      'faqs',
      DEMO_FAQS.map((f) => ({ ...f, is_demo: true })),
      supportsIsDemo
    ),
    insertWithOptionalDemoFlag(
      supabase,
      'instagram_posts',
      DEMO_INSTAGRAM_POSTS.map((p) => ({ ...p, is_demo: true })),
      supportsIsDemo
    ),
  ]);

  if (!supportsTrackingColumns) {
    console.warn(
      '[SMART ORGA] Migration 003_demo_tracking.sql non encore appliquée : le verrou demo_seeded_at est actif en mémoire uniquement. Exécutez 003_demo_tracking.sql pour une persistance définitive.'
    );
  }

  seedCompletedInProcess = true;
}

export async function ensureDemoDataSeeded(): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase || seedCompletedInProcess) return;
  if (!inFlightSeed) {
    inFlightSeed = runDemoSeedIfNeeded(supabase).finally(() => {
      inFlightSeed = null;
    });
  }
  await inFlightSeed;
}
