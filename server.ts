import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import express, {type NextFunction, type Request, type Response} from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// --- WhatsApp 1-Tap Login Session Store (in-memory, short-lived, single-use) ---

type WhatsAppSessionStatus = 'pending' | 'verified';

interface WhatsAppAuthSession {
  sessionId: string;
  pollToken: string;
  code: string;
  status: WhatsAppSessionStatus;
  verifiedPhone10: string | null;
  createdAt: number;
  expiresAt: number;
}

const SESSION_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ACTIVE_SESSIONS = 2000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const CUSTOMER_COOKIE_NAME = 'sbb_session';
const CUSTOMER_COOKIE_TTL_SEC = 30 * 24 * 60 * 60; // 30 days
const MAX_VERIFIED_PHONES_PER_COOKIE = 5;
const FALLBACK_SESSION_KEY = crypto.randomBytes(32);

// Strict allowlist for packaged Capacitor Android app origins (never wildcard '*')
const ALLOWED_CAPACITOR_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

function getAllowedCapacitorOrigin(req: Request): string | null {
  const rawOrigin = req.headers.origin;
  if (typeof rawOrigin !== 'string') return null;
  const normalized = rawOrigin.trim().toLowerCase();
  return ALLOWED_CAPACITOR_ORIGINS.has(normalized) ? normalized : null;
}

function isCapacitorNativeRequest(req: Request): boolean {
  const origin = getAllowedCapacitorOrigin(req);
  const platformHeader = req.headers['x-sbb-platform'];
  return (
    origin !== null &&
    typeof platformHeader === 'string' &&
    platformHeader.trim().toLowerCase() === 'capacitor-android'
  );
}

const sessionsById = new Map<string, WhatsAppAuthSession>();
const sessionIdByCode = new Map<string, string>();

type WebhookOutcome =
  | 'none'
  | 'verified'
  | 'no_matching_session'
  | 'invalid_signature'
  | 'ignored_event';

const webhookHealth: {
  totalWebhookPosts: number;
  lastWebhookAt: string | null;
  lastOutcome: WebhookOutcome;
} = {
  totalWebhookPosts: 0,
  lastWebhookAt: null,
  lastOutcome: 'none',
};

// Simple sliding-window IP rate limiter
interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(bucketKey);
  if (!existing || now >= existing.resetAt) {
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) {
        if (now >= v.resetAt) rateBuckets.delete(k);
      }
    }
    rateBuckets.set(bucketKey, {count: 1, resetAt: now + windowMs});
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function normalizeDigits(raw: string | undefined | null): string {
  return (raw || '').replace(/\D/g, '');
}

