import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, MessageCircle, Users, X } from 'lucide-react';
import { FR_LOCALE } from '../i18n/fr';
import { isReadOnlyPreview } from '../lib/supabaseClient';
import type { SiteSettings, TripDeparture, TripPackage } from '../types/travel';
import { OFFICIAL_BOOKING_WHATSAPP } from '../../shared/defaults';
import {
  filterUpcomingDepartures,
  formatDepartureDisplayLabel,
  formatDepartureOptionLabel,
  pickPrimaryDepartureLabel,
} from '../../shared/tripSchedule';
import { buildWhatsAppUrl, formatMad } from '../utils/format';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings: SiteSettings;
  trip: {
    id: number;
    title: string;
    base_price: number;
    duration_label: string;
    primary_departure_label?: string;
    packages?: TripPackage[];
    departures?: TripDeparture[];
  } | null;
  initialPackageId?: number | null;
}

export function BookingModal({
  isOpen,
  onClose,
  siteSettings,
  trip,
  initialPackageId,
}: BookingModalProps) {
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [departureLabel, setDepartureLabel] = useState('');
  const [participants, setParticipants] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !trip) return;
    const pkgs = trip.packages ?? [];
    const defaultPkg =
      pkgs.find((p) => p.id === initialPackageId) ??
      pkgs.find((p) => p.is_default) ??
      pkgs[0] ??
      null;
    setSelectedPackageId(defaultPkg?.id ?? null);

    const activeDeps = filterUpcomingDepartures(trip.departures ?? []);
    const defaultDepLabel = activeDeps[0]
      ? formatDepartureOptionLabel(activeDeps[0])
      : pickPrimaryDepartureLabel(trip.departures ?? [], undefined) !== 'Départs programmés'
        ? pickPrimaryDepartureLabel(trip.departures ?? [], undefined)
        : trip.primary_departure_label || 'Prochain départ disponible';
    setDepartureLabel(defaultDepLabel);
    setParticipants(1);
    setErrorMsg('');
    setSuccessMsg('');
  }, [isOpen, trip, initialPackageId]);

  if (!isOpen || !trip) return null;

  const packages = trip.packages ?? [];
  const departures = filterUpcomingDepartures(trip.departures ?? []);
  const selectedPackage = packages.find((p) => p.id === selectedPackageId) ?? null;
  const unitPrice = selectedPackage ? selectedPackage.price : trip.base_price;

  const waMessage = [
    `Bonjour ${siteSettings.agency_name}, je souhaite effectuer une demande de réservation :`,
    `- Séjour : ${trip.title}`,
    selectedPackage ? `- Formule : ${selectedPackage.name} (${formatMad(unitPrice)} MAD)` : `- Tarif de référence : ${formatMad(unitPrice)} MAD`,
    `- Départ souhaité : ${departureLabel}`,
    `- Nombre de participants : ${participants}`,
    customerName ? `- Nom : ${customerName}` : '',
    customerPhone ? `- Téléphone : ${customerPhone}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappUrl = buildWhatsAppUrl(
    siteSettings.phone || OFFICIAL_BOOKING_WHATSAPP,
    waMessage
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (isReadOnlyPreview) {
      setErrorMsg(
        "Mode aperçu en lecture seule : l'envoi de réservations est désactivé afin de ne pas modifier les données de production."
      );
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'web',
          trip_id: trip.id,
          package_id: selectedPackage?.id ?? null,
          departure_label: departureLabel,
          participants_count: participants,
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: customerEmail,
          customer_notes: customerNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Une erreur est survenue lors de l\'envoi.');
      } else {
        setSuccessMsg(
          data.message ||
            'Votre demande de réservation a bien été enregistrée. Elle ne constitue pas un paiement ni une confirmation automatique : un conseiller SMART ORGA vous contactera rapidement.'
        );
      }
    } catch {
      setErrorMsg('Impossible de contacter le serveur. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/70">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#EDF3F7] text-[#2C6289] text-[11px] font-semibold mb-1">
              {FR_LOCALE.labels.bookingRequest}
            </span>
            <h2
              id="booking-modal-title"
              className="font-display font-bold text-base text-slate-900 line-clamp-1"
            >
              {trip.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[82vh] overflow-y-auto">
          {successMsg ? (
            <div className="space-y-5 text-center py-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#109E61] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h3 className="font-display font-bold text-lg text-slate-900">
                  Demande transmise avec succès
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{successMsg}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600 text-left space-y-1">
                <p>
                  <span className="font-semibold text-slate-800">Séjour :</span> {trip.title}
                </p>
                {selectedPackage && (
                  <p>
                    <span className="font-semibold text-slate-800">Formule :</span>{' '}
                    {selectedPackage.name}
                  </p>
                )}
                <p>
                  <span className="font-semibold text-slate-800">Tarif de référence :</span>{' '}
                  {formatMad(unitPrice)} MAD / personne ({participants} participant
                  {participants > 1 ? 's' : ''})
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#109E61] hover:bg-[#0D8A54] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Continuer sur WhatsApp</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold"
                >
                  Fermer
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Résumé prix */}
              <div className="p-3.5 rounded-xl bg-[#F4F7FA] border border-sky-100 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Tarif indicatif par personne</p>
                  <p className="font-display font-extrabold text-xl text-slate-900 tabular-nums">
                    {formatMad(unitPrice)} MAD
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">
                    Estimation ({participants} pers.)
                  </p>
                  <p className="font-display font-bold text-base text-[#2C6289] tabular-nums">
                    {formatMad(unitPrice * participants)} MAD
                  </p>
                </div>
              </div>

              {packages.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Formule souhaitée
                  </label>
                  <select
                    value={selectedPackageId ?? ''}
                    onChange={(e) => setSelectedPackageId(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                  >
                    {packages.map((pkg) => (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.name} — {formatMad(pkg.price)} MAD
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Date de départ souhaitée
                    </span>
                  </label>
                  {departures.length > 0 ? (
                    <select
                      value={departureLabel}
                      onChange={(e) => setDepartureLabel(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                    >
                      {departures.map((d, i) => {
                        const optLabel = formatDepartureOptionLabel(d) || formatDepartureDisplayLabel(d);
                        return (
                          <option key={d.id ?? i} value={optLabel}>
                            {optLabel}
                          </option>
                        );
                      })}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={departureLabel}
                      onChange={(e) => setDepartureLabel(e.target.value)}
                      placeholder="Ex. Prochain vendredi"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      Nombre de participants
                    </span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={participants}
                    onChange={(e) => setParticipants(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nom complet *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Votre nom et prénom"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Téléphone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+212 ..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Adresse e-mail (facultatif)
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Précisions ou ville de départ (facultatif)
                </label>
                <textarea
                  rows={2}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Ville de départ souhaitée, chambre double/individuelle, questions..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2C6289]"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <p className="text-[11.5px] text-slate-500 leading-relaxed">
                {FR_LOCALE.labels.noOnlinePaymentNote}
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 px-4 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                >
                  {submitting ? 'Envoi en cours...' : 'Envoyer ma demande'}
                </button>
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-3 px-4 rounded-xl bg-[#109E61] hover:bg-[#0D8A54] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
