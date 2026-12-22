import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { SafeImage } from '../SafeImage';
import type {
  TripBlockType,
  TripCategory,
  TripDeparture,
  TripDetail,
  TripImage,
  TripItineraryDay,
  TripPackage,
  TripSectionBlock,
} from '../../types/travel';

interface TripEditorModalProps {
  isOpen: boolean;
  tripId: number | null;
  categories: TripCategory[];
  adminToken: string;
  onClose: () => void;
  onSaved: () => void;
}

type EditorTab = 'general' | 'packages' | 'gallery' | 'program' | 'blocks';

const EMPTY_FORM = {
  category_id: '' as string | number,
  title: '',
  slug: '',
  short_description: '',
  full_description: '',
  destination: '',
  region: '',
  itinerary_steps_text: '',
  duration_label: '3 jours / 2 nuits',
  participants_range: '1 à 40 personnes',
  departure_cities: 'Casablanca · Rabat',
  promo_banner_text: '',
  base_price: 990,
  old_price: '' as string | number,
  offer_valid_until: '',
  status: 'draft' as 'draft' | 'published',
  is_featured: false,
  is_weekly: false,
  is_special_offer: false,
  is_popular: false,
  sort_order: 10,
  seo_title: '',
  seo_description: '',
  cancellation_policy: '',
};