function normalizeIndianPhone10(raw: string | undefined | null): string {
  const digits = normalizeDigits(raw);
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateLoginCode(): string {
  const bytes = crypto.randomBytes(8);
  let suffix = '';
  for (let i = 0; i < 8; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `SBB-${suffix}`;
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [id, sess] of sessionsById) {
    if (now >= sess.expiresAt) {
      sessionsById.delete(id);
      if (sessionIdByCode.get(sess.code) === id) {
        sessionIdByCode.delete(sess.code);
      }
    }
  }
  if (sessionsById.size > MAX_ACTIVE_SESSIONS) {
    const sorted = Array.from(sessionsById.values()).sort(
      (a, b) => a.createdAt - b.createdAt
    );
    const excess = sessionsById.size - MAX_ACTIVE_SESSIONS;
    for (let i = 0; i < excess; i += 1) {
      const oldest = sorted[i];
      sessionsById.delete(oldest.sessionId);
      if (sessionIdByCode.get(oldest.code) === oldest.sessionId) {
        sessionIdByCode.delete(oldest.code);
      }
    }
  }
}

setInterval(pruneExpiredSessions, 60_000).unref();

function cleanEnvSecret(raw: string | undefined): string {
  return (raw || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
}

// --- Server-Only Supabase Admin Client (Service Role Key) ---

const DEFAULT_SUPABASE_URL = 'https://mbqpzzjwlytrxxcpbtcx.supabase.co';
let cachedAdminClient: SupabaseClient | null = null;
let cachedAdminKeySig = '';

function getServerSupabaseConfig() {
  const url =
    cleanEnvSecret(process.env.SUPABASE_URL) ||
    cleanEnvSecret(process.env.VITE_SUPABASE_URL) ||
    DEFAULT_SUPABASE_URL;
  const serviceRoleKey = cleanEnvSecret(process.env.SUPABASE_SERVICE_ROLE_KEY);
  return {
    url,
    serviceRoleKey,
    configured: Boolean(url && serviceRoleKey),
  };
}

function getServerSupabase(): SupabaseClient | null {
  const cfg = getServerSupabaseConfig();
  if (!cfg.configured) return null;
  const sig = `${cfg.url}|${cfg.serviceRoleKey.length}|${cfg.serviceRoleKey.slice(-6)}`;
  if (!cachedAdminClient || cachedAdminKeySig !== sig) {
    cachedAdminClient = createClient(cfg.url, cfg.serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedAdminKeySig = sig;
  }
  return cachedAdminClient;
}

// --- HMAC-Signed HttpOnly Customer Session Cookie ---

interface CustomerSessionPayload {
  v: 1;
  phones: string[];
  demo?: boolean;
  iat: number;
  exp: number;
}

function getSessionSigningKey(): Buffer {
  const explicitSecret = cleanEnvSecret(process.env.SESSION_SECRET);
  if (explicitSecret.length >= 16) {
    return crypto
      .createHmac('sha256', 'sbb-session-key-v1')
      .update(explicitSecret)
      .digest();
  }
  const dbSecret = cleanEnvSecret(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (dbSecret.length >= 16) {
    return crypto
      .createHmac('sha256', 'sbb-session-key-db-v1')
      .update(dbSecret)
      .digest();
  }
  return FALLBACK_SESSION_KEY;
}

function signCustomerSessionToken(
  phones: string[],
  options?: {demo?: boolean}
): string {
  const uniquePhones: string[] = [];
  for (const raw of phones) {
    const clean = normalizeIndianPhone10(raw);
    if (/^\d{10}$/.test(clean) && !uniquePhones.includes(clean)) {
      uniquePhones.push(clean);
      if (uniquePhones.length >= MAX_VERIFIED_PHONES_PER_COOKIE) break;
    }
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: CustomerSessionPayload = {
    v: 1,
    phones: uniquePhones,
    ...(options?.demo ? {demo: true} : {}),
    iat: nowSec,
    exp: nowSec + CUSTOMER_COOKIE_TTL_SEC,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const sigB64 = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

function verifyCustomerSessionToken(
  token: string
): CustomerSessionPayload | null {
  if (!token || token.length > 2048) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx !== token.lastIndexOf('.')) return null;

  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(payloadB64)
    .digest('base64url');
  if (!safeEqualStrings(sigB64, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as Partial<CustomerSessionPayload>;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      decoded.v !== 1 ||
      typeof decoded.exp !== 'number' ||
      typeof decoded.iat !== 'number' ||
      decoded.exp <= nowSec ||
      !Array.isArray(decoded.phones) ||
      decoded.phones.length === 0 ||
      decoded.phones.length > MAX_VERIFIED_PHONES_PER_COOKIE
    ) {
      return null;
    }
    const validPhones = decoded.phones.filter(
      (p): p is string => typeof p === 'string' && /^\d{10}$/.test(p)
    );
    if (validPhones.length === 0) return null;
    return {
      v: 1,
      phones: validPhones,
      demo: decoded.demo === true,
      iat: decoded.iat,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

function parseCookieHeader(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  const parts = header.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      result[key] = val;
    }
  }
  return result;
}

function readCustomerSession(req: Request): CustomerSessionPayload | null {
  // 1. Primary web/PWA path: HttpOnly signed session cookie
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[CUSTOMER_COOKIE_NAME];
  if (cookieToken) {
    const verified = verifyCustomerSessionToken(cookieToken);
    if (verified) return verified;
  }

  // 2. Packaged Capacitor Android path: signed session token via X-SBB-Session or Authorization: Bearer
  const customHeader = req.headers['x-sbb-session'];
  if (typeof customHeader === 'string' && customHeader.includes('.')) {
    const verified = verifyCustomerSessionToken(customHeader.trim());
    if (verified) return verified;
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string') {
    const match = /^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(
      authHeader.trim()
    );
    if (match) {
      const verified = verifyCustomerSessionToken(match[1]);
      if (verified) return verified;
    }
  }

  return null;
}

function setCustomerSessionCookie(
  res: Response,
  phones: string[],
  options?: {demo?: boolean}
): string {
  const token = signCustomerSessionToken(phones, options);
  res.append(
    'Set-Cookie',
    `${CUSTOMER_COOKIE_NAME}=${token}; Path=/; Max-Age=${CUSTOMER_COOKIE_TTL_SEC}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
  return token;
}

function clearCustomerSessionCookie(res: Response): void {
  res.append(
    'Set-Cookie',
    `${CUSTOMER_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function verifyCsrfForCookieMutation(req: Request): boolean {
  const xrw = req.headers['x-requested-with'];
  if (typeof xrw !== 'string' || xrw.trim().toLowerCase() !== 'sbb-app') {
    return false;
  }

  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.trim()) {
    if (getAllowedCapacitorOrigin(req) !== null) {
      return true;
    }
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const rawFwdHost = req.headers['x-forwarded-host'];
      const fwdHost =
        typeof rawFwdHost === 'string'
          ? rawFwdHost.split(',')[0].trim().toLowerCase()
          : '';
      const host = String(req.headers.host || '').trim().toLowerCase();
      if (originHost !== fwdHost && originHost !== host) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

interface CustomerRow {
  id: number;
  phone: string | null;
  [key: string]: unknown;
}

async function queryCustomersByPhone10(
  sb: SupabaseClient,
  phone10: string
): Promise<CustomerRow[]> {
  if (!/^\d{10}$/.test(phone10)) return [];
  const first5 = phone10.slice(0, 5);
  const last5 = phone10.slice(5);

  const {data, error} = await sb
    .from('customers')
    .select('*')
    .or(`phone.ilike.%${phone10}%,phone.ilike.%${first5}%${last5}%`);

  if (error) {
    throw error;
  }
  const rows = (data as CustomerRow[]) || [];
  return rows.filter((c) => normalizeIndianPhone10(c.phone) === phone10);
}

function getWhatsAppConfig() {
  const rawBotDigits = normalizeDigits(process.env.WHATSAPP_BOT_NUMBER);
  const botNumber = /^[6-9]\d{9}$/.test(rawBotDigits)
    ? `91${rawBotDigits}`
    : rawBotDigits;
  const verifyToken = cleanEnvSecret(process.env.WHATSAPP_VERIFY_TOKEN);
  const appSecret = cleanEnvSecret(process.env.WHATSAPP_APP_SECRET);
  const accessToken = cleanEnvSecret(process.env.WHATSAPP_ACCESS_TOKEN);
  const phoneNumberId = normalizeDigits(process.env.WHATSAPP_PHONE_NUMBER_ID);
  const dbCfg = getServerSupabaseConfig();

  const missingKeys: string[] = [];
  if (botNumber.length < 10) missingKeys.push('WHATSAPP_BOT_NUMBER');
  if (!verifyToken) missingKeys.push('WHATSAPP_VERIFY_TOKEN');
  if (!appSecret) missingKeys.push('WHATSAPP_APP_SECRET');
  if (!dbCfg.configured) missingKeys.push('SUPABASE_SERVICE_ROLE_KEY');

  return {
    configured: missingKeys.length === 0,
    serverDbConfigured: dbCfg.configured,
    missingKeys,
    botNumber,
    verifyToken,
    appSecret,
    accessToken,
    phoneNumberId,
  };
}

function verifyMetaWebhookSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined,
  appSecret: string
): boolean {
  if (!rawBody || !signatureHeader || !appSecret) return false;
  const normalizedSig = signatureHeader.trim().toLowerCase();
  if (!normalizedSig.startsWith('sha256=')) return false;
  const expected =
    'sha256=' +
    crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  return safeEqualStrings(normalizedSig, expected);
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return '';
  const match = /^Bearer\s+([A-Za-z0-9_-]{32,128})$/.exec(authHeader.trim());
  return match ? match[1] : '';
}

async function sendOptionalWhatsAppConfirmation(
  recipientWaId: string,
  accessToken: string,
  phoneNumberId: string
): Promise<void> {
  if (!accessToken || !/^\d{5,30}$/.test(phoneNumberId)) return;
  const cleanRecipient = normalizeDigits(recipientWaId);
  if (cleanRecipient.length < 10 || cleanRecipient.length > 16) return;

  try {
    const endpoint = `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`;
    await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanRecipient,
        type: 'text',
        text: {
          preview_url: false,
          body: '✅ श्री बर्तन भंडार ऐप में आपका WhatsApp नंबर सत्यापित हो गया है! अब वापस ऐप पर जाएं — आपका खाता अपने-आप खुल जाएगा।',
        },
      }),
    });
  } catch {
    // Non-fatal: login succeeds even if confirmation reply fails
  }
}

function boundText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen);
}

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

interface AuthedCustomerRequest extends Request {
  customerSession?: CustomerSessionPayload;
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  // Defensive security headers (omitting X-Frame-Options to preserve iframe embedding)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self)');
    if (IS_PRODUCTION) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains'
      );
    }
    next();
  });

  // Strict CORS allowlist exclusively for the packaged Capacitor Android APK
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const allowedOrigin = getAllowedCapacitorOrigin(req);
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.vary('Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, DELETE, OPTIONS'
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With, X-SBB-Platform, X-SBB-Session'
      );
      res.setHeader('Access-Control-Max-Age', '600');
      if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
      }
    }
    next();
  });

  app.use(
    express.json({
      limit: '64kb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = buf;
      },
    })
  );

  // --- Public Read-Only Shop & Catalog Proxy Routes (Zero Supabase keys in browser, strips cost_price) ---

  const sanitizePublicProduct = (row: Record<string, unknown>) => ({
    ...row,
    cost_price: null,
  });

  app.get('/api/shop/profile', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`shop_pub:${ip}`, 180, 60_000)) {
      res.status(429).json({error: 'Too many requests'});
      return;
    }
    const sb = getServerSupabase();
    if (!sb) {
      res.status(503).json({error: 'SERVER_DB_NOT_CONFIGURED'});
      return;
    }
    try {
      const {data, error} = await sb
        .from('shop_profile')
        .select('*')
        .limit(1)
        .maybeSingle();
      if (error) {
        res.status(502).json({error: 'DATABASE_ERROR'});
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.json({profile: data || null});
    } catch {
      res.status(502).json({error: 'DATABASE_ERROR'});
    }
  });

  app.get('/api/shop/folders', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`shop_pub:${ip}`, 180, 60_000)) {
      res.status(429).json({error: 'Too many requests'});
      return;
    }
    const sb = getServerSupabase();
    if (!sb) {
      res.status(503).json({error: 'SERVER_DB_NOT_CONFIGURED'});
      return;
    }
    try {
      const {data, error} = await sb
        .from('folders')
        .select('*')
        .order('id', {ascending: true});
      if (error) {
        res.status(502).json({error: 'DATABASE_ERROR'});
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.json({folders: data || []});
    } catch {
      res.status(502).json({error: 'DATABASE_ERROR'});
    }
  });

  app.get('/api/shop/products', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`shop_pub:${ip}`, 180, 60_000)) {
      res.status(429).json({error: 'Too many requests'});
      return;
    }
    const sb = getServerSupabase();
    if (!sb) {
      res.status(503).json({error: 'SERVER_DB_NOT_CONFIGURED'});
      return;
    }
    try {
      const {data, error} = await sb
        .from('products')
        .select('*')
        .eq('in_stock', true)
        .order('created_at', {ascending: false});
      if (error) {
        res.status(502).json({error: 'DATABASE_ERROR'});
        return;
      }
      const rows = Array.isArray(data)
        ? (data as Record<string, unknown>[]).map(sanitizePublicProduct)
        : [];
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.json({products: rows});
    } catch {
      res.status(502).json({error: 'DATABASE_ERROR'});
    }
  });

  app.get(
    '/api/shop/products/:productId',
    async (req: Request, res: Response) => {
      const ip = getClientIp(req);
      if (!checkRateLimit(`shop_pub:${ip}`, 180, 60_000)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }
      const rawId = String(req.params.productId || '').trim();
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(rawId)) {
        res.status(400).json({error: 'INVALID_PRODUCT_ID'});
        return;
      }
      const sb = getServerSupabase();
      if (!sb) {
        res.status(503).json({error: 'SERVER_DB_NOT_CONFIGURED'});
        return;
      }
      try {
        const {data, error} = await sb
          .from('products')
          .select('*')
          .eq('id', rawId)
          .eq('in_stock', true)
          .maybeSingle();
        if (error) {
          res.status(502).json({error: 'DATABASE_ERROR'});
          return;
        }
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.json({
          product: data
            ? sanitizePublicProduct(data as Record<string, unknown>)
            : null,
        });
      } catch {
        res.status(502).json({error: 'DATABASE_ERROR'});
      }
    }
  );

  // Public configuration status (never exposes secrets, telemetry, or PII)
  app.get('/api/whatsapp-auth/config', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`wa_cfg:${ip}`, 60, 60_000)) {
      res.status(429).json({error: 'Too many requests'});
      return;
    }
    const cfg = getWhatsAppConfig();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: cfg.configured,
      serverDbConfigured: cfg.serverDbConfigured,
      missingKeys: cfg.configured ? [] : cfg.missingKeys,
      webhookPath: '/api/whatsapp-auth/webhook',
    });
  });

  // Start a new WhatsApp 1-Tap Login verification session
  app.post('/api/whatsapp-auth/start', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    if (!checkRateLimit(`wa_start:${ip}`, 10, 60_000)) {
      res.status(429).json({
        error: 'बहुत अधिक प्रयास किए गए हैं। कृपया 1 मिनट बाद पुनः प्रयास करें।',
      });
      return;
    }

    const cfg = getWhatsAppConfig();
    if (!cfg.configured) {
      res.json({
        configured: false,
        missingKeys: [],
        webhookPath: '',
      });
      return;
    }

    pruneExpiredSessions();

    let code = generateLoginCode();
    let guard = 0;
    while (sessionIdByCode.has(code) && guard < 10) {
      code = generateLoginCode();
      guard += 1;
    }

    const sessionId = crypto.randomBytes(16).toString('hex');
    const pollToken = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const expiresAt = now + SESSION_TTL_MS;

    const session: WhatsAppAuthSession = {
      sessionId,
      pollToken,
      code,
      status: 'pending',
      verifiedPhone10: null,
      createdAt: now,
      expiresAt,
    };

    sessionsById.set(sessionId, session);
    sessionIdByCode.set(code, sessionId);

    const prefillText = `श्री बर्तन भंडार लॉगिन कोड: ${code}\n(कृपया यह संदेश बिना बदले भेजें)`;
    const whatsappUrl = `https://wa.me/${cfg.botNumber}?text=${encodeURIComponent(
      prefillText
    )}`;

    res.json({
      configured: true,
      sessionId,
      pollToken,
      code,
      expiresAt,
      whatsappUrl,
    });
  });

  // Poll verification status (requires Bearer pollToken)
  app.get(
    '/api/whatsapp-auth/status/:sessionId',
    (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const ip = getClientIp(req);
      if (!checkRateLimit(`wa_status:${ip}`, 90, 60_000)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }

      const sessionId = String(req.params.sessionId || '');
      if (!/^[a-f0-9]{32}$/.test(sessionId)) {
        res.status(400).json({error: 'Invalid session'});
        return;
      }

      const pollToken = extractBearerToken(req);
      if (!pollToken) {
        res.status(401).json({error: 'Unauthorized'});
        return;
      }

      const session = sessionsById.get(sessionId);
      if (!session || Date.now() >= session.expiresAt) {
        if (session) {
          sessionsById.delete(sessionId);
          if (sessionIdByCode.get(session.code) === sessionId) {
            sessionIdByCode.delete(session.code);
          }
        }
        res.json({status: 'expired'});
        return;
      }

      if (!safeEqualStrings(session.pollToken, pollToken)) {
        res.status(401).json({error: 'Unauthorized'});
        return;
      }

      res.json({
        status: session.status,
        expiresAt: session.expiresAt,
      });
    }
  );

  // Consume a verified WhatsApp session once, issue signed HttpOnly cookie, and return matched accounts
  app.post(
    '/api/whatsapp-auth/consume',
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.vary('Cookie');
      const ip = getClientIp(req);
      if (!checkRateLimit(`wa_consume:${ip}`, 20, 60_000)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }

      const body = (req.body || {}) as {sessionId?: unknown};
      const sessionId =
        typeof body.sessionId === 'string' ? body.sessionId : '';
      if (!/^[a-f0-9]{32}$/.test(sessionId)) {
        res.status(400).json({error: 'Invalid session'});
        return;
      }

      const pollToken = extractBearerToken(req);
      if (!pollToken) {
        res.status(401).json({error: 'Unauthorized'});
        return;
      }

      const session = sessionsById.get(sessionId);
      if (!session || Date.now() >= session.expiresAt) {
        if (session) {
          sessionsById.delete(sessionId);
          if (sessionIdByCode.get(session.code) === sessionId) {
            sessionIdByCode.delete(session.code);
          }
        }
        res.status(410).json({error: 'Session expired'});
        return;
      }

      if (!safeEqualStrings(session.pollToken, pollToken)) {
        res.status(401).json({error: 'Unauthorized'});
        return;
      }

      if (session.status !== 'verified' || !session.verifiedPhone10) {
        res.status(409).json({error: 'Verification still pending'});
        return;
      }

      const sb = getServerSupabase();
      if (!sb) {
        res.status(503).json({
          error:
            'सर्वर से जुड़ने में अस्थायी समस्या आई। कृपया थोड़ी देर बाद पुनः प्रयास करें।',
        });
        return;
      }

      const phone10 = session.verifiedPhone10;
      // Strictly single-use: delete immediately before querying
      sessionsById.delete(sessionId);
      if (sessionIdByCode.get(session.code) === sessionId) {
        sessionIdByCode.delete(session.code);
      }

      try {
        const customers = await queryCustomersByPhone10(sb, phone10);

        // Merge verified phone10 into any existing valid non-demo signed session cookie
        const existingSession = readCustomerSession(req);
        const existingRealPhones = existingSession?.demo
          ? []
          : existingSession?.phones || [];
        const mergedPhones = [
          phone10,
          ...existingRealPhones.filter((p) => p !== phone10),
        ].slice(0, MAX_VERIFIED_PHONES_PER_COOKIE);

        const sessionToken = setCustomerSessionCookie(res, mergedPhones);
        res.vary('Cookie');
        res.json({
          ok: true,
          phone10,
          customers,
          ...(isCapacitorNativeRequest(req)
            ? {nativeSessionToken: sessionToken}
            : {}),
        });
      } catch {
        res.status(502).json({
          error: 'खाता जानकारी लोड करने में समस्या आई। कृपया पुनः प्रयास करें।',
        });
      }
    }
  );

  // Meta WhatsApp Cloud API Webhook Verification (GET)
  app.get('/api/whatsapp-auth/webhook', (req: Request, res: Response) => {
    const cfg = getWhatsAppConfig();
    const mode = String(req.query['hub.mode'] || '');
    const token = String(req.query['hub.verify_token'] || '');
    const challenge = String(req.query['hub.challenge'] || '');

    if (
      mode === 'subscribe' &&
      cfg.verifyToken &&
      token &&
      safeEqualStrings(token, cfg.verifyToken) &&
      /^[\w-]{1,128}$/.test(challenge)
    ) {
      res.status(200).type('text/plain').send(challenge);
      return;
    }

    res.sendStatus(403);
  });

  // Meta WhatsApp Cloud API Incoming Messages Webhook (POST)
  app.post(
    '/api/whatsapp-auth/webhook',
    (req: RawBodyRequest, res: Response) => {
      webhookHealth.totalWebhookPosts += 1;
      webhookHealth.lastWebhookAt = new Date().toISOString();

      const cfg = getWhatsAppConfig();
      if (!cfg.appSecret) {
        webhookHealth.lastOutcome = 'invalid_signature';
        res.sendStatus(503);
        return;
      }

      const sigHeader = req.headers['x-hub-signature-256'];
      const signature =
        typeof sigHeader === 'string' ? sigHeader.trim() : undefined;

      if (!verifyMetaWebhookSignature(req.rawBody, signature, cfg.appSecret)) {
        webhookHealth.lastOutcome = 'invalid_signature';
        res.sendStatus(401);
        return;
      }

      const payload = req.body as {
        object?: unknown;
        entry?: Array<{
          changes?: Array<{
            value?: {
              messages?: Array<{
                from?: unknown;
                type?: unknown;
                text?: {body?: unknown};
              }>;
            };
          }>;
        }>;
      };

      let outcome: WebhookOutcome = 'ignored_event';

      if (
        payload?.object === 'whatsapp_business_account' &&
        Array.isArray(payload.entry)
      ) {
        const now = Date.now();
        for (const entry of payload.entry) {
          if (!Array.isArray(entry?.changes)) continue;
          for (const change of entry.changes) {
            const messages = change?.value?.messages;
            if (!Array.isArray(messages)) continue;
            for (const msg of messages) {
              if (msg?.type !== 'text') continue;
              const senderRaw = typeof msg.from === 'string' ? msg.from : '';
              const textBody =
                typeof msg.text?.body === 'string' ? msg.text.body : '';
              if (!senderRaw || !textBody) continue;

              const match = /SBB-([A-Z2-9]{8})/i.exec(textBody);
              if (!match) continue;

              const normalizedCode = `SBB-${match[1].toUpperCase()}`;
              const sessionId = sessionIdByCode.get(normalizedCode);
              if (!sessionId) {
                if (outcome !== 'verified') outcome = 'no_matching_session';
                continue;
              }

              const session = sessionsById.get(sessionId);
              if (
                !session ||
                now >= session.expiresAt ||
                session.status !== 'pending'
              ) {
                sessionIdByCode.delete(normalizedCode);
                if (outcome !== 'verified') outcome = 'no_matching_session';
                continue;
              }

              const phone10 = normalizeIndianPhone10(senderRaw);
              if (phone10.length !== 10) continue;

              session.status = 'verified';
              session.verifiedPhone10 = phone10;
              sessionIdByCode.delete(normalizedCode);
              outcome = 'verified';

              void sendOptionalWhatsAppConfirmation(
                senderRaw,
                cfg.accessToken,
                cfg.phoneNumberId
              );
            }
          }
        }
      }

      webhookHealth.lastOutcome = outcome;
      res.sendStatus(200);
    }
  );

  // --- Authenticated Customer Data Proxy Routes (Signed HttpOnly Session Cookie) ---

  const requireCustomerSession = (
    req: AuthedCustomerRequest,
    res: Response,
    next: NextFunction
  ) => {
    res.setHeader('Cache-Control', 'no-store');
    res.vary('Cookie');
    const session = readCustomerSession(req);
    if (!session) {
      res.status(401).json({error: 'SESSION_REQUIRED'});
      return;
    }
    req.customerSession = session;
    next();
  };

  const requireCsrfHeader = (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({error: 'CSRF_CHECK_FAILED'});
      return;
    }
    next();
  };

  // --- Isolated App Reviewer / Demo Sandbox Login (Zero access to real customer data) ---

  const DEMO_CUSTOMER_ID = 999999999;
  const DEMO_PHONE10 = '0000000000';

  const getDemoConfig = () => {
    const enabledRaw = cleanEnvSecret(process.env.ENABLE_DEMO_LOGIN).toLowerCase();
    const enabled = enabledRaw !== 'false' && enabledRaw !== '0' && enabledRaw !== 'off';
    const pin = cleanEnvSecret(process.env.DEMO_REVIEW_PIN);
    return {
      enabled,
      pin,
      pinRequired: pin.length > 0,
    };
  };

  const buildDemoLedgerBundle = () => {
    const istOffsetMs = 330 * 60 * 1000;
    const fmtDateDaysAgo = (daysAgo: number): string => {
      const d = new Date(Date.now() + istOffsetMs - daysAgo * 86_400_000);
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const demoCustomer: CustomerRow = {
      id: DEMO_CUSTOMER_ID,
      folder_id: 1,
      name: 'Demo Reviewer (Sample Account)',
      phone: '+91 00000 00000',
      book_number: 'DEMO',
      page_number: '01',
      email: null,
      address: 'Ranjhi, Jabalpur (M.P.)',
      notes: 'Sample sandbox ledger for app review testing',
      status: 'active',
      created_at: new Date(Date.now() - 30 * 86_400_000).toISOString(),
    };

    const transactions = [
      {
        id: 990001,
        customer_id: DEMO_CUSTOMER_ID,
        folder_id: 1,
        type: 'PAYMENT_DEPOSIT',
        item_description: 'UPI Deposit (Sample Payment)',
        quantity: null,
        unit_type: null,
        quantity_double: null,
        unit_price: null,
        total_amount: 1000,
        date: fmtDateDaysAgo(2),
        notes: 'Sample payment entry',
      },
      {
        id: 990002,
        customer_id: DEMO_CUSTOMER_ID,
        folder_id: 1,
        type: 'GOODS_PROVIDED',
        item_description: 'Stainless Steel Pressure Cooker 5 Ltr',
        quantity: 1,
        unit_type: 'Pcs',
        quantity_double: null,
        unit_price: 1650,
        total_amount: 1650,
        date: fmtDateDaysAgo(8),
        notes: 'Sample purchase entry',
      },
      {
        id: 990003,
        customer_id: DEMO_CUSTOMER_ID,
        folder_id: 1,
        type: 'GOODS_RETURNED',
        item_description: 'Steel Glass Set (Returned)',
        quantity: 1,
        unit_type: 'Set',
        quantity_double: null,
        unit_price: 250,
        total_amount: 250,
        date: fmtDateDaysAgo(14),
        notes: 'Sample return entry',
      },
      {
        id: 990004,
        customer_id: DEMO_CUSTOMER_ID,
        folder_id: 1,
        type: 'GOODS_PROVIDED',
        item_description: 'Brass Pooja Thali & Steel Glass 6 Pcs',
        quantity: 2,
        unit_type: 'Set',
        quantity_double: null,
        unit_price: 550,
        total_amount: 1100,
        date: fmtDateDaysAgo(18),
        notes: 'Sample purchase entry',
      },
    ];

    const totalGoods = 2750;
    const totalDeposit = 1000;
    const totalReturned = 250;
    const netBalance = totalGoods - totalDeposit - totalReturned;

    return {
      customer: demoCustomer,
      transactions,
      ledgerMeta: {
        windowMonths: 7,
        cutoffDate: fmtDateDaysAgo(210),
        allTimeSummary: {
          totalGoods,
          totalDeposit,
          totalReturned,
          netBalance,
        },
        openingBalance: 0,
        olderTransactionsCount: 0,
        latestPaymentDate: fmtDateDaysAgo(2),
        oldestGoodsDate: fmtDateDaysAgo(18),
      },
    };
  };

  app.get('/api/demo-auth/config', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`demo_cfg:${ip}`, 60, 60_000)) {
      res.status(429).json({error: 'Too many requests'});
      return;
    }
    const cfg = getDemoConfig();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      enabled: cfg.enabled,
      pinRequired: cfg.pinRequired,
    });
  });

  app.post(
    '/api/demo-auth/login',
    requireCsrfHeader,
    (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.vary('Cookie');
      const ip = getClientIp(req);
      if (!checkRateLimit(`demo_login:${ip}`, 15, 60_000)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }

      const cfg = getDemoConfig();
      if (!cfg.enabled) {
        res.status(403).json({error: 'DEMO_DISABLED'});
        return;
      }

      if (cfg.pinRequired) {
        const body = (req.body || {}) as {pin?: unknown};
        const submittedPin =
          typeof body.pin === 'string' ? body.pin.trim() : '';
        if (!submittedPin || !safeEqualStrings(submittedPin, cfg.pin)) {
          res.status(401).json({
            error: 'गलत डेमो पिन। कृपया सही पिन दर्ज करें।',
          });
          return;
        }
      }

      const bundle = buildDemoLedgerBundle();
      const sessionToken = setCustomerSessionCookie(res, [DEMO_PHONE10], {
        demo: true,
      });
      res.vary('Cookie');
      res.json({
        ok: true,
        phone10: DEMO_PHONE10,
        customers: [bundle.customer],
        ...(isCapacitorNativeRequest(req)
          ? {nativeSessionToken: sessionToken}
          : {}),
      });
    }
  );

  // Check whether current browser holds a valid signed customer session cookie
  app.get('/api/customer/session', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.vary('Cookie');
    const session = readCustomerSession(req);
    if (!session) {
      res.json({authenticated: false, phones: [], demo: false});
      return;
    }
    res.json({
      authenticated: true,
      phones: session.phones,
      demo: Boolean(session.demo),
    });
  });

  // Logout & clear HttpOnly session cookie
  app.post(
    '/api/customer/logout',
    requireCsrfHeader,
    (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.vary('Cookie');
      clearCustomerSessionCookie(res);
      res.json({ok: true});
    }
  );

  // Fetch customer accounts owned by verified phone(s) in the signed session
  app.get(
    '/api/customer/accounts',
    requireCustomerSession,
    async (req: AuthedCustomerRequest, res: Response) => {
      const ip = getClientIp(req);
      if (!checkRateLimit(`cust_accounts:${ip}`, 60, 60_000)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }

      const session = req.customerSession!;
      const requestedPhoneRaw =
        typeof req.query.phone === 'string' ? req.query.phone : '';
      const requestedPhone = requestedPhoneRaw
        ? normalizeIndianPhone10(requestedPhoneRaw)
        : '';

      if (session.demo) {
        if (requestedPhone && requestedPhone !== DEMO_PHONE10) {
          res.status(403).json({error: 'FORBIDDEN'});
          return;
        }
        const bundle = buildDemoLedgerBundle();
        res.json({customers: [bundle.customer]});
        return;
      }

      if (requestedPhone && !session.phones.includes(requestedPhone)) {
        res.status(403).json({error: 'FORBIDDEN'});
        return;
      }

      const sb = getServerSupabase();
      if (!sb) {
        res.status(503).json({error: 'SERVER_DB_NOT_CONFIGURED'});
        return;
      }

      try {
        const targetPhones = requestedPhone ? [requestedPhone] : session.phones;
        const results = await Promise.all(
          targetPhones.map((p) => queryCustomersByPhone10(sb, p))
        );
        const byId = new Map<number, CustomerRow>();
        for (const list of results) {
          for (const cust of list) {
            byId.set(cust.id, cust);
          }
        }
        res.json({customers: Array.from(byId.values())});
      } catch {
        res.status(502).json({error: 'DATABASE_ERROR'});
      }
    }
  );

  // Fetch verified customer profile, transactions, and same-phone sibling accounts
  app.get(
    '/api/customer/ledger/:customerId',
    requireCustomerSession,
    async (req: AuthedCustomerRequest, res: Response) => {
      const ip = getClientIp(req);
      if (!checkRateLimit(`cust_ledger:${ip}`, 120, 60_000)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }

      const rawId = String(req.params.customerId || '').trim();
      if (!/^\d{1,12}$/.test(rawId)) {
        res.status(400).json({error: 'INVALID_CUSTOMER_ID'});
        return;
      }
      const customerId = Number(rawId);
      if (!Number.isSafeInteger(customerId) || customerId <= 0) {
        res.status(400).json({error: 'INVALID_CUSTOMER_ID'});
        return;
      }

      const session = req.customerSession!;
      const expectedPhoneRaw =
        typeof req.query.expectedPhone === 'string'
          ? req.query.expectedPhone
          : '';
      const expectedPhone = expectedPhoneRaw
        ? normalizeIndianPhone10(expectedPhoneRaw)
        : '';

      if (session.demo) {
        if (
          customerId !== DEMO_CUSTOMER_ID ||
          (expectedPhone && expectedPhone !== DEMO_PHONE10)
        ) {
          res.status(403).json({error: 'FORBIDDEN'});
          return;
        }
        const bundle = buildDemoLedgerBundle();
        res.json({
          status: 'valid',
          customer: bundle.customer,
          transactions: bundle.transactions,
          ledgerMeta: bundle.ledgerMeta,
          samePhoneAccounts: [bundle.customer],
        });
        return;
      }

      if (customerId === DEMO_CUSTOMER_ID) {
        res.status(403).json({error: 'FORBIDDEN'});
        return;
      }

      // If client asks to view a phone number not verified in this session cookie, require WhatsApp sign-in
      if (expectedPhone && !session.phones.includes(expectedPhone)) {
        res.status(401).json({error: 'PHONE_NOT_VERIFIED_IN_SESSION'});
        return;
      }

      const sb = getServerSupabase();
      if (!sb) {
        res.status(503).json({error: 'SERVER_DB_NOT_CONFIGURED'});
        return;
      }

      try {
        const {data: customerData, error: customerErr} = await sb
          .from('customers')
          .select('*')
          .eq('id', customerId)
          .maybeSingle();

        if (customerErr) {
          res.status(502).json({error: 'DATABASE_ERROR'});
          return;
        }

        if (!customerData) {
          if (!expectedPhone) {
            res.status(403).json({error: 'FORBIDDEN'});
            return;
          }
          res.json({status: 'mismatch', reason: 'deleted'});
          return;
        }

        const customer = customerData as CustomerRow;
        const livePhone10 = normalizeIndianPhone10(customer.phone);

        // Strict server-side ownership enforcement:
        // Never leak customer or transactions unless livePhone10 is verified in session cookie
        if (
          !livePhone10 ||
          !session.phones.includes(livePhone10) ||
          (expectedPhone && livePhone10 !== expectedPhone)
        ) {
          if (!expectedPhone) {
            res.status(403).json({error: 'FORBIDDEN'});
            return;
          }
          res.json({status: 'mismatch', reason: 'phone_changed'});
          return;
        }

        const [txResult, siblingAccounts] = await Promise.all([
          sb
            .from('transactions')
            .select('*')
            .eq('customer_id', customerId)
            .order('date', {ascending: false}),
          queryCustomersByPhone10(sb, livePhone10),
        ]);

        if (txResult.error) {
          res.status(502).json({error: 'DATABASE_ERROR'});
          return;
        }

        const allTxRows = Array.isArray(txResult.data)
          ? (txResult.data as Array<{
              type?: unknown;
              total_amount?: unknown;
              date?: unknown;
              [key: string]: unknown;
            }>)
          : [];

        // Enforce 7-month visible ledger window on the server (IST calendar cutoff)
        const LEDGER_WINDOW_MONTHS = 7;
        const istOffsetMs = 330 * 60 * 1000;
        const nowIst = new Date(Date.now() + istOffsetMs);
        const cutoffIst = new Date(
          Date.UTC(
            nowIst.getUTCFullYear(),
            nowIst.getUTCMonth() - LEDGER_WINDOW_MONTHS,
            nowIst.getUTCDate()
          )
        );
        const cutoffY = cutoffIst.getUTCFullYear();
        const cutoffM = cutoffIst.getUTCMonth() + 1;
        const cutoffD = cutoffIst.getUTCDate();
        const cutoffDateStr = `${cutoffY}-${String(cutoffM).padStart(2, '0')}-${String(cutoffD).padStart(2, '0')}`;
        const cutoffDayMs = Date.UTC(cutoffY, cutoffM - 1, cutoffD);

        const parseTxDayMs = (rawDate: unknown): number | null => {
          if (typeof rawDate !== 'string' || !rawDate.trim()) return null;
          const trimmed = rawDate.trim();
          const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
          if (isoMatch) {
            const y = Number(isoMatch[1]);
            const m = Number(isoMatch[2]);
            const d = Number(isoMatch[3]);
            if (y >= 1970 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
              return Date.UTC(y, m - 1, d);
            }
          }
          const parsed = new Date(trimmed);
          if (Number.isNaN(parsed.getTime())) return null;
          const pIst = new Date(parsed.getTime() + istOffsetMs);
          return Date.UTC(
            pIst.getUTCFullYear(),
            pIst.getUTCMonth(),
            pIst.getUTCDate()
          );
        };

        let allGoods = 0;
        let allDeposit = 0;
        let allReturned = 0;
        let olderGoods = 0;
        let olderDeposit = 0;
        let olderReturned = 0;
        let olderTransactionsCount = 0;
        let latestPaymentMs: number | null = null;
        let latestPaymentDate: string | null = null;
        let oldestGoodsMs: number | null = null;
        let oldestGoodsDate: string | null = null;

        const recentTransactions: typeof allTxRows = [];

        for (const tx of allTxRows) {
          const amt = Number(tx.total_amount || 0);
          const txType = typeof tx.type === 'string' ? tx.type : '';
          const dayMs = parseTxDayMs(tx.date);

          if (txType === 'GOODS_PROVIDED') {
            allGoods += amt;
            if (amt > 0 && dayMs !== null) {
              if (oldestGoodsMs === null || dayMs < oldestGoodsMs) {
                oldestGoodsMs = dayMs;
                oldestGoodsDate = String(tx.date);
              }
            }
          } else if (txType === 'PAYMENT_DEPOSIT') {
            allDeposit += amt;
            if (amt > 0 && dayMs !== null) {
              if (latestPaymentMs === null || dayMs > latestPaymentMs) {
                latestPaymentMs = dayMs;
                latestPaymentDate = String(tx.date);
              }
            }
          } else if (txType === 'GOODS_RETURNED') {
            allReturned += amt;
          }

          if (dayMs !== null && dayMs < cutoffDayMs) {
            olderTransactionsCount += 1;
            if (txType === 'GOODS_PROVIDED') olderGoods += amt;
            else if (txType === 'PAYMENT_DEPOSIT') olderDeposit += amt;
            else if (txType === 'GOODS_RETURNED') olderReturned += amt;
          } else {
            recentTransactions.push(tx);
          }
        }

        const allTimeSummary = {
          totalGoods: allGoods,
          totalDeposit: allDeposit,
          totalReturned: allReturned,
          netBalance: allGoods - allDeposit - allReturned,
        };
        const openingBalance = olderGoods - olderDeposit - olderReturned;

        res.json({
          status: 'valid',
          customer,
          transactions: recentTransactions,
          ledgerMeta: {
            windowMonths: LEDGER_WINDOW_MONTHS,
            cutoffDate: cutoffDateStr,
            allTimeSummary,
            openingBalance,
            olderTransactionsCount,
            latestPaymentDate,
            oldestGoodsDate,
          },
          samePhoneAccounts: siblingAccounts,
        });
      } catch {
        res.status(502).json({error: 'DATABASE_ERROR'});
      }
    }
  );

  const isMissingSupabaseColumnError = (
    error: {code?: string; message?: string; details?: string} | null | undefined
  ): boolean => {
    if (!error) return false;
    const code = String(error.code || '');
    const msg = `${error.message || ''} ${error.details || ''}`.toLowerCase();
    return (
      code === 'PGRST204' ||
      code === '42703' ||
      msg.includes('could not find the') ||
      (msg.includes('column') && msg.includes('does not exist'))
    );
  };

  // Record verified customer login location/device log
  app.post(
    '/api/customer/login-log',
    requireCsrfHeader,
    requireCustomerSession,
    async (req: AuthedCustomerRequest, res: Response) => {
      const ip = getClientIp(req);
      if (!checkRateLimit(`cust_log:${ip}`, 30, 60_000)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }

      const session = req.customerSession!;
      if (session.demo) {
        res.json({ok: true, demo: true});
        return;
      }
      const body = (req.body || {}) as {
        customer_name?: unknown;
        phone?: unknown;
        address?: unknown;
        latitude?: unknown;
        longitude?: unknown;
        device_info?: unknown;
        device_model?: unknown;
        logged_in_at?: unknown;
        location_source?: unknown;
      };

      const requestedPhone = normalizeIndianPhone10(
        typeof body.phone === 'string' ? body.phone : ''
      );
      const verifiedPhone =
        requestedPhone && session.phones.includes(requestedPhone)
          ? requestedPhone
          : session.phones[0];

      if (!verifiedPhone) {
        res.status(403).json({error: 'FORBIDDEN'});
        return;
      }

      const sb = getServerSupabase();
      if (!sb) {
        res.status(503).json({error: 'SERVER_DB_NOT_CONFIGURED'});
        return;
      }

      const lat =
        typeof body.latitude === 'number' &&
        Number.isFinite(body.latitude) &&
        Math.abs(body.latitude) <= 90
          ? body.latitude
          : null;
      const lng =
        typeof body.longitude === 'number' &&
        Number.isFinite(body.longitude) &&
        Math.abs(body.longitude) <= 180
          ? body.longitude
          : null;
      const incomingAddress = boundText(
        body.address,
        300,
        'Location unavailable'
      );
      const locationSource =
        body.location_source === 'gps' ||
        body.location_source === 'ip' ||
        body.location_source === 'none'
          ? body.location_source
          : incomingAddress.includes('Approx Network Location')
            ? 'ip'
            : lat !== null && lng !== null
              ? 'gps'
              : 'none';

      let finalLat = lat;
      let finalLng = lng;
      let finalAddress = incomingAddress;

      // Never downgrade an already-saved accurate GPS location to an approximate city-center IP or empty location
      if (locationSource !== 'gps' || finalLat === null || finalLng === null) {
        try {
          const {data: existingRow} = await sb
            .from('customer_logins')
            .select('latitude, longitude, address')
            .eq('phone', verifiedPhone)
            .maybeSingle();

          const existingAddr =
            typeof existingRow?.address === 'string'
              ? existingRow.address.trim()
              : '';
          const existingHasGoodGps =
            typeof existingRow?.latitude === 'number' &&
            typeof existingRow?.longitude === 'number' &&
            existingAddr.length > 0 &&
            !existingAddr.includes('Approx Network Location') &&
            !existingAddr.includes('Location unavailable') &&
            !existingAddr.includes('स्थान उपलब्ध नहीं');

          if (existingHasGoodGps) {
            finalLat = existingRow.latitude;
            finalLng = existingRow.longitude;
            finalAddress = existingAddr;
          }
        } catch {
          // ignore lookup failure and proceed with incoming values
        }
      }

      const nowIso = new Date().toISOString();
      const cleanDeviceInfo = boundText(body.device_info, 220, 'Web');
      const cleanDeviceModel = boundText(
        body.device_model,
        160,
        cleanDeviceInfo
      );

      const basePayload = {
        customer_name: boundText(body.customer_name, 160, 'Customer'),
        phone: verifiedPhone,
        address: finalAddress,
        latitude: finalLat,
        longitude: finalLng,
        device_info: cleanDeviceInfo,
        logged_in_at: nowIso,
      };

      const extendedPayload: Record<string, unknown> = {
        ...basePayload,
        device_model: cleanDeviceModel,
        session_status: 'ACTIVE',
        last_seen_at: nowIso,
        logged_out_at: null,
        is_logged_out: false,
      };

      try {
        const {error} = await sb
          .from('customer_logins')
          .upsert([extendedPayload], {onConflict: 'phone'});

        if (error && isMissingSupabaseColumnError(error)) {
          // Zero-setup fallback when optional tracking columns haven't been added yet
          const {error: fallbackErr} = await sb
            .from('customer_logins')
            .upsert([basePayload], {onConflict: 'phone'});
          if (fallbackErr) {
            res.status(502).json({ok: false});
            return;
          }
          res.json({ok: true, schemaPending: true});
          return;
        }

        if (error) {
          res.status(502).json({ok: false});
          return;
        }
        res.json({ok: true});
      } catch {
        res.status(502).json({ok: false});
      }
    }
  );

  // Zero-setup heartbeat (app open/resume -> last_seen_at) & logout tracking
  app.post(
    '/api/customer/session-activity',
    requireCsrfHeader,
    requireCustomerSession,
    async (req: AuthedCustomerRequest, res: Response) => {
      const ip = getClientIp(req);
      if (!checkRateLimit(`cust_act:${ip}`, 60, 60_000)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }

      const session = req.customerSession!;
      if (session.demo) {
        res.json({ok: true, demo: true});
        return;
      }

      const body = (req.body || {}) as {
        event?: unknown;
        customer_name?: unknown;
        phone?: unknown;
        device_model?: unknown;
        device_info?: unknown;
      };

      const event =
        body.event === 'heartbeat' || body.event === 'logout'
          ? body.event
          : null;

      if (!event) {
        res.status(400).json({ok: false, error: 'INVALID_EVENT'});
        return;
      }

      const requestedPhone = normalizeIndianPhone10(
        typeof body.phone === 'string' ? body.phone : ''
      );
      const verifiedPhone =
        requestedPhone && session.phones.includes(requestedPhone)
          ? requestedPhone
          : session.phones[0];

      if (!verifiedPhone) {
        res.status(403).json({error: 'FORBIDDEN'});
        return;
      }

      const sb = getServerSupabase();
      if (!sb) {
        res.status(503).json({error: 'SERVER_DB_NOT_CONFIGURED'});
        return;
      }

      const nowIso = new Date().toISOString();
      const cleanCustomerName = boundText(body.customer_name, 160, 'Customer');
      const cleanDeviceInfo = boundText(body.device_info, 220, 'Web');
      const cleanDeviceModel = boundText(
        body.device_model,
        160,
        cleanDeviceInfo
      );
      const loggedOutDeviceInfo = boundText(
        `[LOGGED_OUT] ${cleanDeviceModel}`,
        220,
        '[LOGGED_OUT] Web'
      );

      const updatePatch: Record<string, unknown> =
        event === 'logout'
          ? {
              session_status: 'LOGGED_OUT',
              is_logged_out: true,
              logged_out_at: nowIso,
              last_seen_at: nowIso,
              device_model: cleanDeviceModel,
              device_info: loggedOutDeviceInfo,
            }
          : {
              session_status: 'ACTIVE',
              is_logged_out: false,
              last_seen_at: nowIso,
              device_model: cleanDeviceModel,
              device_info: cleanDeviceInfo,
            };

      const fallbackDeviceInfo =
        event === 'logout' ? loggedOutDeviceInfo : cleanDeviceInfo;

      try {
        // Update existing row first to preserve existing GPS latitude/longitude/address & original logged_in_at
        const {data: updatedRows, error: updateErr} = await sb
          .from('customer_logins')
          .update(updatePatch)
          .eq('phone', verifiedPhone)
          .select('phone');

        if (!updateErr && Array.isArray(updatedRows) && updatedRows.length > 0) {
          res.json({ok: true, event});
          return;
        }

        if (updateErr && isMissingSupabaseColumnError(updateErr)) {
          // Zero-setup fallback: store "[LOGGED_OUT] <phone model>" (or clean model) in existing device_info column
          const {data: fallbackUpdated} = await sb
            .from('customer_logins')
            .update({device_info: fallbackDeviceInfo})
            .eq('phone', verifiedPhone)
            .select('phone');

          if (!fallbackUpdated || fallbackUpdated.length === 0) {
            await sb.from('customer_logins').upsert(
              [
                {
                  customer_name: cleanCustomerName,
                  phone: verifiedPhone,
                  address: 'Location unavailable',
                  latitude: null,
                  longitude: null,
                  device_info: fallbackDeviceInfo,
                  logged_in_at: nowIso,
                },
              ],
              {onConflict: 'phone'}
            );
          }

          res.json({ok: true, event, schemaPending: true});
          return;
        }

        if (updateErr) {
          res.status(502).json({ok: false});
          return;
        }

        // No row existed yet for this customer — insert cleanly without touching other records
        const insertPayload: Record<string, unknown> = {
          customer_name: cleanCustomerName,
          phone: verifiedPhone,
          address: 'Location unavailable',
          latitude: null,
          longitude: null,
          logged_in_at: nowIso,
          logged_out_at: event === 'logout' ? nowIso : null,
          is_logged_out: event === 'logout',
          ...updatePatch,
        };

        const {error: insertErr} = await sb
          .from('customer_logins')
          .upsert([insertPayload], {onConflict: 'phone'});

        if (insertErr && isMissingSupabaseColumnError(insertErr)) {
          await sb.from('customer_logins').upsert(
            [
              {
                customer_name: cleanCustomerName,
                phone: verifiedPhone,
                address: 'Location unavailable',
                latitude: null,
                longitude: null,
                device_info: fallbackDeviceInfo,
                logged_in_at: nowIso,
              },
            ],
            {onConflict: 'phone'}
          );
          res.json({ok: true, event, schemaPending: true});
          return;
        }

        if (insertErr) {
          res.status(502).json({ok: false});
          return;
        }

        res.json({ok: true, event});
      } catch {
        res.status(502).json({ok: false});
      }
    }
  );

  // Upsert Web Push subscription strictly for a customer owned by the signed session
  app.post(
    '/api/customer/push-subscription',
    requireCsrfHeader,
    requireCustomerSession,
    async (req: AuthedCustomerRequest, res: Response) => {
      const ip = getClientIp(req);
      if (!checkRateLimit(`cust_push:${ip}`, 30, 60_000)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }

      const session = req.customerSession!;
      if (session.demo) {
        res.json({ok: true, demo: true});
        return;
      }
      const body = (req.body || {}) as {
        customer_id?: unknown;
        customer_name?: unknown;
        endpoint?: unknown;
        p256dh?: unknown;
        auth?: unknown;
        device_info?: unknown;
      };

      const customerId =
        typeof body.customer_id === 'number' &&
        Number.isSafeInteger(body.customer_id) &&
        body.customer_id > 0
          ? body.customer_id
          : 0;
      const endpoint = boundText(body.endpoint, 1000);
      const p256dh = boundText(body.p256dh, 300);
      const auth = boundText(body.auth, 300);

      if (
        !customerId ||
        !endpoint.startsWith('https://') ||
        p256dh.length < 10 ||
        auth.length < 4
      ) {
        res.status(400).json({error: 'INVALID_SUBSCRIPTION'});
        return;
      }

      const sb = getServerSupabase();
      if (!sb) {
        res.status(503).json({error: 'SERVER_DB_NOT_CONFIGURED'});
        return;
      }

      try {
        // Verify customer ownership before registering push subscription
        const {data: customerData, error: custErr} = await sb
          .from('customers')
          .select('id, name, phone')
          .eq('id', customerId)
          .maybeSingle();

        if (custErr || !customerData) {
          res.status(403).json({error: 'FORBIDDEN'});
          return;
        }

        const livePhone10 = normalizeIndianPhone10(
          (customerData as {phone?: string | null}).phone
        );
        if (!livePhone10 || !session.phones.includes(livePhone10)) {
          res.status(403).json({error: 'FORBIDDEN'});
          return;
        }

        const {error} = await sb.from('push_subscriptions').upsert(
          [
            {
              customer_id: customerId,
              customer_name: boundText(
                body.customer_name || (customerData as {name?: string}).name,
                160
              ),
              phone: livePhone10,
              endpoint,
              p256dh,
              auth,
              device_info: boundText(body.device_info, 220, 'Web'),
              updated_at: new Date().toISOString(),
            },
          ],
          {onConflict: 'endpoint'}
        );

        if (error) {
          const errCode = (error as {code?: string}).code || '';
          if (
            errCode === 'PGRST205' ||
            errCode === '42P01' ||
            error.message.includes('push_subscriptions')
          ) {
            res.status(404).json({error: 'TABLE_MISSING'});
            return;
          }
          res.status(502).json({error: 'DATABASE_ERROR'});
          return;
        }

        res.json({ok: true});
      } catch {
        res.status(502).json({error: 'DATABASE_ERROR'});
      }
    }
  );

  // Remove Web Push subscription belonging to this signed session
  app.delete(
    '/api/customer/push-subscription',
    requireCsrfHeader,
    requireCustomerSession,
    async (req: AuthedCustomerRequest, res: Response) => {
      const ip = getClientIp(req);
      if (!checkRateLimit(`cust_push_del:${ip}`, 30, 60_000)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }
      const session = req.customerSession!;
      if (session.demo) {
        res.json({ok: true, demo: true});
        return;
      }
      const body = (req.body || {}) as {endpoint?: unknown};
      const endpoint = boundText(body.endpoint, 1000);
      if (!endpoint.startsWith('https://')) {
        res.status(400).json({error: 'INVALID_ENDPOINT'});
        return;
      }

      const sb = getServerSupabase();
      if (!sb) {
        res.status(503).json({error: 'SERVER_DB_NOT_CONFIGURED'});
        return;
      }

      try {
        await sb
          .from('push_subscriptions')
          .delete()
          .eq('endpoint', endpoint)
          .in('phone', session.phones);
        res.json({ok: true});
      } catch {
        res.status(502).json({ok: false});
      }
    }
  );

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({error: 'Not found'});
  });

  const escapeHtmlAttr = (val: string): string =>
    val
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const extractFirstSafeHttpsImage = (
    imageUris: unknown,
    imageUri: unknown
  ): string => {
    const candidates: string[] = [];
    const pushUrl = (val: unknown) => {
      if (typeof val !== 'string') return;
      const trimmed = val.trim();
      if (trimmed) candidates.push(trimmed);
    };
    if (Array.isArray(imageUris)) {
      for (const item of imageUris) pushUrl(item);
    } else if (typeof imageUris === 'string' && imageUris.trim()) {
      const s = imageUris.trim();
      if (s.startsWith('[')) {
        try {
          const parsed = JSON.parse(s);
          if (Array.isArray(parsed)) {
            for (const item of parsed) pushUrl(item);
          }
        } catch {
          pushUrl(s);
        }
      } else {
        for (const part of s.split(',')) pushUrl(part);
      }
    }
    pushUrl(imageUri);

    for (const raw of candidates) {
      try {
        const u = new URL(raw);
        if (u.protocol !== 'https:') continue;
        const host = u.hostname.toLowerCase();
        if (
          host === 'localhost' ||
          host === '::1' ||
          host.endsWith('.local') ||
          /^127\.|^10\.|^192\.168\.|^169\.254\.|^0\.|^172\.(1[6-9]|2\d|3[01])\./.test(
            host
          )
        ) {
          continue;
        }
        return u.toString();
      } catch {
        continue;
      }
    }
    return '';
  };

  const buildWhatsAppPreviewImageUrl = (rawHttpsUrl: string): string => {
    if (!rawHttpsUrl) return '';
    try {
      const u = new URL(rawHttpsUrl);
      // For Cloudinary URLs, request a lightweight <=600px JPEG variant ONLY for WhatsApp og:image preview
      // (WhatsApp skips previews > 300 KB; original HD image in database & app remains 100% untouched)
      if (
        u.hostname.toLowerCase() === 'res.cloudinary.com' &&
        u.pathname.includes('/image/upload/')
      ) {
        const marker = '/image/upload/';
        const idx = u.pathname.indexOf(marker);
        const after = u.pathname.slice(idx + marker.length);
        // Only inject transform if not already transformed (e.g. starts with v12345/ or folder/)
        if (!/^[a-z]{1,3}_[^/]+\//.test(after)) {
          u.pathname = `${u.pathname.slice(0, idx + marker.length)}c_limit,w_600,h_600,q_auto:good,f_jpg/${after}`;
          return u.toString();
        }
      }
      return u.toString();
    } catch {
      return rawHttpsUrl;
    }
  };

  const injectProductOpenGraph = async (
    baseHtml: string,
    req: Request
  ): Promise<string> => {
    const rawParam =
      typeof req.query.productId === 'string'
        ? req.query.productId.trim()
        : typeof req.query.product_id === 'string'
          ? req.query.product_id.trim()
          : '';
    // Strictly allow digits-only product IDs (up to 20 digits for 64-bit/14-digit Supabase IDs)
    if (!/^\d{1,20}$/.test(rawParam)) {
      return baseHtml;
    }

    const sb = getServerSupabase();
    if (!sb) return baseHtml;

    try {
      const {data, error} = await sb
        .from('products')
        .select(
          'id, name, category, metal_type, size_spec, selling_price, price, image_uri, image_uris, in_stock'
        )
        .eq('id', rawParam)
        .eq('in_stock', true)
        .maybeSingle();

      if (error || !data) return baseHtml;

      const row = data as Record<string, unknown>;
      const name = boundText(row.name, 140, 'बर्तन');
      const sellingPrice =
        typeof row.selling_price === 'number' && row.selling_price > 0
          ? row.selling_price
          : typeof row.price === 'number' && row.price > 0
            ? row.price
            : 0;
      const priceLabel =
        sellingPrice > 0
          ? `₹${Math.round(sellingPrice).toLocaleString('en-IN')}`
          : '';
      const metaParts = [
        priceLabel,
        boundText(row.metal_type, 60, ''),
        boundText(row.size_spec, 60, ''),
        boundText(row.category, 60, ''),
        'श्री बर्तन भंडार, रांझी जबलपुर',
      ].filter(Boolean);

      const ogTitle = escapeHtmlAttr(
        priceLabel
          ? `${name} (${priceLabel}) — श्री बर्तन भंडार`
          : `${name} — श्री बर्तन भंडार`
      );
      const ogDesc = escapeHtmlAttr(metaParts.join(' · '));
      const rawOgImageUrl = extractFirstSafeHttpsImage(
        row.image_uris,
        row.image_uri
      );
      const ogImageUrl = buildWhatsAppPreviewImageUrl(rawOgImageUrl);

      const protoHeader = String(req.headers['x-forwarded-proto'] || '')
        .split(',')[0]
        .trim();
      const proto = protoHeader === 'http' || protoHeader === 'https' ? protoHeader : req.protocol || 'https';
      const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
      const canonicalUrl =
        host && /^[A-Za-z0-9.:-]+$/.test(host)
          ? escapeHtmlAttr(`${proto}://${host}/?productId=${rawParam}`)
          : '';

      let html = baseHtml
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${ogTitle}</title>`)
        .replace(
          /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:title" content="${ogTitle}" />`
        )
        .replace(
          /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:description" content="${ogDesc}" />`
        )
        .replace(
          /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:type" content="product" />`
        );

      const extraTags: string[] = [];
      if (canonicalUrl) {
        extraTags.push(`<meta property="og:url" content="${canonicalUrl}" />`);
      }
      if (ogImageUrl) {
        const safeImg = escapeHtmlAttr(ogImageUrl);
        extraTags.push(`<meta property="og:image" content="${safeImg}" />`);
        extraTags.push(
          `<meta property="og:image:secure_url" content="${safeImg}" />`
        );
        extraTags.push(`<meta property="og:image:type" content="image/jpeg" />`);
        extraTags.push(`<meta property="og:image:width" content="600" />`);
        extraTags.push(`<meta property="og:image:height" content="600" />`);
        extraTags.push(`<meta property="og:image:alt" content="${ogTitle}" />`);
        extraTags.push(`<meta name="twitter:image" content="${safeImg}" />`);
      }
      if (extraTags.length > 0) {
        html = html.replace('</head>', `    ${extraTags.join('\n    ')}\n  </head>`);
      }
      return html;
    } catch {
      return baseHtml;
    }
  };

  if (!IS_PRODUCTION) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });

    app.get('/', async (req: Request, res: Response, next: NextFunction) => {
      const hasProductQuery =
        typeof req.query.productId === 'string' ||
        typeof req.query.product_id === 'string';
      if (!hasProductQuery) {
        next();
        return;
      }
      try {
        const rawHtml = fs.readFileSync(
          path.resolve(__dirname, 'index.html'),
          'utf-8'
        );
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const enriched = await injectProductOpenGraph(transformed, req);
        res
          .status(200)
          .set({'Content-Type': 'text/html; charset=utf-8'})
          .end(enriched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');

    // Explicit no-cache headers for PWA & Digital Asset Links files
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.path === '/sw.js') {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Service-Worker-Allowed', '/');
      } else if (req.path === '/manifest.json') {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.type('application/manifest+json; charset=utf-8');
      } else if (req.path === '/.well-known/assetlinks.json') {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.type('application/json; charset=utf-8');
      } else if (req.path.startsWith('/assets/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
      next();
    });

    app.use(
      express.static(distDir, {
        dotfiles: 'allow',
        index: false,
      })
    );

    const indexPath = path.join(distDir, 'index.html');
    const cachedIndexHtml = fs.existsSync(indexPath)
      ? fs.readFileSync(indexPath, 'utf-8')
      : '';

    app.get('*', async (req: Request, res: Response) => {
      if (!cachedIndexHtml && !fs.existsSync(indexPath)) {
        res.status(404).send('Build not found');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      const hasProductQuery =
        typeof req.query.productId === 'string' ||
        typeof req.query.product_id === 'string';
      if (hasProductQuery) {
        const base = cachedIndexHtml || fs.readFileSync(indexPath, 'utf-8');
        const enriched = await injectProductOpenGraph(base, req);
        res.type('text/html; charset=utf-8').send(enriched);
        return;
      }
      res.sendFile(indexPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void createApp();
