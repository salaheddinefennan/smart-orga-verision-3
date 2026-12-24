import type {
  HomepageSectionConfig,
  HomepageSettings,
  SiteSettings,
} from '../src/types/travel';

export const DEMO_SEED_VERSION = 'v1';

export const OFFICIAL_LOGO_URL = '/assets/aistudio/smartorg-_1__0dcfe544.png';

export const DEMO_HERO_FALLBACK_IMAGE = '/src/assets/images/hero_merzouga_desert_1797548137098.jpg';

export const DEFAULT_MOBILE_HERO_FALLBACK_IMAGE = '/src/assets/images/trip_dakhla_lagoon_1797548137934.jpg';

export const OFFICIAL_PRIMARY_WHATSAPP = '+212 690 060 366';
export const OFFICIAL_BOOKING_WHATSAPP = '+212 663 400 968';
export const OFFICIAL_EMAIL = 'smartorga.travel@gmail.com';

const LEGACY_PLACEHOLDER_DIGITS = new Set(['212600000000', '0600000000']);
const LEGACY_PLACEHOLDER_EMAILS = new Set([
  'contact@al-tougha.ma',
  'contact@smart-orga.ma',
]);

export function normalizeOfficialSiteContacts(merged: Record<string, unknown>): void {
  const waDigits = String(merged.whatsapp ?? '').replace(/[^\d]/g, '');
  if (!waDigits || LEGACY_PLACEHOLDER_DIGITS.has(waDigits)) {
    merged.whatsapp = OFFICIAL_PRIMARY_WHATSAPP;
  }
  const phoneDigits = String(merged.phone ?? '').replace(/[^\d]/g, '');
  if (!phoneDigits || LEGACY_PLACEHOLDER_DIGITS.has(phoneDigits)) {
    merged.phone = OFFICIAL_BOOKING_WHATSAPP;
  }
  const emailLower = String(merged.email ?? '').trim().toLowerCase();
  if (!emailLower || LEGACY_PLACEHOLDER_EMAILS.has(emailLower)) {
    merged.email = OFFICIAL_EMAIL;
  }
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 1,
  agency_name: 'SMART ORGA',
  logo_url: OFFICIAL_LOGO_URL,
  tagline: 'Voyages organisés, excursions et séjours sur-mesure',
  top_bar_departures: 'Départs Garantis de Casablanca & Rabat',
  top_bar_destinations: 'Maroc : Désert, Plages, Montagnes & Cités Impériales',
  phone: OFFICIAL_BOOKING_WHATSAPP,
  whatsapp: OFFICIAL_PRIMARY_WHATSAPP,
  email: OFFICIAL_EMAIL,
  address: 'Casablanca & Rabat, Maroc',
  instagram_url: '',
  instagram_handle: '@smart_orga',
  facebook_url: '',
  tiktok_url: '',
  footer_description:
    'Agence marocaine spécialisée dans les voyages organisés en groupe, circuits authentiques au Maroc et séjours privatisés sur-mesure au départ de Casablanca et Rabat.',
  terms_content:
    "Les demandes envoyées via la plateforme constituent des pré-réservations gratuites sans paiement en ligne immédiat. Notre équipe confirme définitivement chaque inscription après vérification des disponibilités, de la formule et du nombre de participants.",
  privacy_content:
    "Les informations transmises dans nos formulaires de réservation et de contact sont utilisées uniquement pour traiter votre demande et assurer le suivi de votre séjour avec l'équipe SMART ORGA.",
  cancellation_general_content:
    "Les conditions d'annulation et de report varient selon le séjour et la formule retenue. Consultez les modalités spécifiques sur la fiche de chaque voyage ou rapprochez-vous de notre équipe.",
};