export function TripEditorModal({
  isOpen,
  tripId,
  categories,
  adminToken,
  onClose,
  onSaved,
}: TripEditorModalProps) {
  const [tab, setTab] = useState<EditorTab>('general');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [images, setImages] = useState<TripImage[]>([]);
  const [departures, setDepartures] = useState<TripDeparture[]>([]);
  const [packages, setPackages] = useState<TripPackage[]>([]);
  const [days, setDays] = useState<TripItineraryDay[]>([]);
  const [highlights, setHighlights] = useState<string[]>([]);
  const [inclusions, setInclusions] = useState<string[]>([]);
  const [exclusions, setExclusions] = useState<string[]>([]);
  const [sections, setSections] = useState<TripSectionBlock[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setTab('general');
    setErrorMsg('');

    if (!tripId) {
      setForm({
        ...EMPTY_FORM,
        category_id: categories[0]?.id ?? '',
      });
      setImages([]);
      setDepartures([{ departure_date: '', label: 'Chaque vendredi', seats_info: '', is_active: true, sort_order: 0 }]);
      setPackages([
        {
          name: 'Formule Standard Tout Compris',
          description: 'Transport touristique, hébergement et accompagnement.',
          price: 990,
          old_price: null,
          included_services: '',
          conditions: '',
          is_default: true,
          sort_order: 0,
        },
      ]);
      setDays([]);
      setHighlights([]);
      setInclusions([]);
      setExclusions([]);
      setSections([]);
      return;
    }

    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/trips/${tripId}`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        let data: { error?: string; trip?: TripDetail } = {};
        try {
          data = await res.json();
        } catch {
          // Ignore parse error
        }
        if (!active) return;
        if (!res.ok || !data.trip) {
          setErrorMsg(data.error || 'Impossible de charger les données de ce voyage.');
          return;
        }
        const t = data.trip;
        setForm({
          category_id: t.category_id ?? '',
          title: t.title,
          slug: t.slug,
          short_description: t.short_description,
          full_description: t.full_description,
          destination: t.destination,
          region: t.region,
          itinerary_steps_text: t.itinerary_steps.join(', '),
          duration_label: t.duration_label,
          participants_range: t.participants_range,
          departure_cities: t.departure_cities,
          promo_banner_text: t.promo_banner_text,
          base_price: t.base_price,
          old_price: t.old_price ?? '',
          offer_valid_until: t.offer_valid_until,
          status: t.status,
          is_featured: t.is_featured,
          is_weekly: t.is_weekly,
          is_special_offer: t.is_special_offer,
          is_popular: t.is_popular,
          sort_order: t.sort_order,
          seo_title: t.seo_title,
          seo_description: t.seo_description,
          cancellation_policy: t.cancellation_policy,
        });
        setImages(t.images);
        setDepartures(t.departures);
        setPackages(t.packages);
        setDays(t.itinerary_days);
        setHighlights(t.highlights.map((x) => x.label));
        setInclusions(t.inclusions.map((x) => x.label));
        setExclusions(t.exclusions.map((x) => x.label));
        setSections(t.sections);
      } catch {
        if (active) setErrorMsg('Erreur réseau lors du chargement du voyage.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [isOpen, tripId, adminToken, categories]);

  if (!isOpen) return null;

  const handleUploadImages = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const CHUNK_SIZE = 10;
      const collected: TripImage[] = [];
      for (let i = 0; i < files.length; i += CHUNK_SIZE) {
        const chunk = files.slice(i, i + CHUNK_SIZE);
        const fd = new FormData();
        for (const file of chunk) {
          fd.append('files', file);
        }
        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
          body: fd,
        });
        let data: { error?: string; images?: TripImage[] } = {};
        try {
          data = await res.json();
        } catch {
          // Ignore parse error
        }
        if (!res.ok) {
          setErrorMsg(
            data.error ||
              `Échec du téléversement du lot (${chunk.map((f) => f.name).join(', ')}).`
          );
          break;
        }
        if (Array.isArray(data.images)) {
          collected.push(...data.images);
        }
      }
      if (collected.length > 0) {
        setImages((prev) => {
          const hasPrimary = prev.some((im) => im.is_primary);
          const added = collected.map((img, idx) => ({
            ...img,
            is_primary: !hasPrimary && idx === 0,
            sort_order: prev.length + idx,
          }));
          return [...prev, ...added];
        });
      }
    } catch {
      setErrorMsg('Erreur réseau lors du téléversement.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const moveItem = <T,>(list: T[], index: number, dir: -1 | 1): T[] => {
    const next = [...list];
    const target = index + dir;
    if (target < 0 || target >= next.length) return list;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const titleTrimmed = form.title.trim();
    const destinationTrimmed = form.destination.trim();
    if (!titleTrimmed || !destinationTrimmed) {
      setTab('general');
      setErrorMsg('Le nom du voyage et la destination sont obligatoires.');
      return;
    }

    const basePriceNum = Number(form.base_price);
    if (!Number.isFinite(basePriceNum) || basePriceNum < 0) {
      setTab('general');
      setErrorMsg('Le prix de base doit être un nombre positif ou nul.');
      return;
    }

    let oldPriceNum: number | null = null;
    if (form.old_price !== '') {
      oldPriceNum = Number(form.old_price);
      if (!Number.isFinite(oldPriceNum) || oldPriceNum < 0) {
        setTab('general');
        setErrorMsg("L'ancien prix barré doit être un nombre positif ou nul.");
        return;
      }
    }

    const invalidPackage = packages.find((p) => !p.name.trim() || !Number.isFinite(Number(p.price)) || Number(p.price) < 0);
    if (invalidPackage) {
      setTab('packages');
      setErrorMsg('Chaque formule doit avoir un nom et un prix positif ou nul.');
      return;
    }

    setSaving(true);

    const payload = {
      category_id: form.category_id ? Number(form.category_id) : null,
      title: titleTrimmed,
      slug: form.slug.trim(),
      short_description: form.short_description,
      full_description: form.full_description,
      destination: destinationTrimmed,
      region: form.region,
      itinerary_steps: form.itinerary_steps_text
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      duration_label: form.duration_label,
      participants_range: form.participants_range,
      departure_cities: form.departure_cities,
      promo_banner_text: form.promo_banner_text,
      base_price: basePriceNum,
      old_price: oldPriceNum,
      offer_valid_until: form.offer_valid_until,
      status: form.status,
      is_featured: form.is_featured,
      is_weekly: form.is_weekly,
      is_special_offer: form.is_special_offer,
      is_popular: form.is_popular,
      sort_order: Number(form.sort_order) || 0,
      seo_title: form.seo_title,
      seo_description: form.seo_description,
      cancellation_policy: form.cancellation_policy,
      images: images.map((img, i) => ({ ...img, sort_order: i })),
      departures: departures.map((d, i) => ({ ...d, sort_order: i })),
      packages: packages.map((p, i) => ({ ...p, sort_order: i })),
      itinerary_days: days.map((d, i) => ({ ...d, day_number: i + 1 })),
      highlights: highlights.filter((s) => s.trim()).map((label, i) => ({ label, sort_order: i })),
      inclusions: inclusions.filter((s) => s.trim()).map((label, i) => ({ label, sort_order: i })),
      exclusions: exclusions.filter((s) => s.trim()).map((label, i) => ({ label, sort_order: i })),
      sections: sections.map((s, i) => ({ ...s, sort_order: i })),
    };

    try {
      const res = await fetch(tripId ? `/api/admin/trips/${tripId}` : '/api/admin/trips', {
        method: tripId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      let data: { error?: string } = {};
      try {
        data = await res.json();
      } catch {
        // Ignore parse error
      }
      if (!res.ok) {
        setErrorMsg(data.error || "Impossible d'enregistrer le voyage.");
      } else {
        onSaved();
        onClose();
      }
    } catch {
      setErrorMsg("Erreur réseau lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/60">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900">
              {tripId ? 'Modifier le voyage' : 'Nouveau voyage'}
            </h2>
            <p className="text-xs text-slate-500">
              Gestion structurée des informations, formules, images WebP, programme et SEO.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Onglets */}
        <div className="px-6 border-b border-slate-100 flex items-center gap-1 overflow-x-auto bg-white shrink-0">
          {[
            { id: 'general', label: 'Général & SEO' },
            { id: 'packages', label: `Formules & Départs (${packages.length})` },
            { id: 'gallery', label: `Galerie WebP (${images.length})` },
            { id: 'program', label: `Programme & Services (${days.length} j.)` },
            { id: 'blocks', label: `Blocs de contenu (${sections.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as EditorTab)}
              className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'border-[#2B70A8] text-[#2B70A8]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="p-6 overflow-y-auto flex-1 space-y-5">
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">Chargement du séjour...</div>
            ) : (
              <>
                {tab === 'general' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Nom du voyage *
                        </label>
                        <input
                          type="text"
                          required
                          value={form.title}
                          onChange={(e) => setForm({ ...form, title: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Slug URL (auto si vide)
                        </label>
                        <input
                          type="text"
                          value={form.slug}
                          onChange={(e) => setForm({ ...form, slug: e.target.value })}
                          placeholder="ex. voyage-merzouga"
                          className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Catégorie
                        </label>
                        <select
                          value={form.category_id}
                          onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                        >
                          <option value="">Aucune</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Destination *
                        </label>
                        <input
                          type="text"
                          required
                          value={form.destination}
                          onChange={(e) => setForm({ ...form, destination: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Région
                        </label>
                        <input
                          type="text"
                          value={form.region}
                          onChange={(e) => setForm({ ...form, region: e.target.value })}
                          placeholder="Ex. Sud du Maroc"
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Durée
                        </label>
                        <input
                          type="text"
                          value={form.duration_label}
                          onChange={(e) => setForm({ ...form, duration_label: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Itinéraire (étapes séparées par virgule)
                        </label>
                        <input
                          type="text"
                          value={form.itinerary_steps_text}
                          onChange={(e) => setForm({ ...form, itinerary_steps_text: e.target.value })}
                          placeholder="Merzouga, Rissani, Arfoud"
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Villes de départ
                        </label>
                        <input
                          type="text"
                          value={form.departure_cities}
                          onChange={(e) => setForm({ ...form, departure_cities: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Taille du groupe
                        </label>
                        <input
                          type="text"
                          value={form.participants_range}
                          onChange={(e) => setForm({ ...form, participants_range: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Prix de base (MAD)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.base_price}
                          onChange={(e) => setForm({ ...form, base_price: Number(e.target.value) })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Ancien prix barré (MAD)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.old_price}
                          onChange={(e) => setForm({ ...form, old_price: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Offre valable jusqu&apos;au
                        </label>
                        <input
                          type="date"
                          value={form.offer_valid_until}
                          onChange={(e) => setForm({ ...form, offer_valid_until: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Statut & Ordre
                        </label>
                        <div className="flex gap-2">
                          <select
                            value={form.status}
                            onChange={(e) =>
                              setForm({ ...form, status: e.target.value as 'draft' | 'published' })
                            }
                            className="flex-1 rounded-xl border border-slate-200 px-2.5 py-2 text-sm bg-white"
                          >
                            <option value="draft">Brouillon</option>
                            <option value="published">Publié</option>
                          </select>
                          <input
                            type="number"
                            value={form.sort_order}
                            onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
                            className="w-16 rounded-xl border border-slate-200 px-2 py-2 text-sm tabular-nums"
                            title="Ordre d'affichage"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs font-medium text-slate-700">
                      {[
                        { key: 'is_featured', label: 'Mettre à la une' },
                        { key: 'is_weekly', label: 'Voyages de la semaine' },
                        { key: 'is_special_offer', label: 'Offre spéciale' },
                        { key: 'is_popular', label: 'Badge Populaire' },
                      ].map((chk) => (
                        <label key={chk.key} className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(form[chk.key as keyof typeof form])}
                            onChange={(e) => setForm({ ...form, [chk.key]: e.target.checked })}
                            className="rounded border-slate-300 text-[#2B70A8]"
                          />
                          <span>{chk.label}</span>
                        </label>
                      ))}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Bandeau promotionnel (optionnel)
                      </label>
                      <input
                        type="text"
                        value={form.promo_banner_text}
                        onChange={(e) => setForm({ ...form, promo_banner_text: e.target.value })}
                        placeholder="Ex. Offre Spéciale Sahara : -310 MAD en formule bus"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Description courte
                      </label>
                      <textarea
                        rows={2}
                        value={form.short_description}
                        onChange={(e) => setForm({ ...form, short_description: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Description complète
                      </label>
                      <textarea
                        rows={4}
                        value={form.full_description}
                        onChange={(e) => setForm({ ...form, full_description: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Titre SEO
                        </label>
                        <input
                          type="text"
                          value={form.seo_title}
                          onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Meta description SEO
                        </label>
                        <input
                          type="text"
                          value={form.seo_description}
                          onChange={(e) => setForm({ ...form, seo_description: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'packages' && (
                  <div className="space-y-6">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display font-bold text-sm text-slate-900">
                          Formules et tarifs (illimitées)
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setPackages((prev) => [
                              ...prev,
                              {
                                name: '',
                                description: '',
                                price: form.base_price || 900,
                                old_price: null,
                                included_services: '',
                                conditions: '',
                                is_default: prev.length === 0,
                                sort_order: prev.length,
                              },
                            ])
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#EAF3FA] text-[#2B70A8] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Ajouter une formule</span>
                        </button>
                      </div>

                      {packages.map((pkg, idx) => (
                        <div
                          key={idx}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <div className="sm:col-span-2">
                              <input
                                type="text"
                                placeholder="Nom de la formule *"
                                value={pkg.name}
                                onChange={(e) => {
                                  const next = [...packages];
                                  next[idx].name = e.target.value;
                                  setPackages(next);
                                }}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                              />
                            </div>
                            <input
                              type="number"
                              placeholder="Prix MAD"
                              value={pkg.price}
                              onChange={(e) => {
                                const next = [...packages];
                                next[idx].price = Number(e.target.value) || 0;
                                setPackages(next);
                              }}
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white tabular-nums"
                            />
                            <input
                              type="number"
                              placeholder="Ancien prix (optionnel)"
                              value={pkg.old_price ?? ''}
                              onChange={(e) => {
                                const next = [...packages];
                                next[idx].old_price = e.target.value ? Number(e.target.value) : null;
                                setPackages(next);
                              }}
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white tabular-nums"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              type="text"
                              placeholder="Description des prestations incluses"
                              value={pkg.description}
                              onChange={(e) => {
                                const next = [...packages];
                                next[idx].description = e.target.value;
                                setPackages(next);
                              }}
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white"
                            />
                            <input
                              type="text"
                              placeholder="Conditions particulières"
                              value={pkg.conditions}
                              onChange={(e) => {
                                const next = [...packages];
                                next[idx].conditions = e.target.value;
                                setPackages(next);
                              }}
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white"
                            />
                          </div>

                          <div className="flex items-center justify-between text-xs">
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name="default-package"
                                checked={pkg.is_default}
                                onChange={() =>
                                  setPackages(
                                    packages.map((p, pIdx) => ({ ...p, is_default: pIdx === idx }))
                                  )
                                }
                              />
                              <span>Formule par défaut</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => setPackages(packages.filter((_, pIdx) => pIdx !== idx))}
                              className="text-red-600 hover:underline inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Supprimer</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-3 pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display font-bold text-sm text-slate-900">
                          Dates de départ disponibles
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setDepartures((prev) => [
                              ...prev,
                              {
                                departure_date: '',
                                label: '',
                                seats_info: 'Places disponibles',
                                is_active: true,
                                sort_order: prev.length,
                              },
                            ])
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#EAF3FA] text-[#2B70A8] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Ajouter un départ</span>
                        </button>
                      </div>

                      {departures.map((dep, idx) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                          <input
                            type="text"
                            placeholder="Libellé (ex. Chaque vendredi)"
                            value={dep.label}
                            onChange={(e) => {
                              const next = [...departures];
                              next[idx].label = e.target.value;
                              setDepartures(next);
                            }}
                            className="sm:col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          />
                          <input
                            type="date"
                            value={dep.departure_date}
                            onChange={(e) => {
                              const next = [...departures];
                              next[idx].departure_date = e.target.value;
                              setDepartures(next);
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              placeholder="Places"
                              value={dep.seats_info}
                              onChange={(e) => {
                                const next = [...departures];
                                next[idx].seats_info = e.target.value;
                                setDepartures(next);
                              }}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setDepartures(departures.filter((_, i) => i !== idx))}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'gallery' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300">
                      <div>
                        <p className="font-semibold text-sm text-slate-800">
                          Téléverser des photos (conversion automatique en WebP multi-tailles)
                        </p>
                        <p className="text-xs text-slate-500">
                          Formats acceptés : JPG, PNG, WebP, AVIF (max 10 Mo par image).
                        </p>
                      </div>
                      <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-[#2B70A8] hover:bg-[#215987] text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0">
                        <ImagePlus className="w-4 h-4" />
                        <span>{uploading ? 'Optimisation...' : 'Choisir des images'}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          disabled={uploading}
                          onChange={handleUploadImages}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    {images.length === 0 ? (
                      <p className="text-center py-8 text-sm text-slate-400">
                        Aucune image ajoutée pour ce séjour.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {images.map((img, idx) => (
                          <div
                            key={idx}
                            className={`rounded-xl border overflow-hidden bg-white ${
                              img.is_primary ? 'border-[#2B70A8] ring-2 ring-[#2B70A8]/20' : 'border-slate-200'
                            }`}
                          >
                            <div className="aspect-[16/10] bg-slate-100 relative">
                              <SafeImage
                                src={img.url_card || img.url_large}
                                alt={img.alt_text || 'Aperçu'}
                                className="w-full h-full object-cover"
                              />
                              {img.is_primary && (
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#2B70A8] text-white text-[10px] font-bold">
                                  Principale
                                </span>
                              )}
                            </div>
                            <div className="p-3 space-y-2">
                              <input
                                type="text"
                                placeholder="Texte alternatif SEO (alt)"
                                value={img.alt_text}
                                onChange={(e) => {
                                  const next = [...images];
                                  next[idx].alt_text = e.target.value;
                                  setImages(next);
                                }}
                                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                              />
                              <div className="flex items-center justify-between gap-1 text-xs">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setImages(
                                      images.map((im, i) => ({ ...im, is_primary: i === idx }))
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[#2B70A8] font-semibold hover:underline"
                                >
                                  <Star className="w-3.5 h-3.5" />
                                  <span>Principale</span>
                                </button>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setImages(moveItem(images, idx, -1))}
                                    className="p-1 text-slate-500 hover:bg-slate-100 rounded"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setImages(moveItem(images, idx, 1))}
                                    className="p-1 text-slate-500 hover:bg-slate-100 rounded"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setImages(images.filter((_, i) => i !== idx))}
                                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'program' && (
                  <div className="space-y-6">
                    {/* Programme jour par jour */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display font-bold text-sm text-slate-900">
                          Programme jour par jour
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setDays((prev) => [
                              ...prev,
                              {
                                day_number: prev.length + 1,
                                title: '',
                                description: '',
                                activities: [],
                                image_url: '',
                              },
                            ])
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#EAF3FA] text-[#2B70A8] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Ajouter un jour</span>
                        </button>
                      </div>

                      {days.map((day, idx) => (
                        <div key={idx} className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#2B70A8]">Jour {idx + 1}</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setDays(moveItem(days, idx, -1))}
                                className="p-1 text-slate-500 hover:bg-slate-100 rounded"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDays(moveItem(days, idx, 1))}
                                className="p-1 text-slate-500 hover:bg-slate-100 rounded"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDays(days.filter((_, i) => i !== idx))}
                                className="p-1 text-red-500 hover:bg-red-50 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            placeholder="Titre de la journée *"
                            value={day.title}
                            onChange={(e) => {
                              const next = [...days];
                              next[idx].title = e.target.value;
                              setDays(next);
                            }}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          />
                          <textarea
                            rows={2}
                            placeholder="Description détaillée de la journée"
                            value={day.description}
                            onChange={(e) => {
                              const next = [...days];
                              next[idx].description = e.target.value;
                              setDays(next);
                            }}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            placeholder="Activités (séparées par une virgule)"
                            value={day.activities.join(', ')}
                            onChange={(e) => {
                              const next = [...days];
                              next[idx].activities = e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean);
                              setDays(next);
                            }}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Points forts, Inclus, Non inclus */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
                      {[
                        { title: 'Points forts (1 par ligne)', value: highlights, set: setHighlights },
                        { title: 'Services inclus (1 par ligne)', value: inclusions, set: setInclusions },
                        { title: 'Non inclus (1 par ligne)', value: exclusions, set: setExclusions },
                      ].map((col) => (
                        <div key={col.title}>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            {col.title}
                          </label>
                          <textarea
                            rows={5}
                            value={col.value.join('\n')}
                            onChange={(e) => col.set(e.target.value.split('\n'))}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                          />
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Politique d&apos;annulation du voyage
                      </label>
                      <textarea
                        rows={3}
                        value={form.cancellation_policy}
                        onChange={(e) => setForm({ ...form, cancellation_policy: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}

                {tab === 'blocks' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-slate-500">
                        Ajoutez des blocs prédéfinis structurés sans code HTML ni JavaScript.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ['text', 'Bloc texte'],
                            ['info', 'Infos complémentaires'],
                            ['image_text', 'Image + Texte'],
                            ['highlights', 'Liste points forts'],
                          ] as Array<[TripBlockType, string]>
                        ).map(([bType, bLabel]) => (
                          <button
                            key={bType}
                            type="button"
                            onClick={() =>
                              setSections((prev) => [
                                ...prev,
                                {
                                  block_type: bType,
                                  title: bLabel,
                                  payload:
                                    bType === 'highlights'
                                      ? { items: ['Nouveau point'] }
                                      : { text: '' },
                                  is_visible: true,
                                  sort_order: prev.length,
                                },
                              ])
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#EAF3FA] text-[#2B70A8] text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{bLabel}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {sections.map((sec, idx) => (
                      <div key={idx} className="p-4 rounded-xl border border-slate-200 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase text-[#2B70A8]">
                            {sec.block_type}
                          </span>
                          <div className="flex items-center gap-2">
                            <label className="text-xs inline-flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={sec.is_visible}
                                onChange={(e) => {
                                  const next = [...sections];
                                  next[idx].is_visible = e.target.checked;
                                  setSections(next);
                                }}
                              />
                              Visible
                            </label>
                            <button
                              type="button"
                              onClick={() => setSections(moveItem(sections, idx, -1))}
                              className="p-1 text-slate-500 hover:bg-slate-100 rounded"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setSections(moveItem(sections, idx, 1))}
                              className="p-1 text-slate-500 hover:bg-slate-100 rounded"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setSections(sections.filter((_, i) => i !== idx))}
                              className="p-1 text-red-500 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) => {
                            const next = [...sections];
                            next[idx].title = e.target.value;
                            setSections(next);
                          }}
                          placeholder="Titre du bloc"
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        />

                        {sec.block_type === 'highlights' ? (
                          <textarea
                            rows={3}
                            value={
                              Array.isArray(sec.payload.items)
                                ? (sec.payload.items as string[]).join('\n')
                                : ''
                            }
                            onChange={(e) => {
                              const next = [...sections];
                              next[idx].payload = {
                                ...next[idx].payload,
                                items: e.target.value.split('\n'),
                              };
                              setSections(next);
                            }}
                            placeholder="Un élément par ligne"
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                          />
                        ) : (
                          <textarea
                            rows={3}
                            value={typeof sec.payload.text === 'string' ? sec.payload.text : ''}
                            onChange={(e) => {
                              const next = [...sections];
                              next[idx].payload = {
                                ...next[idx].payload,
                                text: e.target.value,
                              };
                              setSections(next);
                            }}
                            placeholder="Contenu texte du bloc"
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-4 shrink-0">
            {errorMsg ? (
              <p className="text-xs text-red-600 font-medium">{errorMsg}</p>
            ) : (
              <span className="text-xs text-slate-400">
                Les modifications publiées sont visibles immédiatement sur le site.
              </span>
            )}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#2B70A8] hover:bg-[#215987] text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
              >
                {saving ? 'Enregistrement...' : 'Enregistrer le voyage'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
