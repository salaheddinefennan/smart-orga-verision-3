import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, MessageCircle, Sparkles, X } from 'lucide-react';
import { isReadOnlyPreview } from '../lib/supabaseClient';
import type { SiteSettings } from '../types/travel';
import { OFFICIAL_BOOKING_WHATSAPP } from '../../shared/defaults';
import { buildWhatsAppUrl } from '../utils/format';

interface PrivateTripModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings: SiteSettings;
}

export function PrivateTripModal({ isOpen, onClose, siteSettings }: PrivateTripModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [destination, setDestination] = useState('');
  const [departureLabel, setDepartureLabel] = useState('');
  const [participants, setParticipants] = useState(10);
  const [budgetLabel, setBudgetLabel] = useState('Confort / Standard');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSuccessMsg('');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const whatsappUrl = buildWhatsAppUrl(
    siteSettings.phone || OFFICIAL_BOOKING_WHATSAPP,
    `Bonjour ${siteSettings.agency_name}, je souhaite un devis sur-mesure pour un voyage privé (${destination || 'à définir'}, ${participants} personnes).`
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (isReadOnlyPreview) {
      setErrorMsg(
        "Mode aperçu en lecture seule : l'envoi de demandes de devis est désactivé afin de ne pas modifier les données de production."
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'devis_prive',
          custom_destination: destination,
          budget_label: budgetLabel,
          departure_label: departureLabel,
          participants_count: participants,
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: customerEmail,
          customer_notes: notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de l'envoi de votre demande.");
      } else {
        setSuccessMsg(data.message);
      }
    } catch {
      setErrorMsg('Impossible de joindre le serveur.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="private-trip-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-[min(calc(100vw-24px),36rem)] max-h-[88dvh] flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.04em] uppercase text-[#2C6289]">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="truncate">Voyage privatisé ou d&apos;entreprise</span>
            </span>
            <h2
              id="private-trip-modal-title"
              className="font-display font-bold text-base sm:text-lg text-slate-900 leading-tight"
            >
              Demander un devis sur-mesure
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {successMsg ? (
            <div className="text-center py-6 space-y-4 max-w-sm mx-auto">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#109E61] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-lg text-slate-900">
                Demande de devis enregistrée
              </h3>
              <p className="text-sm text-slate-600">{successMsg}</p>
              <div className="flex flex-col gap-2.5 pt-1">
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0E955E] hover:bg-[#0B8050] text-white text-sm font-semibold transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 fill-white text-white" />
                    <span>Discuter du projet sur WhatsApp</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
                >
                  Fermer
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nom / Entreprise *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nom et prénom ou société"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 sm:px-3.5 sm:py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Téléphone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+212 ..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 sm:px-3.5 sm:py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    E-mail (facultatif)
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="vous@exemple.com"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 sm:px-3.5 sm:py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Destination souhaitée *
                  </label>
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Ex. Merzouga, Dakhla, Atlas..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 sm:px-3.5 sm:py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-3 sm:gap-3.5">
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Participants
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={participants}
                    onChange={(e) => setParticipants(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 sm:px-3.5 sm:py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
                  />
                </div>
                <div className="min-[360px]:col-span-2 min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Niveau de prestations
                  </label>
                  <select
                    value={budgetLabel}
                    onChange={(e) => setBudgetLabel(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 sm:px-3.5 sm:py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
                  >
                    <option value="Essentiel / Économique">Essentiel / Économique</option>
                    <option value="Confort / Standard">Confort / Standard</option>
                    <option value="Premium / Luxe">Premium / Luxe</option>
                  </select>
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Période ou dates souhaitées
                </label>
                <input
                  type="text"
                  value={departureLabel}
                  onChange={(e) => setDepartureLabel(e.target.value)}
                  placeholder="Ex. Week-end du 14 mars, 3 jours"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 sm:px-3.5 sm:py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Détails de votre projet
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ville de départ, activités souhaitées, contraintes particulières..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 sm:px-3.5 sm:py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
                />
              </div>

              {errorMsg && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-3">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 px-5 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-sm font-semibold disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Envoi en cours...' : 'Envoyer ma demande'}
                </button>
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-3 px-5 rounded-xl bg-[#0E955E] hover:bg-[#0B8050] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 fill-white text-white" />
                    <span>WhatsApp direct</span>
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