export const DEFAULT_HOMEPAGE_SETTINGS: HomepageSettings = {
  hero_badge: 'EXPLOREZ LE MAROC AUTREMENT',
  hero_title_line1: 'Voyagez en groupe et créez des souvenirs',
  hero_title_highlight: 'avec Smart Orga',
  hero_title_line2: ', pensés pour vous.',
  hero_description:
    "SMART ORGA vous accompagne dans des excursions authentiques, des circuits désert inoubliables et des voyages sur-mesure en groupe ou privatisés. Départs chaque semaine depuis Casablanca et Rabat.",
  hero_primary_cta_label: 'Découvrir nos séjours',
  hero_secondary_cta_label: 'Séjours populaires',
  mobile_hero_image_url: '',
  stats: [
    { value: '+500', label: 'Voyageurs satisfaits', tone: 'blue' },
    { value: '100%', label: 'Départs garantis', tone: 'emerald' },
    { value: '24/7', label: 'Support WhatsApp', tone: 'amber' },
  ],
  featured_kicker: 'NOTRE SÉLECTION',
  featured_title: 'Voyages à la Une',
  featured_subtitle:
    'Les séjours les plus populaires sélectionnés par notre équipe, avec départs garantis et tarifs transparents.',
  weekly_title: 'Voyages de la Semaine',
  weekly_subtitle: 'Départs chaque vendredi depuis Casablanca et Rabat.',
  category_showcase_id: null,
  special_offers_title: 'Offres Spéciales & Bons Plans',
  special_offers_subtitle: 'Profitez de nos meilleurs tarifs et offres du moment.',
  private_badge: "VOYAGE PRIVATISÉ OU D'ENTREPRISE",
  private_title: 'Vous souhaitez privatiser un séjour ou créer un itinéraire sur-mesure ?',
  private_description:
    "Idéal pour les groupes d'amis, anniversaires, comités d'entreprise (CE) et team-buildings. Itinéraire, dates et budget 100% personnalisables.",
  private_cta_label: 'Demander un devis sur-mesure',
  why_kicker: "L'EXCELLENCE DU VOYAGE ORGANISÉ",
  why_title: 'Pourquoi Choisir SMART ORGA pour votre Aventure ?',
  why_subtitle:
    'Nous sélectionnons les meilleurs itinéraires pour vous offrir une expérience marocaine authentique et sereine.',
  why_items: [
    {
      title: 'Transport & Hébergement',
      description:
        'Minibus et autocars récents et confortables. Hébergements contrôlés, chambres privatisées et bivouacs de qualité.',
      color: 'blue',
    },
    {
      title: 'Ambiance & Accompagnement',
      description:
        'Une ambiance conviviale et des accompagnateurs passionnés pour vous faire découvrir les régions visitées.',
      color: 'emerald',
    },
    {
      title: 'Tarifs 100% Transparents',
      description:
        'Tout ce qui est inclus est clairement indiqué à l’avance. Zéro mauvaise surprise ou frais cachés.',
      color: 'violet',
    },
    {
      title: 'Support WhatsApp 7j/7',
      description:
        'Une équipe réactive à votre écoute pour préparer votre voyage et vous assister.',
      color: 'teal',
    },
  ],
  team_kicker: 'QUI SOMMES-NOUS',
  team_title: "L'Équipe SMART ORGA",
  team_subtitle:
    'Des passionnés dévoués à concevoir vos plus beaux souvenirs de voyage à travers le Maroc.',
  pillars_title: 'Nos 4 Piliers Fondamentaux',
  pillars: [
    {
      title: 'Authenticité & Racines',
      description:
        "Des rencontres vraies chez l'habitant, des nuits sous tentes nomades et des repas traditionnels cuisinés avec soin.",
      color: 'blue',
    },
    {
      title: 'Sécurité & Confort Absolu',
      description:
        'Véhicules touristiques récents et climatisés, chauffeurs professionnels et assurances complètes.',
      color: 'violet',
    },
    {
      title: 'Esprit de Groupe & Bienveillance',
      description:
        'Que vous voyagiez seul(e), en couple ou entre amis, vous êtes immédiatement intégré(e) à une grande famille.',
      color: 'rose',
    },
    {
      title: 'Écotourisme Responsable',
      description:
        'Soutien direct aux coopératives féminines, aux muletiers locaux et respect strict des écosystèmes fragiles.',
      color: 'emerald',
    },
  ],
  testimonials_badge: 'AVIS CLIENTS',
  testimonials_title: 'Ils ont voyagé avec nous',
  testimonials_subtitle: 'Découvrez les expériences de notre communauté de voyageurs',
  instagram_title: 'Instants de Bonheur Capturés',
  instagram_subtitle: 'Suivez nos aventures régulières en temps réel sur les réseaux sociaux.',
  faq_kicker: 'TOUT CE QUE VOUS DEVEZ SAVOIR',
  faq_title: 'Foire Aux Questions (FAQ)',
  faq_subtitle:
    'Une interrogation sur le déroulement, le transport ou les modalités ? Nous vous répondons en toute transparence.',
};

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  { id: 1, section_key: 'hero', label: 'Bannière principale (Hero)', is_visible: true, sort_order: 1 },
  { id: 2, section_key: 'featured', label: 'Voyages à la Une', is_visible: true, sort_order: 2 },
  { id: 3, section_key: 'weekly', label: 'Voyages de la Semaine', is_visible: true, sort_order: 3 },
  { id: 4, section_key: 'category_showcase', label: 'Vitrine thématique / Destination', is_visible: true, sort_order: 4 },
  { id: 5, section_key: 'special_offers', label: 'Offres Spéciales & Bons Plans', is_visible: true, sort_order: 5 },
  { id: 6, section_key: 'catalog_banner', label: 'Bandeau Explorer le catalogue', is_visible: true, sort_order: 6 },
  { id: 7, section_key: 'recently_viewed', label: 'Consultés récemment', is_visible: true, sort_order: 7 },
  { id: 8, section_key: 'private_trips', label: 'Voyage privatisé / Sur-mesure', is_visible: true, sort_order: 8 },
  { id: 9, section_key: 'why_us', label: 'Pourquoi choisir SMART ORGA', is_visible: true, sort_order: 9 },
  { id: 10, section_key: 'team', label: 'Équipe SMART ORGA', is_visible: true, sort_order: 10 },
  { id: 11, section_key: 'pillars', label: 'Nos 4 Piliers Fondamentaux', is_visible: true, sort_order: 11 },
  { id: 12, section_key: 'testimonials', label: 'Avis & Témoignages', is_visible: true, sort_order: 12 },
  { id: 13, section_key: 'instagram', label: 'Galerie Instagram', is_visible: true, sort_order: 13 },
  { id: 14, section_key: 'faq', label: 'Foire Aux Questions (FAQ)', is_visible: true, sort_order: 14 },
];

export interface DemoCategorySeed {
  title: string;
  slug: string;
  description: string;
  image_url: string;
  sort_order: number;
}

