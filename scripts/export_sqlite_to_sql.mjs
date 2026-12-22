import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DB_PATH = path.resolve(process.cwd(), 'data/al_tougha.db');
const OUT_PATH = path.resolve(process.cwd(), 'supabase/seed.sql');

if (!fs.existsSync(DB_PATH)) {
  console.error(`Base SQLite introuvable : ${DB_PATH}`);
  process.exit(1);
}

const db = new DatabaseSync(DB_PATH, { readOnly: true });

function sqlStr(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function sqlDate(val) {
  const s = val == null ? '' : String(val).trim();
  if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s)) return 'NULL';
  return `'${s.slice(0, 10)}'`;
}

function sqlBool(val) {
  return val ? 'TRUE' : 'FALSE';
}

function sqlInt(val, allowNull = false) {
  if (val === null || val === undefined || val === '') return allowNull ? 'NULL' : '0';
  const n = Number(val);
  return Number.isFinite(n) ? String(Math.round(n)) : allowNull ? 'NULL' : '0';
}

function sqlJsonb(val, fallback = '[]') {
  const raw = typeof val === 'string' && val.trim() ? val.trim() : fallback;
  try {
    const parsed = JSON.parse(raw);
    return `${sqlStr(JSON.stringify(parsed))}::jsonb`;
  } catch {
    return `${sqlStr(fallback)}::jsonb`;
  }
}

const lines = [];
lines.push('-- =============================================================================');
lines.push('-- Seed SMART ORGA (export non destructif depuis SQLite local vers Supabase)');
lines.push('-- À exécuter MANUELLEMENT dans Supabase SQL Editor uniquement si souhaité.');
lines.push('-- Utilise ON CONFLICT ... DO NOTHING pour préserver les données existantes.');
lines.push('-- =============================================================================');
lines.push('BEGIN;');
lines.push('');

// 1. site_settings
const site = db.prepare('SELECT * FROM site_settings WHERE id = 1').get();
if (site) {
  lines.push('-- 1. Paramètres du site');
  lines.push(
    `INSERT INTO public.site_settings (id, agency_name, logo_url, tagline, top_bar_departures, top_bar_destinations, phone, whatsapp, email, address, instagram_url, instagram_handle, facebook_url, tiktok_url, footer_description, terms_content, privacy_content, cancellation_general_content) VALUES (${[
      sqlInt(site.id),
      sqlStr(site.agency_name),
      sqlStr(site.logo_url),
      sqlStr(site.tagline),
      sqlStr(site.top_bar_departures),
      sqlStr(site.top_bar_destinations),
      sqlStr(site.phone),
      sqlStr(site.whatsapp),
      sqlStr(site.email),
      sqlStr(site.address),
      sqlStr(site.instagram_url),
      sqlStr(site.instagram_handle),
      sqlStr(site.facebook_url),
      sqlStr(site.tiktok_url),
      sqlStr(site.footer_description),
      sqlStr(site.terms_content),
      sqlStr(site.privacy_content),
      sqlStr(site.cancellation_general_content),
    ].join(', ')}) ON CONFLICT (id) DO NOTHING;`
  );
  lines.push('');
}

// 2. trip_categories (inséré AVANT homepage_settings pour satisfaire la clé étrangère)
const categories = db.prepare('SELECT * FROM trip_categories ORDER BY id ASC').all();
lines.push(`-- 2. Catégories (${categories.length})`);
for (const c of categories) {
  lines.push(
    `INSERT INTO public.trip_categories (id, title, slug, description, image_url, sort_order, is_active) VALUES (${sqlInt(c.id)}, ${sqlStr(c.title)}, ${sqlStr(c.slug)}, ${sqlStr(c.description)}, ${sqlStr(c.image_url)}, ${sqlInt(c.sort_order)}, ${sqlBool(c.is_active)}) ON CONFLICT (slug) DO NOTHING;`
  );
}
lines.push('');

