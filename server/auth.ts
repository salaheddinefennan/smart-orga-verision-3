import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';
import {
  getRuntimeSafetyStatus,
  getSupabaseAdmin,
  getSupabasePublic,
  isSupabaseAuthConfigured,
} from './supabase.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function getAuthConfigStatus(): {
  mode: 'supabase' | 'local';
  needsSetup: boolean;
  envConfigured: boolean;
} {
  if (isSupabaseAuthConfigured()) {
    return {
      mode: 'supabase',
      needsSetup: false,
      envConfigured: true,
    };
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';
  if (envPasscode.length > 0) {
    return { mode: 'local', needsSetup: false, envConfigured: true };
  }
  const row = db.prepare('SELECT password_hash FROM admin_credentials WHERE id = 1').get() as
    | { password_hash: string }
    | undefined;
  return {
    mode: 'local',
    needsSetup: !row,
    envConfigured: false,
  };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';
  if (envPasscode.length > 0) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPasscode);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const row = db.prepare('SELECT password_hash FROM admin_credentials WHERE id = 1').get() as
    | { password_hash: string }
    | undefined;
  if (!row) return false;
  return verifyPassword(passcode, row.password_hash);
}

export function claimInitialAdminPassword(passcode: string): boolean {
  const status = getAuthConfigStatus();
  if (status.mode === 'supabase' || !status.needsSetup) {
    return false;
  }
  const hash = hashPassword(passcode);
  const result = db
    .prepare('INSERT OR IGNORE INTO admin_credentials (id, password_hash) VALUES (1, ?)')
    .run(hash);
  return result.changes > 0;
}

interface TokenPayload {
  role: 'admin';
  iat: number;
  exp: number;
}

export function createAdminToken(): string {
  const now = Date.now();
  const payload: TokenPayload = {
    role: 'admin',
    iat: now,
    exp: now + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyLocalAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export interface VerifiedAdminInfo {
  ok: boolean;
  email?: string;
  userId?: string;
  reason?: string;
}

export async function verifyAdminToken(token: string): Promise<VerifiedAdminInfo> {
  if (!token) return { ok: false, reason: 'Jeton manquant.' };

  const safety = getRuntimeSafetyStatus();
  if (safety.isPreviewEnvironment && safety.readOnly) {
    return {
      ok: false,
      reason: safety.blockMessage || 'Aperçu en lecture seule : accès administrateur verrouillé.',
    };
  }

  if (isSupabaseAuthConfigured()) {
    const supabasePub = getSupabasePublic();
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabasePub || !supabaseAdmin) {
      return { ok: false, reason: 'Configuration Supabase Auth incomplète.' };
    }
    try {
      const { data: userData, error: userError } = await supabasePub.auth.getUser(token);
      if (userError || !userData?.user) {
        return { ok: false, reason: 'Session Supabase expirée ou invalide.' };
      }

      const { data: profile, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('role, email')
        .eq('id', userData.user.id)
        .maybeSingle();

      if (profileError || !profile || profile.role !== 'admin') {
        return { ok: false, reason: 'Ce compte ne dispose pas des droits administrateur.' };
      }

      return {
        ok: true,
        userId: userData.user.id,
        email: profile.email || userData.user.email || '',
      };
    } catch {
      return { ok: false, reason: 'Erreur lors de la vérification de la session.' };
    }
  }

  const ok = verifyLocalAdminToken(token);
  return ok ? { ok: true } : { ok: false, reason: 'Session expirée ou jeton invalide.' };
}

export function requireWritableEnvironment(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  const safety = getRuntimeSafetyStatus();
  if (safety.readOnly) {
    res.status(403).json({
      error:
        safety.blockMessage ||
        'Aperçu en lecture seule : les modifications sont désactivées.',
      code: 'READ_ONLY_OR_STAGING_INCOMPLETE',
      stagingWarning: safety.stagingWarning,
      stagingMissing: safety.stagingMissing,
    });
    return;
  }
  next();
}

export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentification administrateur requise.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const check = await verifyAdminToken(token);
  if (!check.ok) {
    res.status(401).json({ error: check.reason || 'Session expirée ou jeton invalide.' });
    return;
  }
  next();
}
