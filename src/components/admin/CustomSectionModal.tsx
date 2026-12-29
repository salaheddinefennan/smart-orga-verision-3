import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Compass,
  Info,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { SafeImage } from '../SafeImage';
import type { CustomHomepageSection, TripSummary } from '../../types/travel';
import { formatMad } from '../../utils/format';

interface CustomSectionModalProps {
  isOpen: boolean;
  section: CustomHomepageSection | null;
  initialTab: 'info' | 'trips';
  allTrips: TripSummary[];
  adminToken: string;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
  onError: (message: string) => void;
  onUnauthorized: () => Promise<void>;
}

export function CustomSectionModal({
  isOpen,
  section,
  initialTab,
  allTrips,
  adminToken,
  onClose,
  onSaved,
  onError,
  onUnauthorized,
}: CustomSectionModalProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'trips'>(initialTab);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [selectedTripIds, setSelectedTripIds] = useState<number[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setTitle(section?.title ?? '');
    setDescription(section?.description ?? '');
    setIsActive(section ? section.is_active : true);
    setSelectedTripIds(section?.trip_ids ? [...section.trip_ids] : []);
    setSearchTerm('');
  }, [isOpen, section, initialTab]);

  const tripMap = useMemo(() => {
    const map = new Map<number, TripSummary>();
    for (const t of allTrips) map.set(t.id, t);
    return map;
  }, [allTrips]);

  const filteredTrips = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return allTrips;
    return allTrips.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q) ||
        t.category_title.toLowerCase().includes(q)
    );
  }, [allTrips, searchTerm]);

  const orderedSelectedTrips = useMemo(() => {
    return selectedTripIds
      .map((id) => tripMap.get(id))
      .filter((t): t is TripSummary => Boolean(t));
  }, [selectedTripIds, tripMap]);

  if (!isOpen) return null;

  const toggleTrip = (tripId: number) => {
    setSelectedTripIds((prev) =>
      prev.includes(tripId) ? prev.filter((id) => id !== tripId) : [...prev, tripId]
    );
  };

  const moveSelectedTrip = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= selectedTripIds.length) return;
    setSelectedTripIds((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setActiveTab('info');
      onError('Veuillez saisir un nom pour la section.');
      return;
    }
    if (trimmedTitle.length > 120) {
      setActiveTab('info');
      onError('Le nom de la section ne doit pas dépasser 120 caractères.');
      return;
    }

    setSaving(true);
    try {
      const isEditing = Boolean(section?.id);
      const url = isEditing
        ? `/api/admin/custom-sections/${section!.id}`
        : '/api/admin/custom-sections';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: trimmedTitle,
          description: description.trim(),
          is_active: isActive,
          trip_ids: selectedTripIds,
        }),
      });

      if (res.status === 401) {
        await onUnauthorized();
        onError('Session expirée. Veuillez vous reconnecter.');
        return;
      }

      if (!res.ok) {
        let msg = "Impossible d'enregistrer la section.";
        let detail = '';
        try {
          const data = (await res.json()) as { error?: string; detail?: string };
          if (data?.error) msg = data.error;
          if (data?.detail) detail = data.detail;
        } catch {
          // Ignore parse error
        }
        onError(detail ? `${msg} — ${detail}` : msg);
        return;
      }

      await onSaved(
        isEditing
          ? 'Section personnalisée modifiée avec succès !'
          : 'Section personnalisée créée avec succès !'
      );
      onClose();
    } catch {
      onError('Erreur réseau lors de la sauvegarde de la section.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-section-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* En-tête */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="custom-section-modal-title"
              className="font-display font-bold text-lg text-slate-900"
            >
              {section ? `Modifier « ${section.title} »` : 'Nouvelle section personnalisée'}
            </h2>
            <p className="text-xs text-slate-500">
              Nommez librement votre section et sélectionnez les voyages à y afficher.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Onglets */}
        <div className="px-6 border-b border-slate-200 bg-slate-50/70 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'info'
                ? 'border-[#2C6289] text-[#2C6289]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Informations
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trips')}
            className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'trips'
                ? 'border-[#2C6289] text-[#2C6289]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Voyages associés ({selectedTripIds.length})
          </button>
        </div>

        {/* Formulaire */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {activeTab === 'info' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nom de la section <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    maxLength={120}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex : Escapades Printemps, Coups de cœur du Désert, Circuits en Famille..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2C6289]/30 focus:border-[#2C6289]"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {title.trim().length} / 120 caractères
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Description / sous-titre <span className="text-slate-400 font-normal">(optionnel)</span>
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Une courte phrase affichée sous le titre de la section sur la page d'accueil."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2C6289]/30 focus:border-[#2C6289]"
                  />
                </div>

                <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50/50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#2C6289]"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-slate-800">
                      Afficher cette section sur la page d&apos;accueil
                    </span>
                    <span className="block text-xs text-slate-500 mt-0.5">
                      Une section désactivée (ou sans aucun voyage publié) est automatiquement masquée côté public.
                    </span>
                  </div>
                </label>

                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 text-xs text-slate-600">
                  <Info className="w-4 h-4 text-[#2C6289] shrink-0 mt-0.5" />
                  <p>
                    La section permanente <strong className="text-slate-800">« Voyages à la une »</strong> (style doré) reste toujours affichée en première position et se gère directement via l&apos;option « À la une » sur chaque fiche voyage.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Note informative */}
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 text-xs text-slate-600">
                  <Info className="w-4 h-4 text-[#2C6289] shrink-0 mt-0.5" />
                  <p>
                    Un même voyage peut apparaître dans plusieurs sections. Retirer un voyage d&apos;ici le détache uniquement de cette section et <strong className="text-slate-800">ne supprime jamais le voyage</strong>.
                  </p>
                </div>

                {/* Ordre d'affichage des voyages sélectionnés */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Ordre d&apos;affichage dans la section ({orderedSelectedTrips.length})
                    </h3>
                    {orderedSelectedTrips.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedTripIds([])}
                        className="text-xs font-medium text-red-600 hover:underline"
                      >
                        Tout retirer
                      </button>
                    )}
                  </div>

                  {orderedSelectedTrips.length > 0 ? (
                    <div className="space-y-2">
                      {orderedSelectedTrips.map((trip, idx) => (
                        <div
                          key={trip.id}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-sky-200 bg-sky-50/40"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 rounded-lg bg-[#2C6289] text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                              {idx + 1}
                            </span>
                            <div className="w-16 aspect-video rounded-lg overflow-hidden bg-slate-100 shrink-0">
                              {trip.primary_image_thumb ? (
                                <SafeImage
                                  src={trip.primary_image_thumb}
                                  alt={trip.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-400">
                                  <Compass className="w-4 h-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {trip.title}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {trip.destination} · {formatMad(trip.base_price)} MAD
                                {trip.status !== 'published' && (
                                  <span className="ml-2 text-amber-700 font-semibold">
                                    (Brouillon — masqué côté public)
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveSelectedTrip(idx, -1)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-30"
                              title="Monter"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === orderedSelectedTrips.length - 1}
                              onClick={() => moveSelectedTrip(idx, 1)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-30"
                              title="Descendre"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleTrip(trip.id)}
                              className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                              title="Retirer de la section"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
                      Aucun voyage sélectionné pour le moment. Cochez des voyages ci-dessous.
                    </div>
                  )}
                </div>

                {/* Catalogue complet pour sélection */}
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Catalogue de voyages ({allTrips.length})
                    </h3>
                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Rechercher un voyage..."
                        className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2C6289]/30 focus:border-[#2C6289]"
                      />
                    </div>
                  </div>

                  {filteredTrips.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {filteredTrips.map((trip) => {
                        const checked = selectedTripIds.includes(trip.id);
                        return (
                          <button
                            key={trip.id}
                            type="button"
                            onClick={() => toggleTrip(trip.id)}
                            className={`text-left flex items-center gap-3 p-2.5 rounded-xl border transition-colors ${
                              checked
                                ? 'border-[#2C6289] bg-sky-50/60'
                                : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div
                              className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                checked
                                  ? 'bg-[#2C6289] border-[#2C6289] text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {checked && <Check className="w-3.5 h-3.5" />}
                            </div>
                            <div className="w-16 aspect-video rounded-lg overflow-hidden bg-slate-100 shrink-0">
                              {trip.primary_image_thumb ? (
                                <SafeImage
                                  src={trip.primary_image_thumb}
                                  alt={trip.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-400">
                                  <Compass className="w-4 h-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {trip.title}
                              </p>
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                                <span className="truncate">{trip.destination}</span>
                                <span>·</span>
                                <span className="tabular-nums font-semibold text-slate-700 shrink-0">
                                  {formatMad(trip.base_price)} MAD
                                </span>
                                <span
                                  className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                                    trip.status === 'published'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {trip.status === 'published' ? 'Publié' : 'Brouillon'}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 text-center py-6">
                      Aucun voyage ne correspond à « {searchTerm} ».
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Pied de modale */}
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
            <span className="text-xs text-slate-500">
              {selectedTripIds.length} voyage{selectedTripIds.length > 1 ? 's' : ''} associé
              {selectedTripIds.length > 1 ? 's' : ''}
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs sm:text-sm font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold"
              >
                {saving ? 'Enregistrement...' : section ? 'Enregistrer' : 'Créer la section'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
