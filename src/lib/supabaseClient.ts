import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabasePublishableKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  '';

export const isFrontendSupabaseEnabled = Boolean(supabaseUrl && supabasePublishableKey);
export const isReadOnlyPreview =
  (import.meta.env.VITE_READ_ONLY_PREVIEW as string | undefined)?.trim().toLowerCase() === 'true';
export const isStagingAppEnv =
  (import.meta.env.VITE_APP_ENV as string | undefined)?.trim().toLowerCase() === 'staging';
export const isAiStudioPreviewHost =
  typeof window !== 'undefined' && /^(ais-dev-|ais-pre-)/i.test(window.location.hostname);

let client: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isFrontendSupabaseEnabled) return null;
  if (!client) {
    client = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: !isReadOnlyPreview,
        autoRefreshToken: !isReadOnlyPreview,
        detectSessionInUrl: !isReadOnlyPreview,
      },
    });
  }
  return client;
}