export const DEMO_CATEGORIES: DemoCategorySeed[] = [
  {
    title: 'Weekend & Escapades',
    slug: 'weekend-escapades',
    description: 'Évasions courtes clés en main pour décrocher le temps d’un weekend.',
    image_url: '/src/assets/images/trip_chefchaouen_akchour_1797548138450.jpg',
    sort_order: 1,
  },
  {
    title: 'Désert & Aventure',
    slug: 'desert-aventure',
    description: 'Merzouga, Ouarzazate, Dakhla et nuits étoilées.',
    image_url: '/src/assets/images/hero_merzouga_desert_1797548137098.jpg',
    sort_order: 2,
  },
  {
    title: 'Montagne & Trekking',
    slug: 'montagne-trekking',
    description: 'Vallées de l’Atlas, cascades d’Ouzoud et randonnées guidées.',
    image_url: '/src/assets/images/trip_atlas_imlil_1797548140060.jpg',
    sort_order: 3,
  },
  {
    title: 'Plage & Détente',
    slug: 'plage-detente',
    description: 'Lagunes turquoise et escapades côtières atlantiques.',
    image_url: '/src/assets/images/trip_dakhla_lagoon_1797548137934.jpg',
    sort_order: 4,
  },
  {
    title: 'Cités Impériales',
    slug: 'cites-imperiales',
    description: 'Histoire, kasbahs, médinas et patrimoine architectural.',
    image_url: '/src/assets/images/trip_ouarzazate_kasbah_1797548137995.jpg',
    sort_order: 5,
  },
  {
    title: "Voyages à l'Étranger",
    slug: 'voyages-etranger',
    description: 'Séjours internationaux organisés en petits groupes.',
    image_url: '/src/assets/images/trip_dakhla_lagoon_1797548137934.jpg',
    sort_order: 6,
  },
];

export interface DemoTripSeed {
  category_slug: string;
  title: string;
  slug: string;
  short_description: string;
  full_description: string;
  destination: string;
  region: string;
  itinerary_steps: string[];
  duration_label: string;
  participants_range: string;
  departure_cities: string;
  promo_banner_text: string;
  base_price: number;
  old_price: number | null;
  offer_valid_until: string | null;
  status: 'published' | 'draft';
  is_featured: boolean;
  is_weekly: boolean;
  is_special_offer: boolean;
  is_popular: boolean;
  sort_order: number;
  seo_title: string;
  seo_description: string;
  cancellation_policy: string;
  images: Array<{ url: string; alt: string; is_primary: boolean }>;
  departures: Array<{ label: string; seats_info: string; departure_date: string | null }>;
  packages: Array<{
    name: string;
    description: string;
    price: number;
    old_price: number | null;
    included_services: string;
    conditions: string;
    is_default: boolean;
  }>;
  days: Array<{ day_number: number; title: string; description: string; activities: string[] }>;
  highlights: string[];
  inclusions: string[];
  exclusions: string[];
  sections?: Array<{ block_type: string; title: string; payload: Record<string, unknown> }>;
}

