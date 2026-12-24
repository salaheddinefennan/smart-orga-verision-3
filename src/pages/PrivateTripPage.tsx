import { useState, type FormEvent } from 'react';
import { CheckCircle2, Compass, MessageCircle, Sparkles, Users } from 'lucide-react';
import { isReadOnlyPreview } from '../lib/supabaseClient';
import type { SiteSettings } from '../types/travel';
import { OFFICIAL_BOOKING_WHATSAPP } from '../../shared/defaults';
import { buildWhatsAppUrl } from '../utils/format';

interface PrivateTripPageProps {
  siteSettings: SiteSettings;
}

export function PrivateTripPage({ siteSettings }: PrivateTripPageProps) {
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
        setErrorMsg(data.error || 'Erreur lors de l\'envoi de votre demande.');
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
    <main className="bg-slate-50/50 py-12 sm:py-16">
      <div className="max-w-[1040px] mx-auto px-4 sm:px-6 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-bold tracking-wider uppercase text-slate-700">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Voyage Privatisé ou d&apos;Entreprise</span>
          </span>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900">
            Créez votre itinéraire 100 % sur-mesure
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            Idéal pour les groupes d&apos;amis, familles, anniversaires, comités d&apos;entreprise et
            team-buildings. Dates, hébergements et activités entièrement personnalisés.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: Compass,
              title: 'Itinéraire libre',
              desc: 'Désert, Atlas, côtes atlantiques ou cités impériales selon votre rythme.',
            },
            {
              icon: Users,
              title: 'Groupes & Entreprises',
              desc: 'De 4 à 100+ participants avec transport privatisé et logistique dédiée.',
            },
            {
              icon: MessageCircle,
              title: 'Conseiller dédié',
              desc: 'Un interlocuteur unique élabore votre proposition tarifaire sous 24h.',
            },
          ].map((b) => (
            <div key={b.title} className="p-5 rounded-2xl bg-white border border-slate-200/80 space-y-2">
              <b.icon className="w-5 h-5 text-[#2C6289]" />
              <h2 className="font-display font-bold text-sm text-slate-900">{b.title}</h2>
              <p className="text-xs text-slate-500 leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-8">
          {successMsg ? (
            <div className="text-center py-8 space-y-4 max-w-md mx-auto">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#109E61] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="font-display font-bold text-xl text-slate-900">
                Demande de devis enregistrée
              </h2>
              <p className="text-sm text-slate-600">{successMsg}</p>
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#109E61] text-white text-sm font-semibold"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Discuter du projet sur WhatsApp</span>
                </a>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nom / Entreprise *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nom et prénom ou société"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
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
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    E-mail (facultatif)
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="vous@exemple.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Destination souhaitée *
                  </label>
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Ex. Merzouga, Dakhla, Atlas..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nombre estimé de participants
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={participants}
                    onChange={(e) => setParticipants(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Période ou dates souhaitées
                  </label>
                  <input
                    type="text"
                    value={departureLabel}
                    onChange={(e) => setDepartureLabel(e.target.value)}
                    placeholder="Ex. Week-end du 14 mars, 3 jours"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Niveau de prestations
                  </label>
                  <select
                    value={budgetLabel}
                    onChange={(e) => setBudgetLabel(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white"
                  >
                    <option value="Essentiel / Économique">Essentiel / Économique</option>
                    <option value="Confort / Standard">Confort / Standard</option>
                    <option value="Premium / Luxe">Premium / Luxe</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Détails de votre projet
                </label>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ville de départ, activités souhaitées, contraintes particulières..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              {errorMsg && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 px-6 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {submitting ? 'Envoi en cours...' : 'Demander mon devis sur-mesure'}
                </button>
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-3 px-5 rounded-xl bg-[#109E61] hover:bg-[#0D8A54] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp direct</span>
                  </a>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