// 3. homepage_settings
const home = db.prepare('SELECT * FROM homepage_settings WHERE id = 1').get();
if (home) {
  lines.push("-- 3. Paramètres de la page d'accueil");
  lines.push(
    `INSERT INTO public.homepage_settings (id, hero_badge, hero_title_line1, hero_title_highlight, hero_title_line2, hero_description, hero_primary_cta_label, hero_secondary_cta_label, stats_json, featured_kicker, featured_title, featured_subtitle, weekly_title, weekly_subtitle, category_showcase_id, special_offers_title, special_offers_subtitle, private_badge, private_title, private_description, private_cta_label, why_kicker, why_title, why_subtitle, why_items_json, team_kicker, team_title, team_subtitle, pillars_title, pillars_json, testimonials_badge, testimonials_title, testimonials_subtitle, instagram_title, instagram_subtitle, faq_kicker, faq_title, faq_subtitle) VALUES (${[
      sqlInt(home.id),
      sqlStr(home.hero_badge),
      sqlStr(home.hero_title_line1),
      sqlStr(home.hero_title_highlight),
      sqlStr(home.hero_title_line2),
      sqlStr(home.hero_description),
      sqlStr(home.hero_primary_cta_label),
      sqlStr(home.hero_secondary_cta_label),
      sqlJsonb(home.stats_json, '[]'),
      sqlStr(home.featured_kicker),
      sqlStr(home.featured_title),
      sqlStr(home.featured_subtitle),
      sqlStr(home.weekly_title),
      sqlStr(home.weekly_subtitle),
      sqlInt(home.category_showcase_id, true),
      sqlStr(home.special_offers_title),
      sqlStr(home.special_offers_subtitle),
      sqlStr(home.private_badge),
      sqlStr(home.private_title),
      sqlStr(home.private_description),
      sqlStr(home.private_cta_label),
      sqlStr(home.why_kicker),
      sqlStr(home.why_title),
      sqlStr(home.why_subtitle),
      sqlJsonb(home.why_items_json, '[]'),
      sqlStr(home.team_kicker),
      sqlStr(home.team_title),
      sqlStr(home.team_subtitle),
      sqlStr(home.pillars_title),
      sqlJsonb(home.pillars_json, '[]'),
      sqlStr(home.testimonials_badge),
      sqlStr(home.testimonials_title),
      sqlStr(home.testimonials_subtitle),
      sqlStr(home.instagram_title),
      sqlStr(home.instagram_subtitle),
      sqlStr(home.faq_kicker),
      sqlStr(home.faq_title),
      sqlStr(home.faq_subtitle),
    ].join(', ')}) ON CONFLICT (id) DO NOTHING;`
  );
  lines.push('');
}

// 4. homepage_sections
const hSections = db.prepare('SELECT * FROM homepage_sections ORDER BY id ASC').all();
lines.push(`-- 4. Sections d'accueil (${hSections.length})`);
for (const s of hSections) {
  lines.push(
    `INSERT INTO public.homepage_sections (id, section_key, label, is_visible, sort_order) VALUES (${sqlInt(s.id)}, ${sqlStr(s.section_key)}, ${sqlStr(s.label)}, ${sqlBool(s.is_visible)}, ${sqlInt(s.sort_order)}) ON CONFLICT (section_key) DO NOTHING;`
  );
}
lines.push('');

// 5. trips
const trips = db.prepare('SELECT * FROM trips ORDER BY id ASC').all();
lines.push(`-- 5. Voyages (${trips.length})`);
for (const t of trips) {
  lines.push(
    `INSERT INTO public.trips (id, category_id, title, slug, short_description, full_description, destination, region, itinerary_steps, duration_label, participants_range, departure_cities, promo_banner_text, base_price, old_price, offer_valid_until, status, is_featured, is_weekly, is_special_offer, is_popular, sort_order, seo_title, seo_description, cancellation_policy) VALUES (${[
      sqlInt(t.id),
      sqlInt(t.category_id, true),
      sqlStr(t.title),
      sqlStr(t.slug),
      sqlStr(t.short_description),
      sqlStr(t.full_description),
      sqlStr(t.destination),
      sqlStr(t.region),
      sqlJsonb(t.itinerary_steps_json, '[]'),
      sqlStr(t.duration_label),
      sqlStr(t.participants_range),
      sqlStr(t.departure_cities),
      sqlStr(t.promo_banner_text),
      sqlInt(t.base_price),
      sqlInt(t.old_price, true),
      sqlDate(t.offer_valid_until),
      sqlStr(t.status),
      sqlBool(t.is_featured),
      sqlBool(t.is_weekly),
      sqlBool(t.is_special_offer),
      sqlBool(t.is_popular),
      sqlInt(t.sort_order),
      sqlStr(t.seo_title),
      sqlStr(t.seo_description),
      sqlStr(t.cancellation_policy),
    ].join(', ')}) ON CONFLICT (slug) DO NOTHING;`
  );
}
lines.push('');