export const DEMO_TRIPS: DemoTripSeed[] = [
  {
    category_slug: 'desert-aventure',
    title: 'Voyage de rêve à Merzouga : Luxe, aventure et magie du désert',
    slug: 'voyage-merzouga-luxe-desert',
    short_description:
      'Vivez une escapade inoubliable au cœur des dunes de Merzouga avec bivouac sous les étoiles, excursion en 4x4 et méharée au coucher du soleil.',
    full_description:
      "Vivez la magie absolue du Sahara marocain avec notre séjour organisé à Merzouga, Arfoud et Rissani. Profitez d'un hébergement confortable, d'une excursion en 4x4 à travers les dunes, d'une méharée en dromadaire au coucher du soleil et d'une ambiance inoubliable autour du feu de camp.",
    destination: 'Merzouga',
    region: 'Désert & Sud',
    itinerary_steps: ['Merzouga', 'Rissani', 'Arfoud', 'Aïn El Ati'],
    duration_label: '3 jours / 1 nuit',
    participants_range: '1 à 45 personnes',
    departure_cities: 'Casablanca · Rabat',
    promo_banner_text: 'Offre Spéciale Sahara : -310 MAD en formule bus',
    base_price: 990,
    old_price: 1300,
    offer_valid_until: '2027-06-30',
    status: 'published',
    is_featured: true,
    is_weekly: true,
    is_special_offer: true,
    is_popular: true,
    sort_order: 1,
    seo_title: 'Voyage Merzouga 3 jours — SMART ORGA',
    seo_description:
      'Découvrez notre circuit organisé à Merzouga au départ de Casablanca et Rabat : dunes de l’Erg Chebbi, bivouac et excursions.',
    cancellation_policy:
      'Modification gratuite jusqu’à 7 jours avant le départ. Annulation avec avoir valable 6 mois jusqu’à 5 jours avant le départ.',
    images: [
      {
        url: '/src/assets/images/hero_merzouga_desert_1797548137098.jpg',
        alt: 'Dunes dorées et campement nomade à Merzouga',
        is_primary: true,
      },
      {
        url: '/src/assets/images/trip_ouarzazate_kasbah_1797548137995.jpg',
        alt: 'Kasbah sur la route du désert',
        is_primary: false,
      },
    ],
    departures: [
      { label: 'Chaque vendredi', seats_info: 'Départ garanti', departure_date: null },
      { label: 'Prochain départ spécial vacances', seats_info: 'Places limitées', departure_date: '2027-01-22' },
    ],
    packages: [
      {
        name: 'Formule Bus Confort (3 jours / 1 nuit)',
        description: 'Transport touristique, hébergement hôtel/bivouac, repas inclus au programme et encadrement.',
        price: 990,
        old_price: 1300,
        included_services: 'Autocar climatisé, bivouac standard, petit-déjeuner & dîner, méharée.',
        conditions: 'Acompte de confirmation après validation de votre place par notre équipe.',
        is_default: true,
      },
      {
        name: 'Formule Confort+ (Chambre & Bivouac Supérieur)',
        description: 'Hébergement supérieur avec tente privatisée équipée, excursion 4x4 et repas complets inclus.',
        price: 1690,
        old_price: 1990,
        included_services: 'Transport grand confort, bivouac supérieur, excursion 4x4, demi-pension.',
        conditions: 'Selon disponibilité des tentes privatisées à la date choisie.',
        is_default: false,
      },
    ],
    days: [
      {
        day_number: 1,
        title: 'Départ de Casablanca & Rabat vers la vallée du Ziz',
        description:
          'Rendez-vous en soirée, trajet de nuit dans un autocar touristique grand confort avec pauses régulières.',
        activities: ['Accueil des voyageurs', 'Briefing du séjour', 'Pauses confort'],
      },
      {
        day_number: 2,
        title: 'Rissani, Arfoud & coucher de soleil dans les dunes',
        description:
          'Petit-déjeuner à l’arrivée, visite du marché traditionnel de Rissani, départ vers l’Erg Chebbi, méharée au coucher du soleil et soirée musicale autour du feu.',
        activities: ['Souk de Rissani', 'Balade à dos de dromadaire', 'Dîner & soirée nomade'],
      },
      {
        day_number: 3,
        title: 'Lever de soleil, source Aïn El Ati & retour',
        description:
          'Réveil face aux dunes, petit-déjeuner berbère, arrêt panoramique à la vallée du Ziz et retour serein vers Rabat et Casablanca.',
        activities: ['Lever de soleil sur les dunes', 'Panorama de la vallée du Ziz', 'Retour en soirée'],
      },
    ],
    highlights: [
      'Coucher de soleil sur les dunes dorées',
      'Excursion en 4x4 dans le désert',
      'Aventure en dromadaire au cœur de Merzouga',
    ],
    inclusions: [
      'Transport touristique climatisé aller-retour',
      'Hébergement 1 nuit en bivouac ou hôtel de qualité',
      'Petit-déjeuner et dîner inclus au programme',
      'Accompagnement par notre équipe SMART ORGA',
    ],
    exclusions: [
      'Activités optionnelles (quad, buggy, sandboard)',
      'Déjeuners en cours de route et dépenses personnelles',
    ],
    sections: [
      {
        block_type: 'info',
        title: 'Conseils pratiques pour votre séjour',
        payload: {
          text: 'Prévoyez des vêtements chauds pour la soirée dans le désert ainsi que des lunettes de soleil et de la crème solaire pour les excursions en journée.',
        },
      },
    ],
  },
  {
    category_slug: 'montagne-trekking',
    title: 'Excursion Magique : Marrakech & Imlil – Agafay / Dar El Fallah / Palmeraie',
    slug: 'excursion-marrakech-imlil-agafay',
    short_description:
      'Échappez au quotidien entre les sommets de l’Atlas à Imlil, l’authenticité de Marrakech et le charme du désert d’Agafay.',
    full_description:
      'Un séjour complet combinant air pur de la montagne, patrimoine de la ville ocre et ambiance détendue dans les environs de Marrakech.',
    destination: 'Marrakech',
    region: "Région de l'Atlas",
    itinerary_steps: ['Marrakech', 'Imlil', 'Agafay', 'Palmeraie'],
    duration_label: '3 jours / 2 nuits',
    participants_range: '1 à 40 personnes',
    departure_cities: 'Casablanca · Rabat',
    promo_banner_text: 'Tarif groupe garanti : -200 MAD ce mois-ci',
    base_price: 900,
    old_price: 1100,
    offer_valid_until: '2027-06-30',
    status: 'published',
    is_featured: true,
    is_weekly: true,
    is_special_offer: false,
    is_popular: true,
    sort_order: 2,
    seo_title: 'Marrakech, Imlil & Agafay 3 jours — SMART ORGA',
    seo_description:
      'Escapade organisée de 3 jours à Marrakech, vallée d’Imlil et désert d’Agafay au départ de Casablanca et Rabat.',
    cancellation_policy:
      'Annulation flexible avec report jusqu’à 5 jours avant le départ selon les conditions de l’hébergement.',
    images: [
      {
        url: '/src/assets/images/trip_atlas_imlil_1797548140060.jpg',
        alt: "Vallée d'Imlil dans le Haut Atlas",
        is_primary: true,
      },
      {
        url: '/src/assets/images/hero_merzouga_desert_1797548137098.jpg',
        alt: 'Ambiance désert au coucher du soleil',
        is_primary: false,
      },
    ],
    departures: [{ label: 'Chaque vendredi', seats_info: 'Départ garanti', departure_date: null }],
    packages: [
      {
        name: 'Formule Standard Hôtel 3★',
        description: 'Transport aller-retour, 2 nuits avec petit-déjeuner et sorties guidées.',
        price: 900,
        old_price: 1100,
        included_services: 'Transport climatisé, hôtel 3★, petits déjeuners, guide local.',
        conditions: 'Chambre double ou triple.',
        is_default: true,
      },
      {
        name: 'Formule Riad Charme & Agafay',
        description: 'Séjour en riad sélectionné avec dîner-spectacle au campement d’Agafay.',
        price: 1350,
        old_price: 1550,
        included_services: 'Riad de charme, dîner sous les étoiles à Agafay, transfert privé.',
        conditions: 'Places limitées par départ.',
        is_default: false,
      },
    ],
    days: [
      {
        day_number: 1,
        title: 'Arrivée à Marrakech & médina',
        description: 'Installation à l’hôtel puis balade libre dans la place Jemaa el-Fna.',
        activities: ['Installation', 'Visite libre de la médina'],
      },
      {
        day_number: 2,
        title: 'Vallée d’Imlil & Haut Atlas',
        description: 'Randonnée douce accessible à tous avec vue panoramique sur le Toubkal.',
        activities: ['Randonnée guidée', 'Déjeuner traditionnel chez l’habitant'],
      },
      {
        day_number: 3,
        title: 'Palmeraie & retour',
        description: 'Matinée détente avant le retour vers Rabat et Casablanca.',
        activities: ['Palmeraie', 'Temps libre & retour'],
      },
    ],
    highlights: [
      'Panorama spectaculaire sur le Haut Atlas',
      'Découverte de la vallée d’Imlil',
      'Soirée conviviale aux portes d’Agafay',
    ],
    inclusions: [
      'Transport touristique aller-retour',
      '2 nuits d’hébergement avec petit-déjeuner',
      'Accompagnement SMART ORGA',
    ],
    exclusions: ['Déjeuners et activités quad/chameau optionnelles'],
  },
  {
    category_slug: 'montagne-trekking',
    title: 'Voyage de Ouzoud, Marrakech et Béni Mellal – 3 jours de nature, détente et découverte',
    slug: 'voyage-ouzoud-marrakech-beni-mellal',
    short_description:
      'Admirez les célèbres cascades d’Ouzoud, le lac de Bin El Ouidane et l’atmosphère chaleureuse de Marrakech.',
    full_description:
      'Un itinéraire équilibré mêlant fraîcheur des chutes d’Ouzoud, détente au bord du lac Bin El Ouidane et temps libre dans la ville rouge.',
    destination: 'Ouzoud',
    region: "Région de l'Atlas",
    itinerary_steps: ['Marrakech', 'Ouzoud', 'Béni Mellal', 'Bin El Ouidane'],
    duration_label: '3 jours / 2 nuits',
    participants_range: '1 à 40 personnes',
    departure_cities: 'Rabat · Mohammedia · Casablanca',
    promo_banner_text: '',
    base_price: 650,
    old_price: 750,
    offer_valid_until: '2027-06-30',
    status: 'published',
    is_featured: true,
    is_weekly: true,
    is_special_offer: true,
    is_popular: true,
    sort_order: 3,
    seo_title: 'Ouzoud, Marrakech & Bin El Ouidane — SMART ORGA',
    seo_description:
      'Partez découvrir les cascades d’Ouzoud et Bin El Ouidane lors d’un weekend organisé à petit prix.',
    cancellation_policy: 'Avoir valable 3 mois en cas d’annulation au moins 5 jours avant le départ.',
    images: [
      {
        url: '/src/assets/images/trip_ouzoud_waterfalls_1797548138560.jpg',
        alt: "Cascades d'Ouzoud entourées de verdure",
        is_primary: true,
      },
    ],
    departures: [{ label: 'Chaque vendredi', seats_info: 'Départ garanti', departure_date: null }],
    packages: [
      {
        name: 'Formule Essentielle (3 jours / 2 nuits)',
        description: 'Transport aller-retour, hébergement confortable et visites accompagnées.',
        price: 650,
        old_price: 750,
        included_services: 'Transport, 2 nuits, petits déjeuners, visites.',
        conditions: 'Réservation sur confirmation de place.',
        is_default: true,
      },
    ],
    days: [
      {
        day_number: 1,
        title: 'Départ vers Béni Mellal & Bin El Ouidane',
        description: 'Arrêt photo panoramique au bord du lac et temps libre.',
        activities: ['Belvédère Aïn Asserdoun', 'Lac Bin El Ouidane'],
      },
      {
        day_number: 2,
        title: 'Cascades d’Ouzoud',
        description: 'Balade jusqu’au pied des cascades et excursion optionnelle en barque.',
        activities: ['Randonnée aux cascades', 'Rencontre avec les singes magots'],
      },
    ],
    highlights: [
      'Les plus hautes cascades d’Afrique du Nord',
      'Vue imprenable sur le lac Bin El Ouidane',
      'Ambiance de groupe conviviale',
    ],
    inclusions: [
      'Transport touristique aller-retour',
      '2 nuits avec petit-déjeuner',
      'Guide accompagnateur',
    ],
    exclusions: ['Déjeuners et activités nautiques optionnelles'],
  },
  {
    category_slug: 'plage-detente',
    title: 'Dakhla & La Dune Blanche – Entre lagune turquoise et désert atlantique',
    slug: 'dakhla-dune-blanche-lagune',
    short_description:
      'L’évasion ultime dans le Grand Sud marocain : lagune turquoise, source thermale Asmaa et Dune Blanche.',
    full_description:
      'Découvrez l’un des joyaux naturels du Maroc où le désert doré rencontre les eaux turquoise de l’océan Atlantique.',
    destination: 'Dakhla',
    region: 'Sud du Maroc',
    itinerary_steps: ['Dakhla', 'La Dune Blanche', 'Île du Dragon'],
    duration_label: '4 jours / 3 nuits',
    participants_range: '1 à 25 personnes',
    departure_cities: 'Casablanca · Rabat',
    promo_banner_text: 'Promotion Grand Sud : -400 MAD sur les premières inscriptions',
    base_price: 2500,
    old_price: 2900,
    offer_valid_until: '2027-07-31',
    status: 'published',
    is_featured: true,
    is_weekly: false,
    is_special_offer: true,
    is_popular: true,
    sort_order: 4,
    seo_title: 'Voyage Dakhla & Dune Blanche — SMART ORGA',
    seo_description:
      'Séjour de 4 jours à Dakhla avec excursion en 4x4 à la Dune Blanche, Île du Dragon et lagune turquoise.',
    cancellation_policy:
      'Conditions spécifiques selon les billets et réservations hôtelières confirmées.',
    images: [
      {
        url: '/src/assets/images/trip_dakhla_lagoon_1797548137934.jpg',
        alt: 'Lagune turquoise et Dune Blanche à Dakhla',
        is_primary: true,
      },
    ],
    departures: [
      { label: 'Départs programmés chaque mois', seats_info: 'Sur demande', departure_date: null },
    ],
    packages: [
      {
        name: 'Formule Découverte Dakhla (4j / 3n)',
        description: 'Hôtel face à la lagune, transferts locaux et excursions en 4x4 incluses.',
        price: 2500,
        old_price: 2900,
        included_services: '3 nuits en demi-pension, excursions 4x4, transfert aéroport.',
        conditions: 'Vol non inclus (option disponible sur devis).',
        is_default: true,
      },
    ],
    days: [
      {
        day_number: 1,
        title: 'Accueil à Dakhla & coucher de soleil',
        description: 'Installation à l’hôtel et découverte du front de lagune.',
        activities: ['Transfert & accueil', 'Balade libre'],
      },
      {
        day_number: 2,
        title: 'Excursion 4x4 Dune Blanche & source Asmaa',
        description: 'Journée complète en 4x4 à travers la lagune et bain thermal naturel.',
        activities: ['La Dune Blanche', 'Source Asmaa', 'Ferme ostréicole'],
      },
    ],
    highlights: [
      'Lagune turquoise unique au monde',
      'Excursion 4x4 à la Dune Blanche',
      'Détente en bord de mer',
    ],
    inclusions: [
      'Hébergement 3 nuits en demi-pension',
      'Excursion 4x4 Dune Blanche',
      'Encadrement local',
    ],
    exclusions: ['Dépenses personnelles et sports nautiques (kitesurf)'],
  },
  {
    category_slug: 'desert-aventure',
    title: 'Aux Portes du Désert 4 Jours : Merzouga & Ouarzazate – Une aventure inoubliable',
    slug: 'portes-desert-ouarzazate-merzouga',
    short_description:
      'Traversez le col de Tichka, les kasbahs classées à l’UNESCO et les gorges du Todgha jusqu’à Merzouga.',
    full_description:
      'Le circuit complet des grandes kasbahs du Sud marocain : Aït Benhaddou, Ouarzazate, vallée des Roses, gorges du Todgha et nuit au Sahara.',
    destination: 'Ouarzazate',
    region: 'Désert & Sud',
    itinerary_steps: ['Merzouga', 'Erfoud', 'Rissani', 'Gorges du Todgha', 'Ouarzazate'],
    duration_label: '4 jours / 2 nuits',
    participants_range: '1 à 40 personnes',
    departure_cities: 'Casablanca · Rabat',
    promo_banner_text: '',
    base_price: 1400,
    old_price: 1600,
    offer_valid_until: '2027-06-30',
    status: 'published',
    is_featured: false,
    is_weekly: false,
    is_special_offer: false,
    is_popular: true,
    sort_order: 5,
    seo_title: 'Circuit Ouarzazate & Merzouga 4 jours — SMART ORGA',
    seo_description: 'Visitez Aït Benhaddou, Ouarzazate, les gorges du Todgha et Merzouga.',
    cancellation_policy: 'Annulation flexible jusqu’à 7 jours avant le départ.',
    images: [
      {
        url: '/src/assets/images/trip_ouarzazate_kasbah_1797548137995.jpg',
        alt: "Kasbah d'Aït Benhaddou près de Ouarzazate",
        is_primary: true,
      },
      {
        url: '/src/assets/images/hero_merzouga_desert_1797548137098.jpg',
        alt: 'Dunes de Merzouga au coucher du soleil',
        is_primary: false,
      },
    ],
    departures: [{ label: 'Chaque jeudi', seats_info: 'Places disponibles', departure_date: null }],
    packages: [
      {
        name: 'Formule Circuit Complet (4j / 2n)',
        description: 'Transport grand confort, 1 nuit hôtel à Ouarzazate et 1 nuit bivouac à Merzouga.',
        price: 1400,
        old_price: 1600,
        included_services: 'Transport, 2 nuits en demi-pension, visites guidées.',
        conditions: 'Tarif valable en chambre double ou triple.',
        is_default: true,
      },
    ],
    days: [
      {
        day_number: 1,
        title: 'Aït Benhaddou & Ouarzazate',
        description: 'Visite de la kasbah emblématique et nuit à Ouarzazate.',
        activities: ['Kasbah Aït Benhaddou', 'Studios de cinéma (extérieur)'],
      },
      {
        day_number: 2,
        title: 'Gorges du Todgha & arrivée à Merzouga',
        description: 'Balade dans les gorges puis coucher de soleil dans les dunes.',
        activities: ['Gorges du Todgha', 'Bivouac Sahara'],
      },
    ],
    highlights: [
      'Kasbah d’Aït Benhaddou classée UNESCO',
      'Gorges spectaculaires du Todgha',
      'Nuit magique dans le désert',
    ],
    inclusions: [
      'Transport touristique climatisé',
      '2 nuits d’hébergement',
      'Petits déjeuners et dîners',
    ],
    exclusions: ["Déjeuners et billets d'entrée aux studios"],
  },
  {
    category_slug: 'weekend-escapades',
    title: 'Chefchaouen & Cascades d’Akchour – La Perle Bleue du Nord',
    slug: 'chefchaouen-cascades-akchour',
    short_description:
      'Flânez dans les ruelles bleues de Chefchaouen et profitez d’une randonnée rafraîchissante aux cascades d’Akchour.',
    full_description:
      'Une escapade colorée et photogénique au nord du Maroc alliant patrimoine rifain, artisanat local et nature préservée.',
    destination: 'Chefchaouen',
    region: 'Nord du Maroc',
    itinerary_steps: ['Chefchaouen', 'Akchour', 'Ras El Ma'],
    duration_label: '3 jours / 2 nuits',
    participants_range: '1 à 40 personnes',
    departure_cities: 'Casablanca · Rabat · Kénitra',
    promo_banner_text: '',
    base_price: 850,
    old_price: 980,
    offer_valid_until: '2027-06-30',
    status: 'published',
    is_featured: false,
    is_weekly: false,
    is_special_offer: false,
    is_popular: true,
    sort_order: 6,
    seo_title: 'Week-end Chefchaouen & Akchour — SMART ORGA',
    seo_description: 'Partez à Chefchaouen et aux cascades d’Akchour depuis Casablanca et Rabat.',
    cancellation_policy: 'Report sans frais jusqu’à 5 jours avant le départ.',
    images: [
      {
        url: '/src/assets/images/trip_chefchaouen_akchour_1797548138450.jpg',
        alt: 'Ruelles bleues de Chefchaouen',
        is_primary: true,
      },
    ],
    departures: [{ label: 'Chaque vendredi', seats_info: 'Départ garanti', departure_date: null }],
    packages: [
      {
        name: 'Formule Perle Bleue (3j / 2n)',
        description: 'Transport aller-retour, hôtel/riad à Chefchaouen et randonnée à Akchour.',
        price: 850,
        old_price: 980,
        included_services: 'Transport, 2 nuits avec petit-déjeuner, guide local.',
        conditions: 'Réservation confirmée par notre équipe.',
        is_default: true,
      },
    ],
    days: [
      {
        day_number: 1,
        title: 'Chefchaouen & place Uta el-Hammam',
        description: 'Installation et promenade dans les ruelles bleues au coucher du soleil.',
        activities: ['Médina bleue', 'Source Ras El Ma'],
      },
      {
        day_number: 2,
        title: 'Randonnée aux cascades d’Akchour',
        description: 'Découverte du Pont de Dieu et des bassins naturels turquoise.',
        activities: ['Randonnée guidée', 'Détente au bord de l’eau'],
      },
    ],
    highlights: [
      'Ruelles bleues iconiques de Chefchaouen',
      'Eaux cristallines des cascades d’Akchour',
      'Ambiance nordique chaleureuse',
    ],
    inclusions: ['Transport climatisé', '2 nuits avec petit-déjeuner', 'Guide local à Akchour'],
    exclusions: ['Déjeuners et dîners'],
  },
];

