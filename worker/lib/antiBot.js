import { database } from './database.js';
import { normalizeSlug, randomHex } from './helpers.js';
import { hasRealSupabaseConfig } from './repositories.js';
import { isLocalDevRequest, resolveAllowedCorsOrigin } from './securityHeaders.js';

export const HONEYPOT_FIELD = 'website_ref';
export const FORM_TOKEN_POW_BITS = 12;

const TOKEN_DOMAIN_SALT = 'daymoment:antibot-form-token:v1';
const MAX_TOKEN_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours
const MIN_FILL_MS = {
  greeting: 2500,
  feedback: 2000,
};

const AUTOMATED_UA_PATTERN =
  /\b(curl|wget|python-requests|python-urllib|python-httpx|httpx|aiohttp|axios|node-fetch|undici|got|postmanruntime|insomnia|httpie|go-http-client|scrapy|libwww-perl|lwp-trivial|httpclient|okhttp|java\/|php\/|ruby|headlesschrome|puppeteer|playwright|selenium|phantomjs|mechanize|k6\/|wrk|ab\/|apachebench|locust|jmeter|siege|hey\/)\b/i;

const SPAM_URL_PATTERN =
  /(?:https?:\/\/|www\.|\b(?:bit\.ly|tinyurl\.com|t\.me|s\.id|linktr\.ee|wa\.me|shorturl\.at)\/|\b[a-z0-9-]{2,}\.(?:com|net|org|xyz|site|online|shop|click|top|vip|bet|casino|slot|info|biz|cc|io|co\.id)\b(?=\/|\s|$))/i;

const USED_NONCES = new Map();
const encoder = new TextEncoder();

