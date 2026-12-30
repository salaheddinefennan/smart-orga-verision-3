import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calendar,
  Check,
  ChevronDown,
  ImagePlus,
  Minus,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  MAX_RECURRING_DEPARTURES,
  TRIP_REGIONS,
  WEEKDAY_OPTIONS,
  dedupeAndSortIsoDates,
  dedupeDeparturesForSave,
  formatDateFr,
  formatRecurrenceSummary,
  generateRecurringDates,
  getTodayIsoDate,
  isValidIsoDate,
  normalizeDepartureMode,
  normalizeIsoDate,
  normalizeRecurrenceDays,
  normalizeTripRegion,
  suggestRegionFromDestination,
  type DepartureMode,
} from '../../../shared/tripSchedule';
import {
  DEFAULT_CANCELLATION_POLICY,
  DEFAULT_DURATION_DAYS,
  DEFAULT_DURATION_NIGHTS,
  DEFAULT_GROUP_MAX,
  DEFAULT_GROUP_MIN,
  DEFAULT_PACKAGE_NAME,
  PRESET_DEPARTURE_CITIES,
  computePriceFromPackages,
  formatDepartureCities,
  formatDurationLabel,
  formatLegacyItineraryDaysToText,
  formatParticipantsRange,
  normalizeSingleDefaultPackage,
  parseDepartureCities,
  parseDurationLabel,
  parseParticipantsRange,
} from '../../../shared/tripForm';
import { SafeImage } from '../SafeImage';
import { useIsMobileViewport } from '../../utils/useIsMobileViewport';
import type { ShowAdminToastFn } from './AdminToast';
import type {
  TripBlockType,
  TripCategory,
  TripDeparture,
  TripDetail,
  TripImage,
  TripSectionBlock,
} from '../../types/travel';

interface TripEditorModalProps {
  isOpen: boolean;
  tripId: number | null;
  categories: TripCategory[];
  adminToken: string;
  onClose: () => void;
  onSaved: (created: boolean) => void | Promise<void>;
  onNotify?: ShowAdminToastFn;
}

type EditorTab = 'general' | 'packages' | 'gallery' | 'program' | 'blocks';

type EditableTripPackage = {
  id?: number;
  name: string;
  description: string;
  price: string | number;
  old_price: string | number | null;
  included_services: string;
  conditions: string;
  is_default: boolean;
  sort_order: number;
};

function createNormalDefaultPackage(
  price: string | number = '',
  oldPrice: string | number | null = null
): EditableTripPackage {
  return {
    name: DEFAULT_PACKAGE_NAME,
    description: '',
    price,
    old_price: oldPrice === '' ? null : oldPrice,
    included_services: '',
    conditions: '',
    is_default: true,
    sort_order: 0,
  };
}

const EMPTY_FORM = {
  category_id: '' as string | number,
  title: '',
  slug: '',
  description: '',
  destination: '',
  region: '',
  itinerary_steps_text: '',
  promo_banner_text: '',
  offer_valid_until: '',
  status: 'draft' as 'draft' | 'published',
  is_featured: false,
  is_weekly: false,
  is_special_offer: false,
  is_popular: false,
  sort_order: 10,
  seo_title: '',
  seo_description: '',
  cancellation_policy: DEFAULT_CANCELLATION_POLICY,
  program_text: '',
};