export const DEMO_TESTIMONIALS = [
  {
    author_name: 'Halima G.',
    author_city: 'El Jadida',
    trip_title: "Chefchaouen & Cascades d'Akchour",
    rating: 5,
    comment:
      "Une organisation remarquable du début à la fin ! L'ambiance dans le groupe était formidable et nos accompagnateurs ont été aux petits soins à chaque étape.",
    published_date: '22 oct. 2026',
    is_verified: true,
    is_published: true,
    sort_order: 1,
  },
  {
    author_name: 'Youssef B.',
    author_city: 'Casablanca',
    trip_title: 'Voyage de rêve à Merzouga',
    rating: 5,
    comment:
      "Le coucher de soleil sur les dunes de l'Erg Chebbi et la soirée autour du feu au bivouac resteront gravés dans ma mémoire. Tout était conforme au programme.",
    published_date: '14 nov. 2026',
    is_verified: true,
    is_published: true,
    sort_order: 2,
  },
  {
    author_name: 'Salma K.',
    author_city: 'Rabat',
    trip_title: 'Excursion Magique : Marrakech & Imlil',
    rating: 5,
    comment:
      "J'ai voyagé seule et je me suis sentie intégrée dès la première heure. Transport très confortable et super rapport qualité-prix.",
    published_date: '03 déc. 2026',
    is_verified: true,
    is_published: true,
    sort_order: 3,
  },
  {
    author_name: 'Karim M.',
    author_city: 'Tanger',
    trip_title: 'Dakhla & La Dune Blanche',
    rating: 5,
    comment:
      "Une équipe professionnelle et réactive sur WhatsApp. La lagune de Dakhla et l'excursion en 4x4 étaient tout simplement magiques.",
    published_date: '10 déc. 2026',
    is_verified: true,
    is_published: true,
    sort_order: 4,
  },
];

