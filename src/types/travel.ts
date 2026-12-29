export interface SiteSettings {
  id: number;
  agency_name: string;
  logo_url: string;
  tagline: string;
  top_bar_departures: string;
  top_bar_destinations: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  instagram_url: string;
  instagram_handle: string;
  facebook_url: string;
  tiktok_url: string;
  footer_description: string;
  terms_content: string;
  privacy_content: string;
  cancellation_general_content: string;
}

export interface HomepageStat {
  value: string;
  label: string;
  tone: 'blue' | 'emerald' | 'amber';
}

export interface WhyUsItem {
  title: string;
  description: string;
  color: 'blue' | 'emerald' | 'violet' | 'teal';
}

export interface PillarItem {
  title: string;
  description: string;
  color: 'blue' | 'violet' | 'rose' | 'emerald';
}

export interface HomepageSettings {
  hero_badge: string;
  hero_title_line1: string;
  hero_title_highlight: string;
  hero_title_line2: string;
  hero_description: string;
  hero_primary_cta_label: string;
  hero_secondary_cta_label: string;
  mobile_hero_image_url?: string;
  stats: HomepageStat[];
  featured_kicker: string;
  featured_title: string;
  featured_subtitle: string;
  weekly_title: string;
  weekly_subtitle: string;
  category_showcase_id: number | null;
  special_offers_title: string;
  special_offers_subtitle: string;
  private_badge: string;
  private_title: string;
  private_description: string;
  private_cta_label: string;
  why_kicker: string;
  why_title: string;
  why_subtitle: string;
  why_items: WhyUsItem[];
  team_kicker: string;
  team_title: string;
  team_subtitle: string;
  pillars_title: string;
  pillars: PillarItem[];
  testimonials_badge: string;
  testimonials_title: string;
  testimonials_subtitle: string;
  instagram_title: string;
  instagram_subtitle: string;
  faq_kicker: string;
  faq_title: string;
  faq_subtitle: string;
}

export interface HomepageSectionConfig {
  id: number;
  section_key: string;
  label: string;
  is_visible: boolean;
  sort_order: number;
}

export interface TripCategory {
  id: number;
  title: string;
  slug: string;
  description: string;
  image_url: string;
  sort_order: number;
  is_active: boolean;
  trip_count?: number;
  is_demo?: boolean;
}

export interface TripSummary {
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
  departure_mode?: 'specific' | 'recurring' | null;
  recurrence_days?: number[];
  recurrence_start?: string;
  recurrence_end?: string;
  highlights_preview: string[];
  is_demo?: boolean;
}

export interface TripImage {
  id?: number;
  url_thumb: string;
  url_card: string;
  url_large: string;
  alt_text: string;
  is_primary: boolean;
  sort_order: number;
}

export interface TripDeparture {
  id?: number;
  departure_date: string;
  label: string;
  seats_info: string;
  is_active: boolean;
  sort_order: number;
}

export interface TripPackage {
  id?: number;
  name: string;
  description: string;
  price: number;
  old_price: number | null;
  included_services: string;
  conditions: string;
  is_default: boolean;
  sort_order: number;
}

export interface TripItineraryDay {
  id?: number;
  day_number: number;
  title: string;
  description: string;
  activities: string[];
  image_url: string;
}

export interface TripLabelItem {
  id?: number;
  label: string;
  sort_order: number;
}

export type TripBlockType = 'text' | 'image_text' | 'gallery' | 'highlights' | 'faq' | 'info';

export interface TripSectionBlock {
  id?: number;
  block_type: TripBlockType;
  title: string;
  payload: Record<string, unknown>;
  is_visible: boolean;
  sort_order: number;
}

export interface TripDetail extends TripSummary {
  full_description: string;
  program_text?: string;
  program_column_ready?: boolean;
  seo_title: string;
  seo_description: string;
  cancellation_policy: string;
  created_at: string;
  updated_at: string;
  images: TripImage[];
  departures: TripDeparture[];
  packages: TripPackage[];
  itinerary_days: TripItineraryDay[];
  highlights: TripLabelItem[];
  inclusions: TripLabelItem[];
  exclusions: TripLabelItem[];
  sections: TripSectionBlock[];
}

export interface Testimonial {
  id: number;
  author_name: string;
  author_city: string;
  trip_title: string;
  rating: number;
  comment: string;
  photo_url?: string;
  published_date: string;
  is_verified: boolean;
  is_published: boolean;
  sort_order: number;
  is_demo?: boolean;
}

export interface TeamMember {
  id: number;
  name: string;
  role: string;
  bio: string;
  full_bio?: string;
  photo_url: string;
  instagram_url: string;
  sort_order: number;
  is_active: boolean;
  is_demo?: boolean;
}

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  sort_order: number;
  is_published: boolean;
  is_demo?: boolean;
}

export interface InstagramPost {
  id: number;
  image_url: string;
  caption: string;
  post_url: string;
  sort_order: number;
  is_published: boolean;
  is_demo?: boolean;
}

export type BookingStatus = 'nouvelle' | 'en_cours' | 'confirmee' | 'refusee' | 'annulee';

export interface BookingRecord {
  id: number;
  trip_id: number | null;
  package_id: number | null;
  trip_title_snapshot: string;
  package_name_snapshot: string;
  reference_price_snapshot: number;
  departure_label: string;
  participants_count: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  customer_notes: string;
  internal_notes: string;
  status: BookingStatus;
  source: 'web' | 'devis_prive';
  created_at: string;
  updated_at: string;
}

export interface CustomHomepageSection {
  id: number;
  title: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  trip_ids: number[];
  trips?: TripSummary[];
  created_at?: string;
  updated_at?: string;
}

export interface BootstrapData {
  siteSettings: SiteSettings;
  homepageSettings: HomepageSettings;
  homepageSections: HomepageSectionConfig[];
  customSections?: CustomHomepageSection[];
  customSectionsTableReady?: boolean;
  mobileHeroColumnReady?: boolean;
  testimonialPhotoColumnReady?: boolean;
  tripProgramColumnReady?: boolean;
  categories: TripCategory[];
  testimonials: Testimonial[];
  team: TeamMember[];
  faqs: FaqItem[];
  instagram: InstagramPost[];
  totalPublishedTrips: number;
}
