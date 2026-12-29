import { useEffect, useRef, useState } from 'react';
import { Camera, Instagram, Loader2, Trash2, Upload, X } from 'lucide-react';
import { TeamMemberAvatar } from '../TeamMemberModal';
import type { TeamMember } from '../../types/travel';
import type { ShowAdminToastFn } from './AdminToast';

export interface TeamMemberFormPayload {
  name: string;
  role: string;
  bio: string;
  full_bio: string;
  photo_url: string;
  instagram_url: string;
  sort_order: number;
  is_active: boolean;
}

interface TeamMemberEditorModalProps {
  isOpen: boolean;
  member: TeamMember | null;
  defaultSortOrder: number;
  onClose: () => void;
  onUploadPhoto: (file: File) => Promise<string | null>;
  onSave: (payload: TeamMemberFormPayload, memberId: number | null) => Promise<boolean>;
  onNotify?: ShowAdminToastFn;
}

export function TeamMemberEditorModal({
  isOpen,
  member,
  defaultSortOrder,
  onClose,
  onUploadPhoto,
  onSave,
  onNotify,
}: TeamMemberEditorModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [bio, setBio] = useState('');
  const [fullBio, setFullBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [sortOrder, setSortOrder] = useState(defaultSortOrder);
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (member) {
      setName(member.name || '');
      setRole(member.role || '');
      setBio(member.bio || '');
      setFullBio(member.full_bio || '');
      setPhotoUrl(member.photo_url || '');
      setInstagramUrl(member.instagram_url || '');
      setSortOrder(Number.isFinite(Number(member.sort_order)) ? Number(member.sort_order) : 0);
      setIsActive(member.is_active !== false);
    } else {
      setName('');
      setRole('');
      setBio('');
      setFullBio('');
      setPhotoUrl('');
      setInstagramUrl('');
      setSortOrder(defaultSortOrder);
      setIsActive(true);
    }
    setError('');
    setUploading(false);
    setSaving(false);
  }, [isOpen, member, defaultSortOrder]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !uploading) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, saving, uploading]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setUploading(true);
    const hadPreviousPhoto = Boolean(photoUrl);
    try {
      const uploadedUrl = await onUploadPhoto(file);
      if (uploadedUrl) {
        setPhotoUrl(uploadedUrl);
        onNotify?.(
          hadPreviousPhoto
            ? 'Photo remplacée — pensez à enregistrer le membre.'
            : 'Photo importée — pensez à enregistrer le membre.',
          'success'
        );
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanRole = role.trim();
    const cleanInstagram = instagramUrl.trim();

    if (!cleanName || !cleanRole) {
      const msg = 'Le nom complet et la fonction du membre sont obligatoires.';
      setError(msg);
      onNotify?.(msg, 'error');
      return;
    }

    if (cleanInstagram && !/^https?:\/\//i.test(cleanInstagram)) {
      const msg = "L'URL Instagram doit commencer par https:// ou http://.";
      setError(msg);
      onNotify?.(msg, 'error');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const ok = await onSave(
        {
          name: cleanName,
          role: cleanRole,
          bio: bio.trim(),
          full_bio: fullBio.trim(),
          photo_url: photoUrl.trim(),
          instagram_url: cleanInstagram,
          sort_order: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
          is_active: isActive,
        },
        member ? member.id : null
      );
      if (ok) {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-editor-modal-title"
      onClick={() => {
        if (!saving && !uploading) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h3
              id="team-editor-modal-title"
              className="font-display font-bold text-base text-slate-900"
            >
              {member ? `Modifier « ${member.name} »` : 'Ajouter un membre de l’équipe'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Les modifications sont affichées automatiquement sur la page d&apos;accueil.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || uploading}
            aria-label="Fermer"
            className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Photo de profil + aperçu circulaire */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="relative shrink-0 self-start sm:self-center">
              <TeamMemberAvatar
                member={{
                  id: member?.id ?? defaultSortOrder,
                  name: name || 'Smart Orga',
                  photo_url: photoUrl,
                }}
                sizeClass="w-20 h-20"
                textClass="text-xl"
                className="ring-2 ring-white shadow-sm"
              />
              {uploading && (
                <div className="absolute inset-0 rounded-full bg-slate-900/50 flex items-center justify-center text-white">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              )}
            </div>

            <div className="space-y-2 flex-1 min-w-0">
              <div>
                <p className="text-sm font-semibold text-slate-900">Photo de profil</p>
                <p className="text-xs text-slate-500">
                  JPG, PNG, WebP ou AVIF. Sans photo, un avatar circulaire coloré avec les initiales
                  est affiché automatiquement.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading || saving}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-[#2C6289] hover:bg-[#234F6F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  {photoUrl ? (
                    <>
                      <Camera className="w-3.5 h-3.5" />
                      <span>{uploading ? 'Téléversement...' : 'Remplacer la photo'}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploading ? 'Téléversement...' : 'Téléverser une photo'}</span>
                    </>
                  )}
                </button>
                {photoUrl && (
                  <button
                    type="button"
                    disabled={uploading || saving}
                    onClick={() => setPhotoUrl('')}
                    className="px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Retirer la photo</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Nom complet *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex : Wissal Belachqer"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Fonction / Rôle *</label>
              <input
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Ex : Animatrice & Accompagnement Voyageurs"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Courte description (affichée sur la carte)
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Résumé court en 1 à 2 phrases affiché sur la liste d'équipe."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Description complète (affichée dans la fenêtre popup)
            </label>
            <textarea
              rows={4}
              value={fullBio}
              onChange={(e) => setFullBio(e.target.value)}
              placeholder="Présentation détaillée affichée lorsqu'un visiteur clique sur la carte. Si vide, la courte description sera utilisée."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                <Instagram className="w-3.5 h-3.5 text-pink-500" />
                <span>URL du profil Instagram</span>
              </label>
              <input
                type="url"
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
                placeholder="https://instagram.com/nom_utilisateur"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Ordre d&apos;affichage</label>
              <input
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2C6289]/25 focus:border-[#2C6289]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded accent-[#2C6289]"
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">Membre actif (visible)</p>
              <p className="text-xs text-slate-500">
                Décochez pour masquer temporairement ce membre du site public sans le supprimer.
              </p>
            </div>
          </label>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={saving || uploading}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-5 py-2 rounded-xl bg-[#2C6289] hover:bg-[#234F6F] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{member ? 'Enregistrer les modifications' : 'Ajouter le membre'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