export const DEMO_TEAM = [
  {
    name: 'Équipe Direction SMART ORGA',
    role: 'Fondateur & Organisateur',
    bio: "Passionné par le voyage et la découverte, le fondateur coordonne l'ensemble des circuits et veille à chaque détail pour garantir des séjours mémorables.",
    photo_url: '',
    instagram_url: '',
    sort_order: 1,
    is_active: true,
  },
  {
    name: 'Responsable Expérience Voyageurs',
    role: 'Co-fondatrice & Expérience Voyageurs',
    bio: 'Dévouée au bien-être de chaque participant avant et pendant le séjour, elle sélectionne avec soin nos hébergements partenaires et étapes gourmandes.',
    photo_url: '',
    instagram_url: '',
    sort_order: 2,
    is_active: true,
  },
  {
    name: 'Pôle Création & Photographie',
    role: 'Graphiste & Photographe',
    bio: "En charge de l'identité visuelle et de la capture des plus beaux instants de nos aventures en groupe.",
    photo_url: '',
    instagram_url: '',
    sort_order: 3,
    is_active: true,
  },
  {
    name: 'Pôle Animation & Accompagnement',
    role: 'Accompagnateur & Guide de Groupe',
    bio: 'Dynamique et attentif, notre pôle animation veille à instaurer une ambiance chaleureuse et fédératrice tout au long du voyage.',
    photo_url: '',
    instagram_url: '',
    sort_order: 4,
    is_active: true,
  },
];