function EditorSectionFrame({
  id,
  title,
  subtitle,
  badge,
  isMobile,
  isTabActive,
  isOpen,
  onToggle,
  sectionRef,
  children,
}: {
  id: EditorTab;
  title: string;
  subtitle?: string;
  badge?: number;
  isMobile: boolean;
  isTabActive: boolean;
  isOpen: boolean;
  onToggle: () => void;
  sectionRef: (el: HTMLElement | null) => void;
  children: ReactNode;
}) {
  if (!isMobile) {
    return isTabActive ? <>{children}</> : null;
  }

  return (
    <section
      ref={sectionRef}
      id={`trip-editor-section-${id}`}
      className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)] scroll-mt-3"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left bg-white active:bg-slate-50"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="font-display font-bold text-[14.5px] text-slate-900 truncate">
              {title}
            </h3>
            {badge !== undefined && (
              <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#EDF3F7] text-[#2C6289] text-[11px] font-bold tabular-nums">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[11.5px] text-slate-500 truncate mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        <ChevronDown
          className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#2C6289]' : ''
          }`}
        />
      </button>
      <div
        className={
          isOpen
            ? 'px-3.5 py-4 border-t border-slate-100 max-md:[&_input:not([type=checkbox]):not([type=radio]):not([type=file])]:text-base max-md:[&_input:not([type=checkbox]):not([type=radio]):not([type=file])]:min-h-[44px] max-md:[&_select]:text-base max-md:[&_select]:min-h-[44px] max-md:[&_textarea]:text-base'
            : 'hidden'
        }
      >
        {children}
      </div>
    </section>
  );
}

const DEFAULT_MOBILE_SECTIONS: Record<EditorTab, boolean> = {
  general: true,
  packages: false,
  gallery: false,
  program: false,
  blocks: false,
};

export function TripEditorModal({
  isOpen,
  tripId,
  categories,
  adminToken,
  onClose,
  onSaved,
  onNotify,
}: TripEditorModalProps) {
  const isMobile = useIsMobileViewport();
  const [tab, setTab] = useState<EditorTab>('general');
  const [openSections, setOpenSections] = useState<Record<EditorTab, boolean>>(
    DEFAULT_MOBILE_SECTIONS
  );
  const sectionRefs = useRef<Partial<Record<EditorTab, HTMLElement | null>>>({});
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const focusSection = (target: EditorTab) => {
    setTab(target);
    if (isMobile) {
      setOpenSections((prev) => ({ ...prev, [target]: true }));
      window.setTimeout(() => {
        sectionRefs.current[target]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const toggleMobileSection = (target: EditorTab) => {
    setOpenSections((prev) => {
      const nextOpen = !prev[target];
      if (nextOpen) setTab(target);
      return { ...prev, [target]: nextOpen };
    });
  };

  const [form, setForm] = useState(EMPTY_FORM);
  const [images, setImages] = useState<TripImage[]>([]);
  const [packages, setPackages] = useState<EditableTripPackage[]>(() => [
    createNormalDefaultPackage(),
  ]);
  const [highlights, setHighlights] = useState<string[]>([]);
  const [inclusions, setInclusions] = useState<string[]>([]);
  const [exclusions, setExclusions] = useState<string[]>([]);
  const [sections, setSections] = useState<TripSectionBlock[]>([]);

  // Durée automatique (jours / nuits)
  const [durationDays, setDurationDays] = useState<number>(DEFAULT_DURATION_DAYS);
  const [durationNights, setDurationNights] = useState<number>(DEFAULT_DURATION_NIGHTS);
  const [durationModified, setDurationModified] = useState<boolean>(true);
  const [legacyDurationRaw, setLegacyDurationRaw] = useState<string>('');

  // Taille du groupe (minimum / maximum)
  const [groupMin, setGroupMin] = useState<number>(DEFAULT_GROUP_MIN);
  const [groupMax, setGroupMax] = useState<number>(DEFAULT_GROUP_MAX);
  const [groupModified, setGroupModified] = useState<boolean>(true);
  const [legacyGroupRaw, setLegacyGroupRaw] = useState<string>('');

  // Villes de départ (sélection multiple + autre ville personnalisée)
  const [selectedDepartureCities, setSelectedDepartureCities] = useState<string[]>([]);
  const [showOtherCityInput, setShowOtherCityInput] = useState(false);
  const [otherCityInput, setOtherCityInput] = useState('');

  // Suivi migration program_text & conversion douce depuis les anciens jours
  const [programColumnReady, setProgramColumnReady] = useState(true);
  const [legacyProgramConverted, setLegacyProgramConverted] = useState(false);
  const [legacyProgramInitialText, setLegacyProgramInitialText] = useState('');

  // Région auto-suggérée tant que l'admin n'a pas sélectionné manuellement
  const [regionManuallySet, setRegionManuallySet] = useState(false);
  const [regionAutoSuggested, setRegionAutoSuggested] = useState(false);
  const [legacyRegionRaw, setLegacyRegionRaw] = useState('');

  // Gestion des départs (Mode A : Dates spécifiques | Mode B : Départs récurrents)
  const [departureMode, setDepartureMode] = useState<DepartureMode>('specific');
  const [specificDates, setSpecificDates] = useState<string[]>([]);
  const [specificDateInput, setSpecificDateInput] = useState('');
  const [specificDateError, setSpecificDateError] = useState('');
  const [legacyUndatedDepartures, setLegacyUndatedDepartures] = useState<TripDeparture[]>([]);
  const [recurrenceDays, setRecurrenceDays] = useState<number[]>([]);
  const [recurrenceStart, setRecurrenceStart] = useState('');
  const [recurrenceEnd, setRecurrenceEnd] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setTab('general');
    setOpenSections(DEFAULT_MOBILE_SECTIONS);
    setErrorMsg('');
    setSpecificDateInput('');
    setSpecificDateError('');
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }

    if (!tripId) {
      setForm({
        ...EMPTY_FORM,
        category_id: categories[0]?.id ?? '',
        cancellation_policy: DEFAULT_CANCELLATION_POLICY,
      });
      setImages([]);
      setDurationDays(DEFAULT_DURATION_DAYS);
      setDurationNights(DEFAULT_DURATION_NIGHTS);
      setDurationModified(true);
      setLegacyDurationRaw('');
      setGroupMin(DEFAULT_GROUP_MIN);
      setGroupMax(DEFAULT_GROUP_MAX);
      setGroupModified(true);
      setLegacyGroupRaw('');
      setSelectedDepartureCities([]);
      setShowOtherCityInput(false);
      setOtherCityInput('');
      setProgramColumnReady(true);
      setLegacyProgramConverted(false);
      setLegacyProgramInitialText('');
      setDepartureMode('specific');
      setSpecificDates([]);
      setLegacyUndatedDepartures([]);
      setRecurrenceDays([]);
      setRecurrenceStart('');
      setRecurrenceEnd('');
      setRegionManuallySet(false);
      setRegionAutoSuggested(false);
      setLegacyRegionRaw('');
      setPackages([createNormalDefaultPackage()]);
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
        const normalizedRegion = normalizeTripRegion(t.region);
        const rawRegion = (t.region ?? '').trim();
        const fallbackRegion = normalizedRegion || suggestRegionFromDestination(t.destination);
        setLegacyRegionRaw(!normalizedRegion && rawRegion ? rawRegion : '');
        setRegionManuallySet(Boolean(normalizedRegion));
        setRegionAutoSuggested(!normalizedRegion && Boolean(fallbackRegion));

        const mergedDescription = (t.full_description ?? '').trim()
          ? t.full_description
          : (t.short_description ?? '');
        const existingProgramText = (t.program_text ?? '').trim();
        const convertedLegacyText =
          !existingProgramText && t.itinerary_days.length > 0
            ? formatLegacyItineraryDaysToText(t.itinerary_days)
            : '';
        const isLegacyConverted = Boolean(!existingProgramText && convertedLegacyText);

        setProgramColumnReady(t.program_column_ready !== false);
        setLegacyProgramConverted(isLegacyConverted);
        setLegacyProgramInitialText(isLegacyConverted ? convertedLegacyText : '');

        const parsedDuration = parseDurationLabel(t.duration_label);
        if (parsedDuration) {
          setDurationDays(parsedDuration.days);
          setDurationNights(parsedDuration.nights);
          setDurationModified(true);
          setLegacyDurationRaw('');
        } else if ((t.duration_label ?? '').trim()) {
          setDurationDays(DEFAULT_DURATION_DAYS);
          setDurationNights(DEFAULT_DURATION_NIGHTS);
          setDurationModified(false);
          setLegacyDurationRaw((t.duration_label ?? '').trim());
        } else {
          setDurationDays(DEFAULT_DURATION_DAYS);
          setDurationNights(DEFAULT_DURATION_NIGHTS);
          setDurationModified(true);
          setLegacyDurationRaw('');
        }

        const parsedGroup = parseParticipantsRange(t.participants_range);
        if (parsedGroup) {
          setGroupMin(parsedGroup.min);
          setGroupMax(parsedGroup.max);
          setGroupModified(true);
          setLegacyGroupRaw('');
        } else if ((t.participants_range ?? '').trim()) {
          setGroupMin(DEFAULT_GROUP_MIN);
          setGroupMax(DEFAULT_GROUP_MAX);
          setGroupModified(false);
          setLegacyGroupRaw((t.participants_range ?? '').trim());
        } else {
          setGroupMin(DEFAULT_GROUP_MIN);
          setGroupMax(DEFAULT_GROUP_MAX);
          setGroupModified(true);
          setLegacyGroupRaw('');
        }

        setForm({
          category_id: t.category_id ?? '',
          title: t.title,
          slug: t.slug,
          description: mergedDescription,
          destination: t.destination,
          region: fallbackRegion,
          itinerary_steps_text: t.itinerary_steps.join(', '),
          promo_banner_text: t.promo_banner_text,
          offer_valid_until: t.offer_valid_until,
          status: t.status,
          is_featured: t.is_featured,
          is_weekly: t.is_weekly,
          is_special_offer: t.is_special_offer,
          is_popular: t.is_popular,
          sort_order: t.sort_order,
          seo_title: t.seo_title,
          seo_description: t.seo_description,
          cancellation_policy: t.cancellation_policy ?? '',
          program_text: existingProgramText ? t.program_text ?? '' : convertedLegacyText,
        });

        setSelectedDepartureCities(parseDepartureCities(t.departure_cities));
        setShowOtherCityInput(false);
        setOtherCityInput('');

        const savedMode = normalizeDepartureMode(t.departure_mode);
        const savedRecDays = normalizeRecurrenceDays(t.recurrence_days);
        const savedRecStart = normalizeIsoDate(t.recurrence_start);
        const savedRecEnd = normalizeIsoDate(t.recurrence_end);
        const dated = dedupeAndSortIsoDates(t.departures.map((d) => d.departure_date));
        const undated = t.departures.filter(
          (d) => !normalizeIsoDate(d.departure_date) && d.label.trim()
        );

        if (savedMode === 'recurring' && savedRecDays.length > 0) {
          setDepartureMode('recurring');
          setRecurrenceDays(savedRecDays);
          setRecurrenceStart(savedRecStart);
          setRecurrenceEnd(savedRecEnd);
          setSpecificDates([]);
          setLegacyUndatedDepartures([]);
        } else {
          setDepartureMode('specific');
          setSpecificDates(dated);
          setLegacyUndatedDepartures(undated);
          setRecurrenceDays(savedRecDays);
          setRecurrenceStart(savedRecStart);
          setRecurrenceEnd(savedRecEnd);
        }

        setImages(t.images);
        if (t.packages.length > 0) {
          setPackages(
            normalizeSingleDefaultPackage(t.packages).map((pkg, idx) => ({
              id: pkg.id,
              name: pkg.name,
              description: pkg.description ?? '',
              price: pkg.price,
              old_price: pkg.old_price ?? null,
              included_services: pkg.included_services ?? '',
              conditions: pkg.conditions ?? '',
              is_default: Boolean(pkg.is_default),
              sort_order: pkg.sort_order ?? idx,
            }))
          );
        } else {
          // Compatibilité anciens voyages sans formule : migrer le tarif existant vers NORMAL
          setPackages([
            createNormalDefaultPackage(
              t.base_price ?? '',
              t.old_price != null && t.old_price > 0 ? t.old_price : null
            ),
          ]);
        }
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

  const todayIso = getTodayIsoDate();
  const recurringPreview = useMemo(
    () => generateRecurringDates(recurrenceDays, recurrenceStart, recurrenceEnd, MAX_RECURRING_DEPARTURES),
    [recurrenceDays, recurrenceStart, recurrenceEnd]
  );
  const recurrenceSummary = useMemo(() => formatRecurrenceSummary(recurrenceDays), [recurrenceDays]);

  const handleDestinationChange = (nextDestination: string) => {
    if (!regionManuallySet) {
      const suggested = suggestRegionFromDestination(nextDestination);
      setForm((prev) => ({ ...prev, destination: nextDestination, region: suggested }));
      setRegionAutoSuggested(Boolean(suggested));
    } else {
      setForm((prev) => ({ ...prev, destination: nextDestination }));
    }
  };

  const handleAddSpecificDate = () => {
    setSpecificDateError('');
    const clean = normalizeIsoDate(specificDateInput);
    if (!clean) {
      setSpecificDateError('Veuillez sélectionner une date valide.');
      return;
    }
    if (specificDates.includes(clean)) {
      setSpecificDateError('Cette date a déjà été ajoutée.');
      return;
    }
    setSpecificDates((prev) => dedupeAndSortIsoDates([...prev, clean]));
    setSpecificDateInput('');
  };

  const toggleRecurrenceDay = (dayValue: number) => {
    setRecurrenceDays((prev) =>
      prev.includes(dayValue)
        ? prev.filter((d) => d !== dayValue)
        : [...prev, dayValue].sort((a, b) => a - b)
    );
  };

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
          const uploadErr =
            data.error ||
            `Échec du téléversement du lot (${chunk.map((f) => f.name).join(', ')}).`;
          setErrorMsg(uploadErr);
          onNotify?.(uploadErr, 'error');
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
        onNotify?.(
          collected.length > 1
            ? `${collected.length} images importées avec succès !`
            : 'Image importée avec succès !',
          'success'
        );
      }
    } catch {
      const netErr = 'Erreur réseau lors du téléversement.';
      setErrorMsg(netErr);
      onNotify?.(netErr, 'error');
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
      focusSection('general');
      setErrorMsg('Le nom du voyage et la destination sont obligatoires.');
      return;
    }

    if (durationModified) {
      if (!Number.isInteger(durationDays) || durationDays < 1 || !Number.isInteger(durationNights) || durationNights < 0) {
        focusSection('general');
        setErrorMsg('La durée doit contenir au moins 1 jour et 0 nuit ou plus.');
        return;
      }
    }

    if (groupModified) {
      if (!Number.isInteger(groupMin) || groupMin < 1 || !Number.isInteger(groupMax) || groupMax < 1) {
        focusSection('general');
        setErrorMsg('La taille du groupe doit être composée de nombres entiers positifs.');
        return;
      }
      if (groupMax < groupMin) {
        focusSection('general');
        setErrorMsg('Le nombre maximum de participants doit être supérieur ou égal au minimum.');
        return;
      }
    }

    if (packages.length === 0) {
      focusSection('packages');
      setErrorMsg('Ajoutez au moins une formule (par exemple NORMAL) pour définir le tarif du voyage.');
      return;
    }

    const invalidPackage = packages.find((p) => {
      if (!p.name.trim()) return true;
      const rawPrice = String(p.price ?? '').trim();
      if (rawPrice === '') return true;
      const priceNum = Number(rawPrice);
      if (!Number.isFinite(priceNum) || priceNum < 0) return true;
      if (p.old_price !== null && p.old_price !== undefined && String(p.old_price).trim() !== '') {
        const oldNum = Number(p.old_price);
        if (!Number.isFinite(oldNum) || oldNum < 0) return true;
      }
      return false;
    });
    if (invalidPackage) {
      focusSection('packages');
      setErrorMsg('Chaque formule doit avoir un nom et un prix (MAD) valide, positif ou nul.');
      return;
    }

    const normalizedPackages = normalizeSingleDefaultPackage(
      packages.map((p, i) => ({
        name: p.name.trim(),
        description: p.description ?? '',
        price: Math.max(0, Math.round(Number(p.price))),
        old_price:
          p.old_price !== null && p.old_price !== undefined && String(p.old_price).trim() !== '' && Number(p.old_price) > 0
            ? Math.round(Number(p.old_price))
            : null,
        included_services: p.included_services ?? '',
        conditions: p.conditions ?? '',
        is_default: Boolean(p.is_default),
        sort_order: i,
      }))
    );
    const derivedPrice = computePriceFromPackages(normalizedPackages, 0, null);

    if (departureMode === 'recurring') {
      if (recurrenceDays.length === 0) {
        focusSection('packages');
        setErrorMsg('Sélectionnez au moins un jour de récurrence.');
        return;
      }
      if (!isValidIsoDate(recurrenceStart) || !isValidIsoDate(recurrenceEnd)) {
        focusSection('packages');
        setErrorMsg('Veuillez renseigner une date de début et une date de fin de récurrence.');
        return;
      }
      if (recurrenceStart > recurrenceEnd) {
        focusSection('packages');
        setErrorMsg('La date de début de récurrence doit être antérieure ou égale à la date de fin.');
        return;
      }
      if (recurringPreview.dates.length === 0) {
        focusSection('packages');
        setErrorMsg('Aucune date de départ ne correspond aux jours et à la période choisis.');
        return;
      }
    }

    const departuresPayload =
      departureMode === 'recurring'
        ? recurringPreview.dates.map((isoDate, idx) => ({
            departure_date: isoDate,
            label: formatDateFr(isoDate),
            seats_info: '',
            is_active: true,
            sort_order: idx,
          }))
        : dedupeDeparturesForSave([
            ...specificDates.map((isoDate, idx) => ({
              departure_date: isoDate,
              label: formatDateFr(isoDate),
              seats_info: '',
              is_active: true,
              sort_order: idx,
            })),
            ...legacyUndatedDepartures,
          ]);

    setSaving(true);

    const descriptionValue = form.description.trim();
    const programTextValue = form.program_text.trim();
    const untouchedLegacyProgram =
      !programColumnReady &&
      legacyProgramConverted &&
      programTextValue === legacyProgramInitialText.trim();

    if (!programColumnReady && programTextValue && !untouchedLegacyProgram) {
      const msg =
        "Impossible d'enregistrer le programme : la colonne program_text est absente de la table trips dans Supabase.";
      const detail =
        "Exécutez le fichier supabase/migrations/011_trip_program_text.sql dans l'éditeur SQL Supabase, puis réessayez.";
      focusSection('program');
      setErrorMsg(`${msg} (${detail})`);
      onNotify?.(msg, 'error', detail);
      setSaving(false);
      return;
    }

    const payload = {
      category_id: form.category_id ? Number(form.category_id) : null,
      title: titleTrimmed,
      slug: form.slug.trim(),
      short_description: descriptionValue,
      full_description: descriptionValue,
      destination: destinationTrimmed,
      region: form.region,
      itinerary_steps: form.itinerary_steps_text
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      duration_label:
        durationModified || !legacyDurationRaw
          ? formatDurationLabel(durationDays, durationNights)
          : legacyDurationRaw,
      participants_range:
        groupModified || !legacyGroupRaw
          ? formatParticipantsRange(groupMin, groupMax)
          : legacyGroupRaw,
      departure_cities: formatDepartureCities(selectedDepartureCities),
      promo_banner_text: form.promo_banner_text.trim(),
      base_price: derivedPrice.base_price,
      old_price: derivedPrice.old_price,
      offer_valid_until: form.offer_valid_until,
      status: form.status,
      is_featured: form.is_featured,
      is_weekly: form.is_weekly,
      is_special_offer: form.is_special_offer,
      is_popular: form.is_popular,
      sort_order: Number(form.sort_order) || 0,
      seo_title: form.seo_title.trim(),
      seo_description: form.seo_description.trim(),
      cancellation_policy: form.cancellation_policy.trim(),
      program_text: programTextValue,
      preserve_legacy_itinerary_days: untouchedLegacyProgram,
      departure_mode: departureMode,
      recurrence_days: departureMode === 'recurring' ? normalizeRecurrenceDays(recurrenceDays) : [],
      recurrence_start: departureMode === 'recurring' ? recurrenceStart : '',
      recurrence_end: departureMode === 'recurring' ? recurrenceEnd : '',
      images: images.map((img, i) => ({ ...img, sort_order: i })),
      departures: departuresPayload,
      packages: normalizedPackages,
      itinerary_days: [],
      highlights: highlights.filter((s) => s.trim()).map((label, i) => ({ label: label.trim(), sort_order: i })),
      inclusions: inclusions.filter((s) => s.trim()).map((label, i) => ({ label: label.trim(), sort_order: i })),
      exclusions: exclusions.filter((s) => s.trim()).map((label, i) => ({ label: label.trim(), sort_order: i })),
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
      let data: { error?: string; detail?: string } = {};
      try {
        data = await res.json();
      } catch {
        // Ignore parse error
      }
      if (!res.ok) {
        const msg = data.error || "Impossible d'enregistrer le voyage.";
        setErrorMsg(data.detail ? `${msg} (${data.detail})` : msg);
        onNotify?.(msg, 'error', data.detail);
      } else {
        await onSaved(!tripId);
        onClose();
      }
    } catch {
      const netErr = "Erreur réseau lors de l'enregistrement du voyage.";
      setErrorMsg(netErr);
      onNotify?.(netErr, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={
        isMobile
          ? 'fixed inset-0 z-50 flex flex-col bg-white h-[100dvh] w-full overflow-hidden'
          : 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto'
      }
      role="dialog"
      aria-modal="true"
    >
      <div
        className={
          isMobile
            ? 'flex flex-col flex-1 min-h-0 w-full bg-white overflow-hidden'
            : 'bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden'
        }
      >
        {isMobile ? (
          <>
            {/* En-tête mobile natif */}
            <div className="h-14 px-2.5 border-b border-slate-200/85 flex items-center justify-between gap-2 bg-white shrink-0">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer le formulaire"
                  className="w-11 h-11 rounded-xl text-slate-600 active:bg-slate-100 flex items-center justify-center shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display font-bold text-[15px] leading-tight text-slate-900 truncate">
                    {tripId ? 'Modifier le voyage' : 'Nouveau voyage'}
                  </h2>
                  <p className="text-[11px] text-slate-500 truncate">
                    {form.status === 'published' ? 'Publié' : 'Brouillon'}
                    {form.title ? ` · ${form.title}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="w-10 h-10 rounded-full text-slate-400 active:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Index rapide horizontal vers les sections */}
            {!loading && (
              <div className="px-3 py-2 border-b border-slate-200/70 bg-slate-50/90 flex items-center gap-1.5 overflow-x-auto shrink-0">
                {(
                  [
                    { id: 'general', label: 'Infos' },
                    { id: 'packages', label: `Formules (${packages.length})` },
                    { id: 'gallery', label: `Photos (${images.length})` },
                    { id: 'program', label: 'Programme' },
                    { id: 'blocks', label: `Blocs (${sections.length})` },
                  ] as const
                ).map((item) => {
                  const active = openSections[item.id];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => focusSection(item.id)}
                      className={`min-h-[34px] px-3 rounded-full text-[11.5px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-[#2C6289] text-white border-[#2C6289]'
                          : 'bg-white text-slate-600 border-slate-200 active:bg-slate-100'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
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

            {/* Onglets Tablette & Desktop */}
            <div className="px-6 border-b border-slate-100 flex items-center gap-1 overflow-x-auto bg-white shrink-0">
              {[
                { id: 'general', label: 'Général & SEO' },
                { id: 'packages', label: `Formules & Départs (${packages.length})` },
                { id: 'gallery', label: `Galerie WebP (${images.length})` },
                { id: 'program', label: 'Programme & Services' },
                { id: 'blocks', label: `Blocs de contenu (${sections.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as EditorTab)}
                  className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
                    tab === t.id
                      ? 'border-[#2C6289] text-[#2C6289]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} noValidate={isMobile} className="flex-1 flex flex-col min-h-0">
          <div
            ref={scrollContainerRef}
            className={
              isMobile
                ? 'p-3 pb-6 overflow-y-auto flex-1 space-y-3 bg-slate-50/70'
                : 'p-6 overflow-y-auto flex-1 space-y-5'
            }
          >
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">Chargement du séjour...</div>
            ) : (
              <>
                <EditorSectionFrame
                  id="general"
                  title="1. Informations & SEO"
                  subtitle="Titre, destination, durée, groupe, statut et référencement"
                  isMobile={isMobile}
                  isTabActive={tab === 'general'}
                  isOpen={openSections.general}
                  onToggle={() => toggleMobileSection('general')}
                  sectionRef={(el) => {
                    sectionRefs.current.general = el;
                  }}
                >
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
                          onChange={(e) => handleDestinationChange(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Région
                        </label>
                        <select
                          value={form.region}
                          onChange={(e) => {
                            setForm({ ...form, region: e.target.value });
                            setRegionManuallySet(Boolean(e.target.value));
                            setRegionAutoSuggested(false);
                            setLegacyRegionRaw('');
                          }}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                        >
                          <option value="">Choisir une région</option>
                          {TRIP_REGIONS.map((reg) => (
                            <option key={reg} value={reg}>
                              {reg}
                            </option>
                          ))}
                        </select>
                        {regionAutoSuggested && form.region && (
                          <p className="mt-1 text-[11px] text-[#2C6289]">
                            Suggérée selon la destination
                          </p>
                        )}
                        {!form.region && legacyRegionRaw && (
                          <p className="mt-1 text-[11px] text-amber-600">
                            Ancienne valeur : {legacyRegionRaw}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Durée du voyage
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
                            <button
                              type="button"
                              aria-label="Diminuer le nombre de jours"
                              onClick={() => {
                                setDurationModified(true);
                                setLegacyDurationRaw('');
                                setDurationDays((d) => Math.max(1, d - 1));
                              }}
                              className="px-2 py-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-colors"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <div className="flex-1 text-center leading-tight">
                              <input
                                type="number"
                                min={1}
                                value={durationDays}
                                onChange={(e) => {
                                  const next = Math.max(1, Math.round(Number(e.target.value) || 1));
                                  setDurationModified(true);
                                  setLegacyDurationRaw('');
                                  setDurationDays(next);
                                }}
                                aria-label="Nombre de jours"
                                className="w-full text-center text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
                              />
                              <span className="block text-[10px] text-slate-400">
                                {durationDays > 1 ? 'jours' : 'jour'}
                              </span>
                            </div>
                            <button
                              type="button"
                              aria-label="Augmenter le nombre de jours"
                              onClick={() => {
                                setDurationModified(true);
                                setLegacyDurationRaw('');
                                setDurationDays((d) => d + 1);
                              }}
                              className="px-2 py-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
                            <button
                              type="button"
                              aria-label="Diminuer le nombre de nuits"
                              onClick={() => {
                                setDurationModified(true);
                                setLegacyDurationRaw('');
                                setDurationNights((n) => Math.max(0, n - 1));
                              }}
                              className="px-2 py-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-colors"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <div className="flex-1 text-center leading-tight">
                              <input
                                type="number"
                                min={0}
                                value={durationNights}
                                onChange={(e) => {
                                  const next = Math.max(0, Math.round(Number(e.target.value) || 0));
                                  setDurationModified(true);
                                  setLegacyDurationRaw('');
                                  setDurationNights(next);
                                }}
                                aria-label="Nombre de nuits"
                                className="w-full text-center text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
                              />
                              <span className="block text-[10px] text-slate-400">
                                {durationNights > 1 ? 'nuits' : 'nuit'}
                              </span>
                            </div>
                            <button
                              type="button"
                              aria-label="Augmenter le nombre de nuits"
                              onClick={() => {
                                setDurationModified(true);
                                setLegacyDurationRaw('');
                                setDurationNights((n) => n + 1);
                              }}
                              className="px-2 py-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-1 text-[11px] font-medium text-[#2C6289]">
                          Affichage :{' '}
                          {durationModified || !legacyDurationRaw
                            ? formatDurationLabel(durationDays, durationNights)
                            : `${legacyDurationRaw} (conservé tant que non modifié)`}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                          Taille du groupe
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                            <span className="text-[11px] font-semibold text-slate-500">Min</span>
                            <input
                              type="number"
                              min={1}
                              value={groupMin}
                              onChange={(e) => {
                                const next = Math.max(1, Math.round(Number(e.target.value) || 1));
                                setGroupModified(true);
                                setLegacyGroupRaw('');
                                setGroupMin(next);
                              }}
                              aria-label="Participants minimum"
                              className="w-full text-sm font-semibold text-slate-900 tabular-nums focus:outline-none"
                            />
                          </div>
                          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                            <span className="text-[11px] font-semibold text-slate-500">Max</span>
                            <input
                              type="number"
                              min={1}
                              value={groupMax}
                              onChange={(e) => {
                                const next = Math.max(1, Math.round(Number(e.target.value) || 1));
                                setGroupModified(true);
                                setLegacyGroupRaw('');
                                setGroupMax(next);
                              }}
                              aria-label="Participants maximum"
                              className="w-full text-sm font-semibold text-slate-900 tabular-nums focus:outline-none"
                            />
                          </div>
                        </div>
                        <p className="mt-1 text-[11px] font-medium text-[#2C6289]">
                          Affichage :{' '}
                          {groupModified || !legacyGroupRaw
                            ? formatParticipantsRange(groupMin, groupMax)
                            : `${legacyGroupRaw} (conservé tant que non modifié)`}
                        </p>
                      </div>
                    </div>

                    {/* Villes de départ — sélection multiple */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="block text-xs font-semibold text-slate-700">
                          Villes de départ
                        </label>
                        {selectedDepartureCities.length > 0 && (
                          <span className="text-[11px] font-medium text-[#2C6289]">
                            {selectedDepartureCities.length} ville
                            {selectedDepartureCities.length > 1 ? 's' : ''} sélectionnée
                            {selectedDepartureCities.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {PRESET_DEPARTURE_CITIES.map((city) => {
                          const isSelected = selectedDepartureCities.some(
                            (c) => c.toLowerCase() === city.toLowerCase()
                          );
                          return (
                            <button
                              key={city}
                              type="button"
                              onClick={() => {
                                setSelectedDepartureCities((prev) => {
                                  const exists = prev.some(
                                    (c) => c.toLowerCase() === city.toLowerCase()
                                  );
                                  if (exists) {
                                    return prev.filter(
                                      (c) => c.toLowerCase() !== city.toLowerCase()
                                    );
                                  }
                                  return [...prev, city];
                                });
                              }}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                                isSelected
                                  ? 'bg-[#2C6289] text-white border-[#2C6289] shadow-xs'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#2C6289]/50 hover:bg-[#EDF3F7]/40'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                              <span>{city}</span>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => setShowOtherCityInput((prev) => !prev)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-dashed transition ${
                            showOtherCityInput
                              ? 'bg-[#EDF3F7] text-[#2C6289] border-[#2C6289]'
                              : 'bg-white text-slate-600 border-slate-300 hover:border-[#2C6289] hover:text-[#2C6289]'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Autre ville</span>
                        </button>
                      </div>

                      {showOtherCityInput && (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={otherCityInput}
                            onChange={(e) => setOtherCityInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const clean = otherCityInput.trim();
                                if (!clean) return;
                                setSelectedDepartureCities((prev) =>
                                  prev.some((c) => c.toLowerCase() === clean.toLowerCase())
                                    ? prev
                                    : [...prev, clean]
                                );
                                setOtherCityInput('');
                              }
                            }}
                            placeholder="Saisir le nom d'une autre ville (ex. Tanger)"
                            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const clean = otherCityInput.trim();
                              if (!clean) return;
                              setSelectedDepartureCities((prev) =>
                                prev.some((c) => c.toLowerCase() === clean.toLowerCase())
                                  ? prev
                                  : [...prev, clean]
                              );
                              setOtherCityInput('');
                            }}
                            className="px-3.5 py-2 rounded-xl bg-[#2C6289] text-white text-xs font-semibold hover:bg-[#234f6e] shrink-0"
                          >
                            Ajouter
                          </button>
                        </div>
                      )}

                      {selectedDepartureCities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200/80">
                          {selectedDepartureCities.map((city) => (
                            <span
                              key={city}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-700"
                            >
                              <span>{city}</span>
                              <button
                                type="button"
                                aria-label={`Supprimer ${city}`}
                                onClick={() =>
                                  setSelectedDepartureCities((prev) =>
                                    prev.filter((c) => c.toLowerCase() !== city.toLowerCase())
                                  )
                                }
                                className="text-slate-400 hover:text-red-500 transition-colors"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="p-3.5 rounded-xl border border-[#2C6289]/15 bg-[#F4F7FA]/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span>
                        Les tarifs sont gérés uniquement dans l&apos;onglet{' '}
                        <strong className="text-slate-900">Formules &amp; Départs</strong>. Le prix
                        affiché sur le site provient automatiquement de la formule par défaut.
                      </span>
                      <button
                        type="button"
                        onClick={() => setTab('packages')}
                        className="font-semibold text-[#2C6289] hover:underline whitespace-nowrap"
                      >
                        Configurer les prix →
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                            className="rounded border-slate-300 text-[#2C6289]"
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
                        Description du voyage
                      </label>
                      <textarea
                        rows={5}
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        placeholder="Rédigez librement la description du voyage..."
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm leading-relaxed"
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
                </EditorSectionFrame>

                <EditorSectionFrame
                  id="packages"
                  title="2. Formules & Départs"
                  subtitle="Tarifs en MAD, dates spécifiques ou récurrentes"
                  badge={packages.length}
                  isMobile={isMobile}
                  isTabActive={tab === 'packages'}
                  isOpen={openSections.packages}
                  onToggle={() => toggleMobileSection('packages')}
                  sectionRef={(el) => {
                    sectionRefs.current.packages = el;
                  }}
                >
                  <div className="space-y-6">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display font-bold text-sm text-slate-900">
                            Formules et tarifs (source unique des prix)
                          </h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Le prix de la formule par défaut est automatiquement affiché sur les
                            cartes et sur la page du voyage.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPackages((prev) => [
                              ...prev,
                              {
                                name: '',
                                description: '',
                                price: '',
                                old_price: null,
                                included_services: '',
                                conditions: '',
                                is_default: prev.length === 0,
                                sort_order: prev.length,
                              },
                            ])
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#EDF3F7] text-[#2C6289] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Ajouter une formule</span>
                        </button>
                      </div>

                      {packages.map((pkg, idx) => (
                        <div
                          key={idx}
                          className={`p-4 rounded-xl border space-y-3 transition-colors ${
                            pkg.is_default
                              ? 'border-[#2C6289]/50 bg-[#F4F7FA]/60'
                              : 'border-slate-200 bg-slate-50/40'
                          }`}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Nom de la formule *
                              </label>
                              <input
                                type="text"
                                placeholder="Ex. NORMAL, VIP, PREMIUM, FAMILLE..."
                                value={pkg.name}
                                onChange={(e) => {
                                  const next = [...packages];
                                  next[idx] = { ...next[idx], name: e.target.value };
                                  setPackages(next);
                                }}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Prix (MAD) *
                              </label>
                              <input
                                type="number"
                                min={0}
                                placeholder="À renseigner"
                                value={pkg.price}
                                onChange={(e) => {
                                  const next = [...packages];
                                  next[idx] = {
                                    ...next[idx],
                                    price: e.target.value === '' ? '' : e.target.value,
                                  };
                                  setPackages(next);
                                }}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Ancien prix (optionnel)
                              </label>
                              <input
                                type="number"
                                min={0}
                                placeholder="Ex. 1200"
                                value={pkg.old_price ?? ''}
                                onChange={(e) => {
                                  const next = [...packages];
                                  next[idx] = {
                                    ...next[idx],
                                    old_price: e.target.value === '' ? null : e.target.value,
                                  };
                                  setPackages(next);
                                }}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white tabular-nums"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Description / prestations incluses (optionnel)
                              </label>
                              <input
                                type="text"
                                placeholder="Ex. Transport touristique, hôtel 4*, petits-déjeuners..."
                                value={pkg.description}
                                onChange={(e) => {
                                  const next = [...packages];
                                  next[idx] = { ...next[idx], description: e.target.value };
                                  setPackages(next);
                                }}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Conditions particulières (optionnel)
                              </label>
                              <input
                                type="text"
                                placeholder="Ex. Supplément chambre single..."
                                value={pkg.conditions}
                                onChange={(e) => {
                                  const next = [...packages];
                                  next[idx] = { ...next[idx], conditions: e.target.value };
                                  setPackages(next);
                                }}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Détails des services inclus (optionnel)
                            </label>
                            <textarea
                              rows={2}
                              placeholder="Listez éventuellement les prestations spécifiques à cette formule..."
                              value={pkg.included_services}
                              onChange={(e) => {
                                const next = [...packages];
                                next[idx] = { ...next[idx], included_services: e.target.value };
                                setPackages(next);
                              }}
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-slate-200/60">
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
                              <span className="font-semibold text-slate-800">
                                Formule par défaut
                              </span>
                              {pkg.is_default && (
                                <span className="px-2 py-0.5 rounded bg-[#EDF3F7] text-[#2C6289] text-[10.5px] font-semibold">
                                  Prix affiché sur le site
                                </span>
                              )}
                            </label>
                            <button
                              type="button"
                              disabled={packages.length <= 1}
                              title={
                                packages.length <= 1
                                  ? 'Au moins une formule doit être conservée pour définir le prix du voyage.'
                                  : 'Supprimer cette formule'
                              }
                              onClick={() => {
                                if (packages.length <= 1) return;
                                const remaining = packages.filter((_, pIdx) => pIdx !== idx);
                                setPackages(normalizeSingleDefaultPackage(remaining));
                              }}
                              className={`inline-flex items-center gap-1 ${
                                packages.length <= 1
                                  ? 'text-slate-300 cursor-not-allowed'
                                  : 'text-red-600 hover:underline'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Supprimer</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-4 pt-4 border-t border-slate-100">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <h3 className="font-display font-bold text-sm text-slate-900 inline-flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-[#2C6289]" />
                          <span>Dates de départ disponibles</span>
                        </h3>
                        <div
                          className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 self-start"
                          role="tablist"
                          aria-label="Mode de programmation des départs"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={departureMode === 'specific'}
                            onClick={() => {
                              setDepartureMode('specific');
                              setErrorMsg('');
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              departureMode === 'specific'
                                ? 'bg-white text-[#2C6289] shadow-xs border border-slate-200/80'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Dates spécifiques
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={departureMode === 'recurring'}
                            onClick={() => {
                              setDepartureMode('recurring');
                              setErrorMsg('');
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              departureMode === 'recurring'
                                ? 'bg-white text-[#2C6289] shadow-xs border border-slate-200/80'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Départs récurrents
                          </button>
                        </div>
                      </div>

                      {departureMode === 'specific' ? (
                        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3">
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="date"
                              value={specificDateInput}
                              onChange={(e) => {
                                setSpecificDateInput(e.target.value);
                                setSpecificDateError('');
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddSpecificDate();
                                }
                              }}
                              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                              aria-label="Choisir une date de départ"
                            />
                            <button
                              type="button"
                              onClick={handleAddSpecificDate}
                              className="px-4 py-2 rounded-lg bg-[#2C6289] hover:bg-[#234F6F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Ajouter la date</span>
                            </button>
                          </div>

                          {specificDateError && (
                            <p className="text-xs text-red-600">{specificDateError}</p>
                          )}

                          {specificDates.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Aucune date spécifique ajoutée. Sélectionnez une date dans le calendrier ci-dessus.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              <p className="text-xs font-semibold text-slate-600">
                                {specificDates.length} date{specificDates.length > 1 ? 's' : ''} sélectionnée{specificDates.length > 1 ? 's' : ''}
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {specificDates.map((isoDate) => {
                                  const isPast = isoDate < todayIso;
                                  return (
                                    <span
                                      key={isoDate}
                                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold tabular-nums ${
                                        isPast
                                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                                          : 'bg-white border-slate-200 text-slate-800'
                                      }`}
                                      title={isPast ? 'Date passée (masquée sur le site public)' : undefined}
                                    >
                                      <span>{formatDateFr(isoDate)}</span>
                                      {isPast && (
                                        <span className="text-[10px] font-medium text-amber-700">
                                          (passée)
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSpecificDates((prev) => prev.filter((d) => d !== isoDate))
                                        }
                                        className="p-0.5 text-slate-400 hover:text-red-600 rounded"
                                        aria-label={`Supprimer la date ${formatDateFr(isoDate)}`}
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {legacyUndatedDepartures.length > 0 && (
                            <div className="pt-2 border-t border-slate-200/80 space-y-2">
                              <p className="text-[11px] font-medium text-slate-500">
                                Libellé(s) existant(s) conservé(s) :
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {legacyUndatedDepartures.map((dep, idx) => (
                                  <span
                                    key={`${dep.label}-${idx}`}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EDF3F7] border border-sky-200/80 text-xs font-medium text-[#2C6289]"
                                  >
                                    <span>{dep.label}</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setLegacyUndatedDepartures((prev) =>
                                          prev.filter((_, i) => i !== idx)
                                        )
                                      }
                                      className="p-0.5 text-[#2C6289]/70 hover:text-red-600 rounded"
                                      aria-label={`Supprimer ${dep.label}`}
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-4">
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-slate-700">
                              Jours de départ chaque semaine
                            </p>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {WEEKDAY_OPTIONS.map((opt) => {
                                const checked = recurrenceDays.includes(opt.value);
                                return (
                                  <label
                                    key={opt.value}
                                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                                      checked
                                        ? 'bg-[#EDF3F7] border-[#2C6289] text-[#2C6289]'
                                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleRecurrenceDay(opt.value)}
                                      className="rounded border-slate-300 text-[#2C6289]"
                                    />
                                    <span>{opt.label}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Date de début de récurrence
                              </label>
                              <input
                                type="date"
                                value={recurrenceStart}
                                onChange={(e) => setRecurrenceStart(e.target.value)}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Date de fin de récurrence
                              </label>
                              <input
                                type="date"
                                value={recurrenceEnd}
                                min={recurrenceStart || undefined}
                                onChange={(e) => setRecurrenceEnd(e.target.value)}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                              />
                            </div>
                          </div>

                          {recurrenceStart && recurrenceEnd && recurrenceStart > recurrenceEnd ? (
                            <p className="text-xs text-red-600">
                              La date de début doit être antérieure ou égale à la date de fin.
                            </p>
                          ) : recurringPreview.dates.length > 0 ? (
                            <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-slate-800">
                                  {recurrenceSummary} · du {formatDateFr(recurrenceStart)} au {formatDateFr(recurrenceEnd)}
                                </span>
                                <span className="font-bold text-[#2C6289] tabular-nums">
                                  {recurringPreview.dates.length} date{recurringPreview.dates.length > 1 ? 's' : ''} générée{recurringPreview.dates.length > 1 ? 's' : ''}
                                </span>
                              </div>
                              {recurringPreview.truncated && (
                                <p className="text-[11px] text-amber-700">
                                  Période étendue : les {MAX_RECURRING_DEPARTURES} premières dates (sur {recurringPreview.totalMatches}) seront enregistrées.
                                </p>
                              )}
                              <div className="flex flex-wrap gap-1.5">
                                {recurringPreview.dates.slice(0, 6).map((isoDate) => (
                                  <span
                                    key={isoDate}
                                    className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-[11px] font-medium text-slate-700 tabular-nums"
                                  >
                                    {formatDateFr(isoDate)}
                                  </span>
                                ))}
                                {recurringPreview.dates.length > 7 && (
                                  <span className="px-1.5 py-0.5 text-[11px] text-slate-400">
                                    ...
                                  </span>
                                )}
                                {recurringPreview.dates.length > 6 && (
                                  <span className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-[11px] font-medium text-slate-700 tabular-nums">
                                    {formatDateFr(recurringPreview.dates[recurringPreview.dates.length - 1])}
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">
                              Sélectionnez au moins un jour ainsi qu&apos;une période pour générer automatiquement les dates de départ.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </EditorSectionFrame>

                <EditorSectionFrame
                  id="gallery"
                  title="3. Galerie photos"
                  subtitle="Import WebP multi-tailles, ordre et image principale"
                  badge={images.length}
                  isMobile={isMobile}
                  isTabActive={tab === 'gallery'}
                  isOpen={openSections.gallery}
                  onToggle={() => toggleMobileSection('gallery')}
                  sectionRef={(el) => {
                    sectionRefs.current.gallery = el;
                  }}
                >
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
                      <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0">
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
                              img.is_primary ? 'border-[#2C6289] ring-2 ring-[#2C6289]/20' : 'border-slate-200'
                            }`}
                          >
                            <div className="aspect-video bg-slate-100 relative">
                              <SafeImage
                                src={img.url_card || img.url_large}
                                alt={img.alt_text || 'Aperçu'}
                                className="w-full h-full object-cover"
                              />
                              {img.is_primary && (
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#2C6289] text-white text-[10px] font-bold">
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
                                  className="inline-flex items-center gap-1 text-[#2C6289] font-semibold hover:underline"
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
                </EditorSectionFrame>

                <EditorSectionFrame
                  id="program"
                  title="4. Programme & Services"
                  subtitle="Déroulé, points forts, inclus/non inclus et annulation"
                  isMobile={isMobile}
                  isTabActive={tab === 'program'}
                  isOpen={openSections.program}
                  onToggle={() => toggleMobileSection('program')}
                  sectionRef={(el) => {
                    sectionRefs.current.program = el;
                  }}
                >
                  <div className="space-y-6">
                    {!programColumnReady && (
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div className="space-y-0.5 leading-relaxed">
                          <p className="font-bold">Migration SQL requise dans Supabase</p>
                          <p>
                            La colonne <code>program_text</code> est absente de la table{' '}
                            <code>trips</code>. Exécutez{' '}
                            <code>supabase/migrations/011_trip_program_text.sql</code> dans
                            l&apos;éditeur SQL Supabase afin que le programme libre puisse être
                            enregistré et affiché.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Programme du voyage (texte libre complet) */}
                    <div className="space-y-2">
                      <label className="block font-display font-bold text-sm text-slate-900">
                        Programme du voyage
                      </label>
                      {legacyProgramConverted && (
                        <p className="text-[11.5px] text-slate-500">
                          Le programme existant a été repris depuis l&apos;ancien format jour par
                          jour. Vérifiez-le et cliquez sur Enregistrer pour sauvegarder cette
                          version.
                        </p>
                      )}
                      <textarea
                        rows={10}
                        value={form.program_text}
                        onChange={(e) => setForm({ ...form, program_text: e.target.value })}
                        placeholder={
                          'Vendredi :\nDépart de Casablanca à 18h00...\n\nSamedi :\nArrivée à destination, petit-déjeuner, visites...\n\nDimanche :\nActivités, déjeuner et retour...'
                        }
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm leading-relaxed whitespace-pre-wrap"
                      />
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

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="block text-xs font-semibold text-slate-700">
                          Politique d&apos;annulation du voyage
                        </label>
                        {form.cancellation_policy.trim() !== DEFAULT_CANCELLATION_POLICY && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm({ ...form, cancellation_policy: DEFAULT_CANCELLATION_POLICY })
                            }
                            className="text-[11px] font-semibold text-[#2C6289] hover:underline"
                          >
                            Appliquer la politique standard
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={6}
                        value={form.cancellation_policy}
                        onChange={(e) => setForm({ ...form, cancellation_policy: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs leading-relaxed"
                      />
                    </div>
                  </div>
                </EditorSectionFrame>

                <EditorSectionFrame
                  id="blocks"
                  title="5. Blocs de contenu"
                  subtitle="Sections complémentaires structurées sans code"
                  badge={sections.length}
                  isMobile={isMobile}
                  isTabActive={tab === 'blocks'}
                  isOpen={openSections.blocks}
                  onToggle={() => toggleMobileSection('blocks')}
                  sectionRef={(el) => {
                    sectionRefs.current.blocks = el;
                  }}
                >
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
                            className="px-3 py-1.5 rounded-lg bg-[#EDF3F7] text-[#2C6289] text-xs font-semibold inline-flex items-center gap-1"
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
                          <span className="text-xs font-bold uppercase text-[#2C6289]">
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
                </EditorSectionFrame>
              </>
            )}
          </div>

          {isMobile ? (
            <div className="px-3.5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200/90 bg-white shadow-[0_-6px_20px_rgba(15,23,42,0.06)] space-y-2 shrink-0">
              {errorMsg && (
                <p className="text-xs text-red-600 font-medium leading-snug bg-red-50 border border-red-200/80 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}
              <div className="grid grid-cols-[auto_1fr] gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] px-4 rounded-xl border border-slate-200 bg-white active:bg-slate-50 text-sm font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[46px] px-5 rounded-xl bg-[#2C6289] active:bg-[#234F6F] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </div>
          ) : (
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
                  className="px-5 py-2 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Enregistrement...' : 'Enregistrer le voyage'}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