function pruneUsedNonces(now) {
  if (USED_NONCES.size <= 3000) return;
  for (const [key, expiresAt] of USED_NONCES.entries()) {
    if (expiresAt <= now) USED_NONCES.delete(key);
  }
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input) {
  const normalized = String(input || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  if (strA.length !== strB.length) return false;
  let diff = 0;
  for (let i = 0; i < strA.length; i += 1) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

async function sha256Bytes(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(String(text || '')));
  return new Uint8Array(digest);
}

function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hasLeadingZeroBits(bytes, bits) {
  const required = Math.max(0, Math.min(256, Number(bits) || 0));
  const fullBytes = Math.floor(required / 8);
  const remBits = required % 8;
  for (let i = 0; i < fullBytes; i += 1) {
    if (bytes[i] !== 0) return false;
  }
  if (remBits > 0) {
    const mask = 0xff << (8 - remBits);
    if ((bytes[fullBytes] & mask) !== 0) return false;
  }
  return true;
}

async function signingKeyForEnv(env) {
  const rawSecret =
    String(env?.FORM_TOKEN_SECRET || '').trim() ||
    String(env?.SUPABASE_SERVICE_ROLE_KEY || '').trim() ||
    'daymoment-local-dev-form-token-secret';
  const derived = await sha256Bytes(`${TOKEN_DOMAIN_SALT}:${rawSecret}`);
  return crypto.subtle.importKey('raw', derived, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

async function signPayload(env, payloadB64) {
  const key = await signingKeyForEnv(env);
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  return bytesToBase64Url(new Uint8Array(sigBuffer));
}

async function userAgentFingerprint(c) {
  const ua = String(c.req.header('user-agent') || '').trim().slice(0, 300);
  const bytes = await sha256Bytes(`ua:${ua}`);
  return bytesToHex(bytes).slice(0, 16);
}

function extractRequestOrigin(c) {
  const origin = String(c.req.header('origin') || '').trim();
  if (origin && origin !== 'null') return origin;
  const referer = String(c.req.header('referer') || '').trim();
  if (!referer) return '';
  try {
    return new URL(referer).origin;
  } catch {
    return '';
  }
}

function isAllowedLocalTunnelOrigin(origin) {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return host.endsWith('.ngrok-free.app') || host.endsWith('.ngrok-free.dev') || host.endsWith('.ngrok.io');
  } catch {
    return false;
  }
}

/**
 * Verifies that a state-changing public form request originates from a genuine
 * same-origin browser session (blocking direct curl/script/cross-site bots).
 */
export function verifyBrowserSubmission(c, { requireJsonContentType = true, allowSecFetchFallback = false } = {}) {
  const isLocal = isLocalDevRequest(c.req.raw);

  if (requireJsonContentType) {
    const contentType = String(c.req.header('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return { ok: false, status: 415, code: 'INVALID_CONTENT_TYPE', message: 'Format permintaan tidak valid.' };
    }
  }

  const ua = String(c.req.header('user-agent') || '').trim();
  if (!ua || ua.length < 12 || AUTOMATED_UA_PATTERN.test(ua)) {
    return {
      ok: false,
      status: 403,
      code: 'AUTOMATED_CLIENT_BLOCKED',
      message: 'Permintaan otomatis tidak diizinkan. Silakan buka halaman undangan melalui browser.',
    };
  }

  const secFetchSite = String(c.req.header('sec-fetch-site') || '').trim().toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'same-site') {
    return {
      ok: false,
      status: 403,
      code: 'CROSS_SITE_BLOCKED',
      message: 'Permintaan lintas situs tidak diizinkan.',
    };
  }

  const origin = extractRequestOrigin(c);
  if (!origin) {
    if (allowSecFetchFallback && secFetchSite === 'same-origin') {
      return { ok: true };
    }
    return {
      ok: false,
      status: 403,
      code: 'MISSING_ORIGIN',
      message: 'Permintaan harus dikirim langsung dari halaman Daymoment.',
    };
  }

  let originHost = '';
  try {
    originHost = new URL(origin).hostname.toLowerCase();
  } catch {
    return { ok: false, status: 403, code: 'INVALID_ORIGIN', message: 'Asal permintaan tidak valid.' };
  }

  if (!isLocal && originHost.endsWith('.workers.dev')) {
    return { ok: false, status: 403, code: 'WORKERS_DEV_BLOCKED', message: 'Asal permintaan tidak diizinkan.' };
  }

  const allowedOrigin = resolveAllowedCorsOrigin(origin, c.req.url, c.env);
  if (!allowedOrigin && !(isLocal && isAllowedLocalTunnelOrigin(origin))) {
    return {
      ok: false,
      status: 403,
      code: 'DISALLOWED_ORIGIN',
      message: 'Asal permintaan tidak diizinkan.',
    };
  }

  return { ok: true };
}

export function isHoneypotTripped(input) {
  if (!input || typeof input !== 'object') return false;
  return String(input[HONEYPOT_FIELD] ?? '').trim().length > 0;
}

export function containsSpamLinks(text) {
  return SPAM_URL_PATTERN.test(String(text || ''));
}

export function normalizeDuplicateText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Issues an invisible HMAC-signed single-use form token bound to the action,
 * invitation slug, issuance time, and browser User-Agent fingerprint.
 */
export async function issueFormToken(c, { action, slug = '' }) {
  const cleanAction = action === 'feedback' ? 'feedback' : 'greeting';
  const cleanSlug = cleanAction === 'greeting' ? normalizeSlug(slug) : 'home';
  const payload = {
    v: 1,
    act: cleanAction,
    slg: cleanSlug,
    iat: Date.now(),
    jti: randomHex(12),
    uah: await userAgentFingerprint(c),
    pb: FORM_TOKEN_POW_BITS,
  };
  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const sigB64 = await signPayload(c.env, payloadB64);
  return `${payloadB64}.${sigB64}`;
}

async function isNonceConsumed(jti) {
  const now = Date.now();
  pruneUsedNonces(now);
  const memExp = USED_NONCES.get(jti);
  if (memExp && memExp > now) return true;

  const edgeCache = globalThis.caches?.default;
  if (edgeCache) {
    try {
      const cacheKey = new Request(`https://daymoment-nonce.local/used/${encodeURIComponent(jti)}`);
      if (await edgeCache.match(cacheKey)) return true;
    } catch {
      // Ignore edge cache read failures and continue with in-memory set.
    }
  }
  return false;
}

export async function consumeFormTokenNonce(c, payload) {
  const jti = String(payload?.jti || '').trim();
  if (!jti) return;
  const now = Date.now();
  const remainingMs = Math.max(60_000, MAX_TOKEN_AGE_MS - Math.max(0, now - Number(payload.iat || now)));
  USED_NONCES.set(jti, now + remainingMs);

  const edgeCache = globalThis.caches?.default;
  if (edgeCache) {
    const ttlSec = Math.max(60, Math.ceil(remainingMs / 1000));
    const cacheKey = new Request(`https://daymoment-nonce.local/used/${encodeURIComponent(jti)}`);
    const putPromise = edgeCache
      .put(
        cacheKey,
        new Response('1', {
          headers: { 'Cache-Control': `public, max-age=${ttlSec}` },
        }),
      )
      .catch(() => {});
    if (c.executionCtx?.waitUntil) {
      c.executionCtx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }
}

/**
 * Verifies the invisible HMAC token, minimum human fill time, User-Agent match,
 * single-use nonce availability, and lightweight client proof-of-work.
 */
export async function verifyFormToken(c, { token, powNonce, action, slug = '' }) {
  const rawToken = String(token || '').trim();
  const parts = rawToken.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return {
      ok: false,
      status: 403,
      code: 'FORM_TOKEN_MISSING',
      message: 'Sesi form tidak valid. Muat ulang halaman lalu coba kirim lagi.',
    };
  }

  const [payloadB64, sigB64] = parts;
  const expectedSig = await signPayload(c.env, payloadB64);
  if (!constantTimeEqual(sigB64, expectedSig)) {
    return {
      ok: false,
      status: 403,
      code: 'FORM_TOKEN_INVALID',
      message: 'Verifikasi form tidak valid. Muat ulang halaman lalu coba kirim lagi.',
    };
  }

  let payload;
  try {
    const decoded = new TextDecoder().decode(base64UrlToBytes(payloadB64));
    payload = JSON.parse(decoded);
  } catch {
    return {
      ok: false,
      status: 403,
      code: 'FORM_TOKEN_MALFORMED',
      message: 'Verifikasi form tidak valid. Muat ulang halaman lalu coba kirim lagi.',
    };
  }

  const expectedAction = action === 'feedback' ? 'feedback' : 'greeting';
  const expectedSlug = expectedAction === 'greeting' ? normalizeSlug(slug) : 'home';
  if (payload?.v !== 1 || payload.act !== expectedAction || payload.slg !== expectedSlug || !payload.jti) {
    return {
      ok: false,
      status: 403,
      code: 'FORM_TOKEN_MISMATCH',
      message: 'Sesi form tidak cocok dengan halaman ini. Muat ulang halaman lalu coba lagi.',
    };
  }

  const currentUah = await userAgentFingerprint(c);
  if (!constantTimeEqual(payload.uah, currentUah)) {
    return {
      ok: false,
      status: 403,
      code: 'FORM_TOKEN_CLIENT_MISMATCH',
      message: 'Verifikasi sesi browser gagal. Muat ulang halaman lalu coba lagi.',
    };
  }

  const now = Date.now();
  const ageMs = now - Number(payload.iat || 0);
  if (!Number.isFinite(ageMs) || ageMs < 0) {
    return {
      ok: false,
      status: 403,
      code: 'FORM_TOKEN_INVALID_TIME',
      message: 'Sesi form tidak valid. Muat ulang halaman lalu coba lagi.',
    };
  }

  if (ageMs > MAX_TOKEN_AGE_MS) {
    return {
      ok: false,
      status: 403,
      code: 'FORM_TOKEN_EXPIRED',
      message: 'Sesi halaman telah kedaluwarsa. Muat ulang halaman untuk mengirim.',
    };
  }

  const minFill = MIN_FILL_MS[expectedAction] ?? 2000;
  if (ageMs < minFill) {
    return {
      ok: false,
      status: 429,
      code: 'FORM_SUBMIT_TOO_FAST',
      message: 'Terlalu cepat! Mohon tunggu beberapa detik sebelum mengirim.',
    };
  }

  const nonceStr = String(powNonce ?? '').trim();
  if (!nonceStr || nonceStr.length > 32) {
    return {
      ok: false,
      status: 403,
      code: 'FORM_PROOF_MISSING',
      message: 'Verifikasi keamanan belum lengkap. Muat ulang halaman lalu coba lagi.',
    };
  }

  const powBits = Math.max(8, Math.min(20, Number(payload.pb) || FORM_TOKEN_POW_BITS));
  const proofDigest = await sha256Bytes(`${rawToken}:${nonceStr}`);
  if (!hasLeadingZeroBits(proofDigest, powBits)) {
    return {
      ok: false,
      status: 403,
      code: 'FORM_PROOF_INVALID',
      message: 'Verifikasi keamanan gagal. Muat ulang halaman lalu coba lagi.',
    };
  }

  if (await isNonceConsumed(payload.jti)) {
    return {
      ok: false,
      status: 409,
      code: 'FORM_TOKEN_USED',
      message: 'Form ini sudah pernah dikirim. Tunggu sebentar jika ingin mengirim ucapan baru.',
    };
  }

  return { ok: true, payload };
}

/**
 * Global database-backed spam, duplicate, and flood guard for guest greetings.
 * Works across all Cloudflare edge datacenters and rotating bot IPs.
 */
export async function checkGreetingDbSpamGuard(env, invitation, { guestName, message }) {
  if (!hasRealSupabaseConfig(env) || !invitation?.id) return { ok: true };

  const now = Date.now();
  const tenMinAgoIso = new Date(now - 10 * 60 * 1000).toISOString();
  const oneMinAgoMs = now - 60 * 1000;
  const isDemoSlug = /^demo-/i.test(String(invitation.slug || ''));

  const { data: recent, error } = await database(env)
    .from('guest_messages')
    .select('guest_name,message,created_at')
    .eq('invitation_id', invitation.id)
    .gte('created_at', tenMinAgoIso)
    .order('created_at', { ascending: false })
    .limit(35);

  if (error) {
    console.warn('Greeting spam guard read warning:', error.message);
    return { ok: true };
  }

  const rows = recent || [];
  const lastMinuteCount = rows.filter((row) => new Date(row.created_at).getTime() >= oneMinAgoMs).length;

  const maxPerMinute = isDemoSlug ? 2 : 10;
  const maxPerTenMinutes = isDemoSlug ? 5 : 30;
  if (lastMinuteCount >= maxPerMinute || rows.length >= maxPerTenMinutes) {
    return {
      ok: false,
      status: 429,
      code: 'GREETING_FLOOD_THROTTLED',
      message: 'Antrean ucapan sedang padat. Mohon coba kembali beberapa menit lagi.',
    };
  }

  const normMessage = normalizeDuplicateText(message);
  const normName = normalizeDuplicateText(guestName);

  let sameNameCount = 0;
  for (const row of rows) {
    const existingMsg = normalizeDuplicateText(row.message);
    if (normMessage && existingMsg && normMessage === existingMsg) {
      return {
        ok: false,
        status: 429,
        code: 'GREETING_DUPLICATE',
        message: 'Ucapan yang sama baru saja terkirim. Terima kasih atas doa Anda.',
      };
    }
    const existingName = normalizeDuplicateText(row.guest_name);
    if (normName && existingName && normName === existingName) {
      sameNameCount += 1;
    }
  }

  if (sameNameCount >= 2) {
    return {
      ok: false,
      status: 429,
      code: 'GREETING_NAME_RATE_LIMITED',
      message: 'Anda baru saja mengirim beberapa ucapan. Mohon tunggu beberapa menit.',
    };
  }

  return { ok: true };
}

/**
 * Global database-backed duplicate & flood guard for homepage feedback submissions.
 */
export async function checkFeedbackDbSpamGuard(env, { name, message }) {
  if (!hasRealSupabaseConfig(env)) return { ok: true };

  const tenMinAgoIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: recent, error } = await database(env)
    .from('feedback_messages')
    .select('name,message,created_at')
    .gte('created_at', tenMinAgoIso)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    if (!['42P01', 'PGRST205'].includes(error.code)) {
      console.warn('Feedback spam guard read warning:', error.message);
    }
    return { ok: true };
  }

  const rows = recent || [];
  if (rows.length >= 12) {
    return {
      ok: false,
      status: 429,
      code: 'FEEDBACK_FLOOD_THROTTLED',
      message: 'Terlalu banyak masukan masuk dalam waktu singkat. Coba lagi beberapa menit lagi.',
    };
  }

  const normMessage = normalizeDuplicateText(message);
  const normName = normalizeDuplicateText(name);
  let sameNameCount = 0;

  for (const row of rows) {
    if (normMessage && normalizeDuplicateText(row.message) === normMessage) {
      return {
        ok: false,
        status: 429,
        code: 'FEEDBACK_DUPLICATE',
        message: 'Masukan yang sama sudah diterima sebelumnya. Terima kasih!',
      };
    }
    if (normName && normalizeDuplicateText(row.name) === normName) {
      sameNameCount += 1;
    }
  }

  if (sameNameCount >= 2) {
    return {
      ok: false,
      status: 429,
      code: 'FEEDBACK_NAME_RATE_LIMITED',
      message: 'Masukan Anda sudah kami terima. Mohon tunggu beberapa menit sebelum mengirim lagi.',
    };
  }

  return { ok: true };
}