export const DEMO_FAQS = [
  {
    question: 'Comment réserver un séjour avec SMART ORGA ?',
    answer:
      'Pour réserver, consultez nos voyages et leurs programmes détaillés sur notre site. Une fois votre séjour et votre formule choisis, remplissez le formulaire de demande de réservation sur la page du séjour ou contactez-nous directement via WhatsApp. Notre équipe vous recontactera rapidement pour finaliser votre inscription.',
    sort_order: 1,
    is_published: true,
  },
  {
    question: 'Quelles sont les villes de départ disponibles ?',
    answer:
      'Nos départs organisés couvrent principalement Casablanca, Rabat et les axes mentionnés sur chaque fiche voyage. Pour les groupes privés, nous organisons des départs depuis la ville de votre choix.',
    sort_order: 2,
    is_published: true,
  },
  {
    question: 'Puis-je voyager seul(e) avec SMART ORGA ?',
    answer:
      'Oui, tout à fait ! De nombreux voyageurs rejoignent nos départs en solo. Nos accompagnateurs favorisent une ambiance conviviale et bienveillante dès le départ.',
    sort_order: 3,
    is_published: true,
  },
  {
    question: 'Une demande de réservation en ligne confirme-t-elle immédiatement ma place ?',
    answer:
      'La demande en ligne est une pré-réservation gratuite sans paiement immédiat. Un conseiller SMART ORGA vérifie la disponibilité de la date et de la formule puis valide définitivement votre place avec vous.',
    sort_order: 4,
    is_published: true,
  },
  {
    question: "Organisez-vous des voyages privés ou d'entreprise (Team Building) ?",
    answer:
      'Oui, nous concevons des séjours 100 % sur-mesure pour les entreprises, comités d’entreprise, groupes d’amis et familles. Utilisez la page « Voyage Privé » pour nous transmettre votre besoin.',
    sort_order: 5,
    is_published: true,
  },
];

