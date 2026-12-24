import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { isReadOnlyPreview } from '../lib/supabaseClient';
import type { BootstrapData } from '../types/travel';
import {
  OFFICIAL_BOOKING_WHATSAPP,
  OFFICIAL_EMAIL,
  OFFICIAL_PRIMARY_WHATSAPP,
} from '../../shared/defaults';
import { buildTelUrl, buildWhatsAppUrl } from '../utils/format';

interface AboutPageProps {
  bootstrap: BootstrapData;
  onNavigate: (path: string) => void;
}

export function AboutPage({ bootstrap, onNavigate }: AboutPageProps) {
  const { siteSettings, homepageSettings, team } = bootstrap;
  return (
    <main className="bg-white py-12 sm:py-16">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 space-y-14">
        <div className="max-w-3xl space-y-4">
          <p className="text-xs font-bold tracking-wider uppercase text-[#2C6289]">
            À propos de {siteSettings.agency_name}
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900">
            {homepageSettings.why_title}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {siteSettings.footer_description}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {homepageSettings.pillars.map((pillar, idx) => (
            <div key={idx} className="p-6 rounded-2xl border border-slate-200 bg-slate-50/40 space-y-2">
              <h2 className="font-display font-bold text-base text-slate-900">{pillar.title}</h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{pillar.description}</p>
            </div>
          ))}
        </div>

        {team.length > 0 && (
          <section className="space-y-6">
            <h2 className="font-display font-extrabold text-2xl text-slate-900">
              {homepageSettings.team_title}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {team.map((m) => (
                <div key={m.id} className="p-5 rounded-2xl border border-slate-200 bg-white flex items-start gap-4">
                  {m.photo_url ? (
                    <SafeImage
                      src={m.photo_url}
                      alt={m.name}
                      className="w-14 h-14 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-[#2C6289] text-white font-display font-bold flex items-center justify-center shrink-0">
                      {m.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="space-y-1">
                    <h3 className="font-display font-bold text-base text-slate-900">{m.name}</h3>
                    <p className="text-xs font-semibold text-[#2C6289]">{m.role}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{m.bio}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="p-7 rounded-2xl bg-[#F4F7FA] border border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900">
              Prêt(e) à partir avec {siteSettings.agency_name} ?
            </h2>
            <p className="text-sm text-slate-600">
              Consultez nos prochains départs ou demandez un séjour privatisé.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/sejours')}
            className="px-5 py-3 rounded-xl bg-[#2C6289] text-white text-sm font-semibold whitespace-nowrap"
          >
            Découvrir nos séjours
          </button>
        </div>
      </div>
    </main>
  );
}

interface ContactPageProps {
  bootstrap: BootstrapData;
}

export function ContactPage({ bootstrap }: ContactPageProps) {
  const { siteSettings } = bootstrap;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');

  const primaryNumber = siteSettings.whatsapp || OFFICIAL_PRIMARY_WHATSAPP;
  const bookingNumber = siteSettings.phone || OFFICIAL_BOOKING_WHATSAPP;
  const officialEmail = siteSettings.email || OFFICIAL_EMAIL;

  const primaryTelUrl = buildTelUrl(primaryNumber);
  const bookingTelUrl = buildTelUrl(bookingNumber);
  const bookingWhatsappUrl = buildWhatsAppUrl(
    bookingNumber,
    `Bonjour ${siteSettings.agency_name}, je souhaite réserver ou obtenir des informations sur vos séjours.`
  );
  const whatsappUrl = buildWhatsAppUrl(
    primaryNumber,
    `Bonjour ${siteSettings.agency_name}, je souhaite vous contacter.`
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    if (isReadOnlyPreview) {
      setErr(
        "Mode aperçu en lecture seule : l'envoi de messages est désactivé afin de ne pas modifier les données de production."
      );
      return;
    }
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'devis_prive',
          custom_destination: 'Contact général',
          budget_label: 'Demande de contact',
          participants_count: 1,
          customer_name: name,
          customer_phone: phone,
          customer_email: email,
          customer_notes: message,
        }),
      });
      const data = await res.json();
      if (!res.ok) setErr(data.error || 'Erreur lors de l\'envoi.');
      else setSent(true);
    } catch {
      setErr('Impossible de joindre le serveur.');
    }
  };

  return (
    <main className="bg-slate-50/50 py-12 sm:py-16">
      <div className="max-w-[1080px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-5">
          <p className="text-xs font-bold tracking-wider uppercase text-[#2C6289]">
            Contact & Assistance
          </p>
          <h1 className="font-display font-extrabold text-3xl text-slate-900">
            Contactez {siteSettings.agency_name}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Notre équipe vous accompagne pour toute question sur un séjour, un départ ou un devis
            de groupe.
          </p>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-4 text-sm">
            {primaryNumber && (
              <div className="flex items-start gap-3">
                <MessageCircle className="w-5 h-5 text-[#109E61] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">WhatsApp &amp; Téléphone (principal)</p>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    {primaryTelUrl ? (
                      <a
                        href={primaryTelUrl}
                        dir="ltr"
                        className="font-semibold text-slate-900 hover:text-[#2C6289] transition-colors tabular-nums"
                      >
                        {primaryNumber}
                      </a>
                    ) : (
                      <span dir="ltr" className="font-semibold text-slate-900 tabular-nums">
                        {primaryNumber}
                      </span>
                    )}
                    {whatsappUrl && (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[#109E61] hover:underline"
                      >
                        WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
            {bookingNumber && bookingNumber !== primaryNumber && (
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-[#2C6289] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Téléphone &amp; WhatsApp (réservations)</p>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    {bookingTelUrl ? (
                      <a
                        href={bookingTelUrl}
                        dir="ltr"
                        className="font-semibold text-slate-900 hover:text-[#2C6289] transition-colors tabular-nums"
                      >
                        {bookingNumber}
                      </a>
                    ) : (
                      <span dir="ltr" className="font-semibold text-slate-900 tabular-nums">
                        {bookingNumber}
                      </span>
                    )}
                    {bookingWhatsappUrl && (
                      <a
                        href={bookingWhatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[#109E61] hover:underline"
                      >
                        WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
            {officialEmail && (
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">E-mail</p>
                  <a
                    href={`mailto:${officialEmail}`}
                    className="font-semibold text-slate-900 hover:text-[#2C6289] transition-colors break-all"
                  >
                    {officialEmail}
                  </a>
                </div>
              </div>
            )}
            {siteSettings.address && (
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Adresse</p>
                  <p className="font-semibold text-slate-900">{siteSettings.address}</p>
                </div>
              </div>
            )}

            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-[#109E61] hover:bg-[#0D8A54] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Écrire sur WhatsApp</span>
              </a>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          {sent ? (
            <div className="text-center py-8 space-y-3">
              <CheckCircle2 className="w-10 h-10 text-[#109E61] mx-auto" />
              <h2 className="font-display font-bold text-lg text-slate-900">Message envoyé</h2>
              <p className="text-sm text-slate-600">
                Merci ! Votre message a bien été enregistré par notre équipe.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display font-bold text-lg text-slate-900">
                Envoyer un message
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nom complet *"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Téléphone *"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Adresse e-mail (facultatif)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Votre question ou demande *"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              {err && <p className="text-xs text-red-600">{err}</p>}
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-sm font-semibold"
              >
                Envoyer le message
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}

export function LegalPage({
  title,
  content,
}: {
  title: string;
  content: string;
}) {
  return (
    <main className="bg-white py-12 sm:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
        <h1 className="font-display font-extrabold text-3xl text-slate-900">{title}</h1>
        <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/40 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
          {content}
        </div>
      </div>
    </main>
  );
}
