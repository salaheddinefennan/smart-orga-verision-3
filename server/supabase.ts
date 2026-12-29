import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let adminClient: SupabaseClient | null = null;
let publicClient: SupabaseClient | null = null;

export function getSupabaseUrl(): string {
  return (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
}

export function getSupabaseAnonKey(): string {
  return (
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
}

export function getSupabaseServiceRoleKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

export function getStorageBucketName(): string {
  return (process.env.SUPABASE_STORAGE_BUCKET || 'al-tougha-media').trim() || 'al-tougha-media';
}

export function isSupabaseDbConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseServiceRoleKey());
}

export function isSupabaseAuthConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey() && getSupabaseServiceRoleKey());
}

export type StagingWarningCode =
  | 'read_only_flag'
  | 'production_ref_detected'
  | 'url_mismatch'
  | 'missing_staging_env'
  | 'missing_server_config'
  | null;

export interface RuntimeSafetyStatus {
  appEnv: 'staging' | 'production';
  isPreviewEnvironment: boolean;
  readOnly: boolean;
  supabaseDbConfigured: boolean;
  supabaseAuthConfigured: boolean;
  stagingReady: boolean;
  stagingMissing: string[];
  stagingWarning: StagingWarningCode;
  blockMessage: string;
}

export function extractSupabaseProjectRef(rawUrlOrRef: string): string | null {
  const value = rawUrlOrRef.trim().toLowerCase();
  if (!value) return null;
  if (/^[a-z0-9]{12,32}$/.test(value)) {
    return value;
  }
  try {
    const parsed = new URL(value);
    const match = parsed.hostname.match(/^([a-z0-9-]+)\.supabase\.(?:co|in|red)$/i);
    return match ? match[1].toLowerCase() : null;
  } catch {
    return null;
  }
}

export function getRuntimeSafetyStatus(): RuntimeSafetyStatus {
  const rawAppEnv = (process.env.APP_ENV || process.env.VITE_APP_ENV || '').trim().toLowerCase();
  const isStagingEnv = rawAppEnv === 'staging';
  const isReadOnlyFlag =
    (process.env.READ_ONLY_PREVIEW || process.env.VITE_READ_ONLY_PREVIEW || '')
      .trim()
      .toLowerCase() === 'true';

  let isAiStudioHost = false;
  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl) {
    try {
      const host = new URL(appUrl).hostname.toLowerCase();
      isAiStudioHost = host.startsWith('ais-dev-') || host.startsWith('ais-pre-');
    } catch {
      isAiStudioHost = false;
    }
  }

  const isPreviewEnvironment = isStagingEnv || isReadOnlyFlag || isAiStudioHost;
  const supabaseDbConfigured = isSupabaseDbConfigured();
  const supabaseAuthConfigured = isSupabaseAuthConfigured();

  // En production (hors AI Studio Preview et hors APP_ENV=staging),
  // conserver strictement le comportement existant.
  if (!isPreviewEnvironment) {
    return {
      appEnv: 'production',
      isPreviewEnvironment: false,
      readOnly: false,
      supabaseDbConfigured,
      supabaseAuthConfigured,
      stagingReady: false,
      stagingMissing: [],
      stagingWarning: null,
      blockMessage: '',
    };
  }

  const stagingMissing: string[] = [];
  if (!isStagingEnv) {
    stagingMissing.push('APP_ENV=staging (et VITE_APP_ENV=staging)');
  }
  if (isReadOnlyFlag) {
    stagingMissing.push('VITE_READ_ONLY_PREVIEW=false');
  }
  if (!getSupabaseUrl()) {
    stagingMissing.push('SUPABASE_URL (projet STAGING)');
  }
  if (!getSupabaseAnonKey()) {
    stagingMissing.push('SUPABASE_ANON_KEY ou SUPABASE_PUBLISHABLE_KEY (projet STAGING)');
  }
  if (!getSupabaseServiceRoleKey()) {
    stagingMissing.push('SUPABASE_SERVICE_ROLE_KEY (projet STAGING)');
  }

  const serverRef = extractSupabaseProjectRef((process.env.SUPABASE_URL || '').trim());
  const frontendRef = extractSupabaseProjectRef((process.env.VITE_SUPABASE_URL || '').trim());
  const activeRef = serverRef || frontendRef;
  const prodRef = extractSupabaseProjectRef(
    (process.env.PROD_SUPABASE_PROJECT_REF || process.env.PROD_SUPABASE_URL || '').trim()
  );

  let stagingWarning: StagingWarningCode = null;
  let blockMessage = '';

  if (isStagingEnv && prodRef && activeRef && prodRef === activeRef) {
    stagingWarning = 'production_ref_detected';
    blockMessage =
      "Accès bloqué : l'URL Supabase configurée correspond au projet de production. Veuillez utiliser un projet STAGING distinct.";
  } else if (serverRef && frontendRef && serverRef !== frontendRef) {
    stagingWarning = 'url_mismatch';
    blockMessage =
      'Accès bloqué : SUPABASE_URL (serveur) et VITE_SUPABASE_URL (frontend) ne pointent pas vers le même projet.';
  } else if (isReadOnlyFlag) {
    stagingWarning = 'read_only_flag';
    blockMessage =
      "Mode aperçu en lecture seule : les modifications sont désactivées tant que l'environnement STAGING n'est pas configuré.";
  } else if (!isStagingEnv) {
    stagingWarning = 'missing_staging_env';
    blockMessage =
      'Mode aperçu protégé : APP_ENV=staging est requis pour autoriser les modifications dans AI Studio Preview.';
  } else if (!supabaseAuthConfigured) {
    stagingWarning = 'missing_server_config';
    blockMessage =
      'Configuration Supabase STAGING incomplète côté serveur : les écritures et le Dashboard restent verrouillés (aucun repli SQLite autorisé).';
  }

  const stagingReady =
    isStagingEnv && !isReadOnlyFlag && supabaseAuthConfigured && stagingWarning === null;

  return {
    appEnv: isStagingEnv ? 'staging' : 'production',
    isPreviewEnvironment: true,
    readOnly: !stagingReady,
    supabaseDbConfigured,
    supabaseAuthConfigured,
    stagingReady,
    stagingMissing,
    stagingWarning,
    blockMessage,
  };
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseDbConfigured()) return null;
  if (!adminClient) {
    adminClient = createClient(getSupabaseUrl(), getSupabaseServiceRoleKey(), {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return adminClient;
}

export function getSupabasePublic(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  if (!url || !anonKey) return null;
  if (!publicClient) {
    publicClient = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return publicClient;
}