export const DEMO_INSTAGRAM_POSTS = [
  {
    image_url: '/src/assets/images/hero_merzouga_desert_1797548137098.jpg',
    caption: 'Coucher de soleil à Merzouga',
    post_url: '',
    sort_order: 1,
    is_published: true,
  },
  {
    image_url: '/src/assets/images/trip_chefchaouen_akchour_1797548138450.jpg',
    caption: 'Les ruelles bleues de Chefchaouen',
    post_url: '',
    sort_order: 2,
    is_published: true,
  },
  {
    image_url: '/src/assets/images/trip_ouzoud_waterfalls_1797548138560.jpg',
    caption: "Fraîcheur aux cascades d'Ouzoud",
    post_url: '',
    sort_order: 3,
    is_published: true,
  },
  {
    image_url: '/src/assets/images/trip_atlas_imlil_1797548140060.jpg',
    caption: "Randonnée dans la vallée d'Imlil",
    post_url: '',
    sort_order: 4,
    is_published: true,
  },
  {
    image_url: '/src/assets/images/trip_dakhla_lagoon_1797548137934.jpg',
    caption: 'Lagune turquoise de Dakhla',
    post_url: '',
    sort_order: 5,
    is_published: true,
  },
  {
    image_url: '/src/assets/images/trip_ouarzazate_kasbah_1797548137995.jpg',
    caption: "Kasbah d'Aït Benhaddou au soleil couchant",
    post_url: '',
    sort_order: 6,
    is_published: true,
  },
];