// 6..13 Relations de voyages
const tripImages = db.prepare('SELECT * FROM trip_images ORDER BY id ASC').all();
lines.push(`-- 6. Images des voyages (${tripImages.length})`);
for (const img of tripImages) {
  lines.push(
    `INSERT INTO public.trip_images (id, trip_id, url_thumb, url_card, url_large, alt_text, is_primary, sort_order) VALUES (${sqlInt(img.id)}, ${sqlInt(img.trip_id)}, ${sqlStr(img.url_thumb)}, ${sqlStr(img.url_card)}, ${sqlStr(img.url_large)}, ${sqlStr(img.alt_text)}, ${sqlBool(img.is_primary)}, ${sqlInt(img.sort_order)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

const departures = db.prepare('SELECT * FROM trip_departures ORDER BY id ASC').all();
lines.push(`-- 7. Départs (${departures.length})`);
for (const d of departures) {
  lines.push(
    `INSERT INTO public.trip_departures (id, trip_id, departure_date, label, seats_info, is_active, sort_order) VALUES (${sqlInt(d.id)}, ${sqlInt(d.trip_id)}, ${sqlDate(d.departure_date)}, ${sqlStr(d.label)}, ${sqlStr(d.seats_info)}, ${sqlBool(d.is_active)}, ${sqlInt(d.sort_order)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

const packages = db.prepare('SELECT * FROM trip_packages ORDER BY id ASC').all();
lines.push(`-- 8. Formules (${packages.length})`);
for (const p of packages) {
  lines.push(
    `INSERT INTO public.trip_packages (id, trip_id, name, description, price, old_price, included_services, conditions, is_default, sort_order) VALUES (${sqlInt(p.id)}, ${sqlInt(p.trip_id)}, ${sqlStr(p.name)}, ${sqlStr(p.description)}, ${sqlInt(p.price)}, ${sqlInt(p.old_price, true)}, ${sqlStr(p.included_services)}, ${sqlStr(p.conditions)}, ${sqlBool(p.is_default)}, ${sqlInt(p.sort_order)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

const days = db.prepare('SELECT * FROM trip_itinerary_days ORDER BY id ASC').all();
lines.push(`-- 9. Programme jour par jour (${days.length})`);
for (const d of days) {
  lines.push(
    `INSERT INTO public.trip_itinerary_days (id, trip_id, day_number, title, description, activities, image_url) VALUES (${sqlInt(d.id)}, ${sqlInt(d.trip_id)}, ${sqlInt(d.day_number)}, ${sqlStr(d.title)}, ${sqlStr(d.description)}, ${sqlJsonb(d.activities_json, '[]')}, ${sqlStr(d.image_url)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

const highlights = db.prepare('SELECT * FROM trip_highlights ORDER BY id ASC').all();
lines.push(`-- 10. Points forts (${highlights.length})`);
for (const h of highlights) {
  lines.push(
    `INSERT INTO public.trip_highlights (id, trip_id, label, sort_order) VALUES (${sqlInt(h.id)}, ${sqlInt(h.trip_id)}, ${sqlStr(h.label)}, ${sqlInt(h.sort_order)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

const inclusions = db.prepare('SELECT * FROM trip_inclusions ORDER BY id ASC').all();
lines.push(`-- 11. Services inclus (${inclusions.length})`);
for (const inc of inclusions) {
  lines.push(
    `INSERT INTO public.trip_inclusions (id, trip_id, label, sort_order) VALUES (${sqlInt(inc.id)}, ${sqlInt(inc.trip_id)}, ${sqlStr(inc.label)}, ${sqlInt(inc.sort_order)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

const exclusions = db.prepare('SELECT * FROM trip_exclusions ORDER BY id ASC').all();
lines.push(`-- 12. Services exclus (${exclusions.length})`);
for (const exc of exclusions) {
  lines.push(
    `INSERT INTO public.trip_exclusions (id, trip_id, label, sort_order) VALUES (${sqlInt(exc.id)}, ${sqlInt(exc.trip_id)}, ${sqlStr(exc.label)}, ${sqlInt(exc.sort_order)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

const sections = db.prepare('SELECT * FROM trip_sections ORDER BY id ASC').all();
lines.push(`-- 13. Blocs de contenu (${sections.length})`);
for (const sec of sections) {
  lines.push(
    `INSERT INTO public.trip_sections (id, trip_id, block_type, title, payload, is_visible, sort_order) VALUES (${sqlInt(sec.id)}, ${sqlInt(sec.trip_id)}, ${sqlStr(sec.block_type)}, ${sqlStr(sec.title)}, ${sqlJsonb(sec.payload_json, '{}')}, ${sqlBool(sec.is_visible)}, ${sqlInt(sec.sort_order)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

// 14..17 testimonials, team_members, faqs, instagram_posts
const testimonials = db.prepare('SELECT * FROM testimonials ORDER BY id ASC').all();
lines.push(`-- 14. Témoignages (${testimonials.length})`);
for (const ts of testimonials) {
  lines.push(
    `INSERT INTO public.testimonials (id, author_name, author_city, trip_title, rating, comment, published_date, is_verified, is_published, sort_order) VALUES (${sqlInt(ts.id)}, ${sqlStr(ts.author_name)}, ${sqlStr(ts.author_city)}, ${sqlStr(ts.trip_title)}, ${sqlInt(ts.rating)}, ${sqlStr(ts.comment)}, ${sqlStr(ts.published_date)}, ${sqlBool(ts.is_verified)}, ${sqlBool(ts.is_published)}, ${sqlInt(ts.sort_order)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

const team = db.prepare('SELECT * FROM team_members ORDER BY id ASC').all();
lines.push(`-- 15. Équipe (${team.length})`);
for (const m of team) {
  lines.push(
    `INSERT INTO public.team_members (id, name, role, bio, photo_url, instagram_url, sort_order, is_active) VALUES (${sqlInt(m.id)}, ${sqlStr(m.name)}, ${sqlStr(m.role)}, ${sqlStr(m.bio)}, ${sqlStr(m.photo_url)}, ${sqlStr(m.instagram_url)}, ${sqlInt(m.sort_order)}, ${sqlBool(m.is_active)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

const faqs = db.prepare('SELECT * FROM faqs ORDER BY id ASC').all();
lines.push(`-- 16. FAQ (${faqs.length})`);
for (const f of faqs) {
  lines.push(
    `INSERT INTO public.faqs (id, question, answer, sort_order, is_published) VALUES (${sqlInt(f.id)}, ${sqlStr(f.question)}, ${sqlStr(f.answer)}, ${sqlInt(f.sort_order)}, ${sqlBool(f.is_published)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

const ig = db.prepare('SELECT * FROM instagram_posts ORDER BY id ASC').all();
lines.push(`-- 17. Galerie Instagram (${ig.length})`);
for (const p of ig) {
  lines.push(
    `INSERT INTO public.instagram_posts (id, image_url, caption, post_url, sort_order, is_published) VALUES (${sqlInt(p.id)}, ${sqlStr(p.image_url)}, ${sqlStr(p.caption)}, ${sqlStr(p.post_url)}, ${sqlInt(p.sort_order)}, ${sqlBool(p.is_published)}) ON CONFLICT (id) DO NOTHING;`
  );
}
lines.push('');

// Synchronisation sûre des séquences SERIAL (MAX(id) IS NOT NULL évite de sauter id=1 sur table vide)
const serialTables = [
  'homepage_sections',
  'trip_categories',
  'trips',
  'trip_images',
  'trip_departures',
  'trip_packages',
  'trip_itinerary_days',
  'trip_highlights',
  'trip_inclusions',
  'trip_exclusions',
  'trip_sections',
  'bookings',
  'testimonials',
  'team_members',
  'faqs',
  'instagram_posts',
];

lines.push('-- Synchronisation des séquences SERIAL');
for (const tbl of serialTables) {
  lines.push(
    `SELECT setval(pg_get_serial_sequence('public.${tbl}', 'id'), COALESCE((SELECT MAX(id) FROM public.${tbl}), 1), (SELECT MAX(id) IS NOT NULL FROM public.${tbl}));`
  );
}

lines.push('');
lines.push('COMMIT;');
lines.push('');

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, lines.join('\n'), 'utf8');
console.log(`Seed SQL généré : ${OUT_PATH} (${lines.length} lignes)`);
