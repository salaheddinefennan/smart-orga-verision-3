export const FR_LOCALE = {
  brandFallback: 'SMART ORGA',
  nav: {
    home: 'Accueil',
    allTrips: 'Tous les séjours',
    privateTrip: 'Voyage Privé',
    about: 'À propos',
    contact: 'Contact',
    admin: 'Espace Admin',
  },
  labels: {
    featured: 'À LA UNE',
    popular: 'Populaire',
    perPersonAllInclusive: 'Par personne · Tout compris',
    seeProgram: 'Voir le programme',
    seeAllTrips: 'Voir tous les voyages',
    exploreAllTrips: 'Explorer tous les séjours',
    seeAllOffers: 'Voir toutes les offres',
    recentlyViewed: 'Consultés récemment',
    recentlyViewedSub: 'Retrouvez rapidement les séjours que vous venez de découvrir.',
    clear: 'Effacer',
    leaveReview: 'Laisser un avis',
    bookingRequest: 'Demande de réservation',
    requestBookingCta: 'Demander une réservation',
    reserveWhatsapp: 'Réserver sur WhatsApp',
    noOnlinePaymentNote: 'Demande gratuite sans paiement en ligne. Confirmation directe avec un conseiller.',
    freePreBooking: 'Pré-réservation gratuite sans paiement en ligne',
    configureInAdmin: 'À configurer dans l\'administration',
  },
  bookingStatuses: {
    nouvelle: 'Nouvelle',
    en_cours: 'En cours de traitement',
    confirmee: 'Confirmée',
    refusee: 'Refusée',
    annulee: 'Annulée',
  },
} as const;

export type LocaleCode = 'fr';

export function getLocale(): LocaleCode {
  return 'fr';
}
