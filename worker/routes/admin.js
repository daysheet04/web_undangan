import { Hono } from 'hono';
import { database } from '../lib/database.js';
import { sendAffiliateAccountStatusEmail, sendAffiliateProUpgradeReviewEmail, sendAffiliateReviewEmail, sendAffiliateVerificationEmail, sendAffiliateWithdrawalStatusEmail, sendComplimentaryOrderEmail, sendDemoLinkEmail } from '../lib/email.js';
import { cleanText, normalizePhone, orderCode, randomHex, RESERVED_SLUGS, validEmail, validPhone } from '../lib/helpers.js';
import {
  ADMIN_DEMO_NOTE_MARKER,
  buildDemoInitialInvitationFields,
  buildDemoSlugBase,
  collectInvitationR2Keys,
  DEMO_PLACEHOLDER_EMAIL,
  deleteR2KeysAndCache,
  demoActiveUntilIso,
  extractR2Key,
  hasRealDemoRecipientEmail,
  isAdminDemoOrder,
} from '../lib/demoLinks.js';
import { allTemplates, canonicalTemplateCode, demoTemplates, findActiveSlugConflict, hasRealSupabaseConfig } from '../lib/repositories.js';
import { extractVintageColorsFromPayload } from '../../src/lib/vintageThemeColors.js';
import { extractThemeColorsForPersistence } from '../../src/lib/islamicThemeConfig.js';
import {
  deleteTemplateGalleryPhoto,
  deleteTemplateMusic,
  deleteTemplatePackagePhoto,
  getTemplateDemoData,
  saveTemplateDemoData,
  uploadTemplateCouplePhoto,
  uploadTemplateGalleryPhoto,
  uploadTemplateMusic,
  uploadTemplatePackagePhoto,
} from '../lib/templateDemoStore.js';
import { servePublicR2Media, validImageFile } from '../lib/mediaValidation.js';
import {
  clampCommissionPercent,
  deleteAffiliateCustomCommissionsFallback,
  getAffiliateCustomCommissions,
  getAffiliateCustomCommissionsMap,
  resolveAffiliateCommissionPercent,
  saveAffiliateCustomCommissions,
} from '../lib/affiliateCommissions.js';
import { summarizeAffiliateFirstOrderStatus } from '../lib/affiliateFirstOrderBonus.js';
import { buildZipArchive } from '../lib/zipBuilder.js';

const admin = new Hono();
const DEMO_STATE = globalThis.__daymoment_demo_state__ || { orders: new Map() };
const ADMIN_COOKIE = 'daymoment_admin';
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;
const encoder = new TextEncoder();

globalThis.__daymoment_demo_state__ = DEMO_STATE;

function publicAppUrl(env, path = '/') {
  const base = String(env.PUBLIC_APP_URL || env.APP_URL || '').replace(/\/$/, '');
  const normalizedPath = String(path).startsWith('/') ? String(path) : `/${path}`;
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

function templateCoverUrl(env, thumbnail) {
  const source = String(thumbnail || '').trim();
  if (!source) return null;
  if (/^https?:\/\//i.test(source)) return source;
  if (source.startsWith('/')) return publicAppUrl(env, source);
  // R2 preview uploads belong to the admin Worker's own binding while running
  // locally. Serving them through the authenticated admin API prevents a
  // local upload from accidentally being read from the production bucket.
  return `/api/admin/media/${source.replace(/^\/+/, '')}`;
}

function adminTemplate(env, template) {
  return {
    ...template,
    thumbnail_url: templateCoverUrl(env, template.thumbnail),
    phone_cover_url: templateCoverUrl(env, template.phone_cover),
  };
}

function cleanTemplateField(value, maxLength) {
  return String(value || '').trim().replace(/\s+/g, ' ').slice(0, maxLength);
}

function cleanMultilineTemplateField(value, maxLength) {
  return String(value || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim().replace(/[ \t]+/g, ' '))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength);
}

function normalizeAffiliatePhone(value) {
  const raw = String(value || '').trim().replace(/[\s().-]/g, '');
  if (raw.startsWith('+')) return `+${raw.slice(1).replace(/\D/g, '')}`.slice(0, 24);
  return raw.replace(/\D/g, '').slice(0, 24);
}

function imageExtension(file) {
  return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type] || 'bin';
}

function base64Url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomToken(bytes = 32) {
  return base64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function affiliateAppUrl(c, path = '/') {
  const requestUrl = new URL(c.req.url);
  const local = ['localhost', '127.0.0.1'].includes(requestUrl.hostname);
  const base = local
    ? `${requestUrl.protocol}//${requestUrl.hostname}:8082`
    : String(c.env.AFFILIATE_APP_URL || 'https://affiliate.daymoment.id').replace(/\/$/, '');
  return `${base}${String(path).startsWith('/') ? path : `/${path}`}`;
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  return Uint8Array.from(atob(normalized), (character) => character.charCodeAt(0));
}

async function signature(value, secret) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  return { key, bytes: await crypto.subtle.sign('HMAC', key, encoder.encode(value)) };
}

async function createSession(secret) {
  const payload = `admin.${Date.now()}`;
  const { bytes } = await signature(payload, secret);
  return `${base64Url(encoder.encode(payload))}.${base64Url(bytes)}`;
}

const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const ADMIN_LOGIN_MAX_FAILS = 5;
const adminLoginFailures = new Map();

function constantTimeBytesEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function verifyAdminPassword(candidate, configured) {
  const [candidateDigest, configuredDigest] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(String(candidate || ''))),
    crypto.subtle.digest('SHA-256', encoder.encode(String(configured || ''))),
  ]);
  return constantTimeBytesEqual(new Uint8Array(candidateDigest), new Uint8Array(configuredDigest));
}

function adminLoginRateKey(c) {
  const ip = cleanText(c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For')?.split(',')[0] || '', 80) || 'local';
  return `https://daymoment-rate.local/admin-login/${encodeURIComponent(ip)}`;
}

async function readAdminLoginAttempts(key) {
  const now = Date.now();
  const mem = adminLoginFailures.get(key);
  if (mem && now < mem.resetAt) return mem;
  if (mem && now >= mem.resetAt) adminLoginFailures.delete(key);

  const edgeCache = globalThis.caches?.default;
  if (edgeCache) {
    const cached = await edgeCache.match(new Request(key));
    if (cached) {
      const parsed = await cached.json().catch(() => null);
      if (parsed && now < parsed.resetAt) return parsed;
    }
  }
  return { count: 0, resetAt: now + ADMIN_LOGIN_WINDOW_MS };
}

async function writeAdminLoginAttempts(c, key, state) {
  const ttlSeconds = Math.max(1, Math.ceil((state.resetAt - Date.now()) / 1000));
  adminLoginFailures.set(key, state);
  const edgeCache = globalThis.caches?.default;
  if (edgeCache) {
    const putPromise = edgeCache.put(
      new Request(key),
      new Response(JSON.stringify(state), { headers: { 'Cache-Control': `max-age=${ttlSeconds}` } }),
    );
    try { c.executionCtx.waitUntil(putPromise); } catch { await putPromise; }
  }
}

async function validSession(request, secret) {
  if (!secret) return false;
  try {
    const cookie = request.headers.get('Cookie') || '';
    const value = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${ADMIN_COOKIE}=`))?.slice(ADMIN_COOKIE.length + 1);
    if (!value) return false;
    const [encodedPayload, encodedSignature] = value.split('.');
    if (!encodedPayload || !encodedSignature) return false;
    const payload = new TextDecoder().decode(decodeBase64Url(encodedPayload));
    const timestamp = Number(payload.split('.')[1]);
    if (!Number.isFinite(timestamp) || Date.now() - timestamp > SESSION_TTL) return false;
    const { key } = await signature(payload, secret);
    return await crypto.subtle.verify('HMAC', key, decodeBase64Url(encodedSignature), encoder.encode(payload));
  } catch {
    return false;
  }
}

function cookieOptions(request, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${ADMIN_COOKIE}=; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

admin.post('/admin/login', async (c) => {
  const configuredPassword = String(c.env.ADMIN_PASSWORD || '');
  if (!configuredPassword) return c.json({ ok: false, message: 'ADMIN_PASSWORD belum dikonfigurasi di environment server.' }, 503);

  const rateKey = adminLoginRateKey(c);
  const attempts = await readAdminLoginAttempts(rateKey);
  if (attempts.count >= ADMIN_LOGIN_MAX_FAILS) {
    const retryAfter = Math.max(1, Math.ceil((attempts.resetAt - Date.now()) / 1000));
    c.header('Retry-After', String(retryAfter));
    return c.json({ ok: false, message: `Terlalu banyak percobaan login. Coba lagi dalam ${Math.max(1, Math.ceil(retryAfter / 60))} menit.` }, 429);
  }

  const input = await c.req.json().catch(() => ({}));
  const validPassword = await verifyAdminPassword(input.password, configuredPassword);
  if (!validPassword) {
    await writeAdminLoginAttempts(c, rateKey, { count: attempts.count + 1, resetAt: attempts.resetAt });
    return c.json({ ok: false, message: 'Password admin salah.' }, 401);
  }

  adminLoginFailures.delete(rateKey);
  const edgeCache = globalThis.caches?.default;
  if (edgeCache) {
    try { c.executionCtx.waitUntil(edgeCache.delete(new Request(rateKey))); } catch {}
  }

  const response = c.json({ ok: true, authenticated: true });
  response.headers.set('Set-Cookie', `${ADMIN_COOKIE}=${await createSession(configuredPassword)}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL}${new URL(c.req.url).protocol === 'https:' ? '; Secure' : ''}`);
  return response;
});

admin.post('/admin/logout', (c) => {
  const response = c.json({ ok: true, authenticated: false });
  response.headers.set('Set-Cookie', cookieOptions(c.req.raw, 0));
  return response;
});

admin.get('/admin/session', async (c) => c.json({ ok: true, authenticated: await validSession(c.req.raw, String(c.env.ADMIN_PASSWORD || '')) }));

admin.use('/admin/*', async (c, next) => {
  if (['/api/admin/login', '/api/admin/logout', '/api/admin/session'].includes(c.req.path) || c.req.path.startsWith('/api/admin/media/') || c.req.method === 'OPTIONS') return next();
  if (!await validSession(c.req.raw, String(c.env.ADMIN_PASSWORD || ''))) return c.json({ ok: false, message: 'Login admin diperlukan.' }, 401);
  return next();
});

function demoOrders(env) {
  return [...(DEMO_STATE.orders.values?.() || [])].map((order) => {
    const activeUntil = order.active_until ? new Date(order.active_until) : null;
    const websiteActive = order.status === 'published' && Boolean(order.published_at) && Boolean(order.website_active ?? order.is_active) && Boolean(activeUntil) && activeUntil > new Date();
    return ({
    id: order.id,
    order_code: order.order_code,
    customer_name: order.customer_name,
    customer_email: order.customer_email,
    customer_phone: order.customer_phone,
    referral_name: order.referral_name || '',
    referral_amount: Number(order.referral_amount || 0),
    affiliate_id: order.affiliate_id || null,
    affiliate_name: order.affiliate_name || order.affiliate?.full_name || null,
    affiliate_email: order.affiliate_email || order.affiliate?.email || null,
    affiliate_referral_code: order.affiliate_referral_code || order.affiliate?.referral_code || null,
    affiliate_status: order.affiliate_status || order.affiliate?.status || null,
    affiliate_commission_percent: Number(order.affiliate_commission_percent || 0),
    affiliate_commission_amount: Number(order.affiliate_commission_amount || order.referral_amount || 0),
    order_source: order.order_source || 'customer',
    complimentary_note: order.complimentary_note || '',
    template_name: order.template_name,
    template_code: order.template_code,
    package_name: order.package_name,
    package_code: order.package_code,
    payment_status: order.payment_status,
    paid_at: order.paid_at || null,
    gateway: order.gateway || null,
    transaction_id: order.transaction_id || null,
    gateway_order_id: order.gateway_order_id || null,
    status: order.status,
    website_active: websiteActive,
    website_enabled: Boolean(order.website_enabled ?? order.is_active ?? order.website_active),
    active_until: order.active_until || null,
    slug: order.slug || null,
    published_at: order.published_at || null,
    editor_url: order.payment_status === 'paid' && order.editor_token ? publicAppUrl(env, `/edit/${order.editor_token}`) : null,
    website_url: order.slug ? publicAppUrl(env, `/${order.slug}`) : null,
    package_price: Number(order.package_price || 0),
    payment_amount: Number(order.payment_amount ?? (order.order_source === 'admin_free' ? 0 : order.package_price) ?? 0),
    editor_email_sent_at: order.editor_email_sent_at || null,
    created_at: order.created_at || new Date().toISOString(),
    });
  });
}

async function adminOrders(env) {
  if (!hasRealSupabaseConfig(env)) return demoOrders(env);
  const db = database(env);
  const [orderResult, invitationResult, paymentResult] = await Promise.all([
    db.from('orders').select('*').order('created_at', { ascending: false }),
    db.from('invitations').select('order_id,is_active,active_until,slug,published_at'),
    db.from('payments').select('order_id,amount,status,paid_at,gateway,transaction_id,gateway_order_id'),
  ]);
  if (orderResult.error) throw orderResult.error;
  if (invitationResult.error) throw invitationResult.error;
  if (paymentResult.error) throw paymentResult.error;

  const templateIds = [...new Set((orderResult.data || []).map((order) => order.template_id).filter(Boolean))];
  const packageIds = [...new Set((orderResult.data || []).map((order) => order.package_id).filter(Boolean))];
  const affiliateIds = [...new Set((orderResult.data || []).map((order) => order.affiliate_id).filter(Boolean))];
  const templateMap = new Map();
  const packageMap = new Map();
  const affiliateMap = new Map();

  const [templateRes, packageRes, affiliateRes] = await Promise.all([
    templateIds.length
      ? db.from('templates').select('id,code,name,category').in('id', templateIds)
      : Promise.resolve({ data: [], error: null }),
    packageIds.length
      ? db.from('template_packages').select('id,code,name,price,gallery_limit,has_music,has_gift,has_wishes').in('id', packageIds)
      : Promise.resolve({ data: [], error: null }),
    affiliateIds.length
      ? db.from('affiliate_accounts').select('id,full_name,email,referral_code,status').in('id', affiliateIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (templateRes.error) throw templateRes.error;
  if (packageRes.error) throw packageRes.error;
  if (affiliateRes.error) throw affiliateRes.error;

  (templateRes.data || []).forEach((item) => templateMap.set(item.id, item));
  (packageRes.data || []).forEach((item) => packageMap.set(item.id, item));
  (affiliateRes.data || []).forEach((item) => affiliateMap.set(item.id, item));

  const invitations = new Map((invitationResult.data || []).map((item) => [item.order_id, item]));
  const payments = new Map((paymentResult.data || []).map((item) => [item.order_id, item]));
  return (orderResult.data || []).map((order) => {
    const template = templateMap.get(order.template_id) || {};
    const packageInfo = packageMap.get(order.package_id) || {};
    const payment = payments.get(order.id) || {};
    const invitation = invitations.get(order.id) || {};
    const affiliate = affiliateMap.get(order.affiliate_id) || null;
    const packagePrice = Number(packageInfo.price ?? order.package_price ?? 0);
    const activeUntil = invitation.active_until ? new Date(invitation.active_until) : null;
    return {
      ...order,
      template_code: template.code || null,
      template_name: template.name || null,
      template_category: template.category || null,
      package_code: packageInfo.code || null,
      package_name: packageInfo.name || null,
      package_price: packagePrice,
      affiliate_name: affiliate?.full_name || null,
      affiliate_email: affiliate?.email || null,
      affiliate_referral_code: affiliate?.referral_code || null,
      affiliate_status: affiliate?.status || null,
      affiliate_commission_percent: Number(order.affiliate_commission_percent || 0),
      affiliate_commission_amount: Number(order.affiliate_commission_amount || 0),
      gallery_limit: packageInfo.gallery_limit ?? null,
      has_music: Boolean(packageInfo.has_music),
      has_gift: Boolean(packageInfo.has_gift),
      has_wishes: Boolean(packageInfo.has_wishes),
      website_active: order.status === 'published' && Boolean(invitation.published_at) && invitation.is_active === true && Boolean(activeUntil) && activeUntil > new Date(),
      website_enabled: invitation.is_active === true,
      active_until: invitation.active_until || null,
      slug: invitation.slug || null,
      published_at: invitation.published_at || null,
      payment_amount: Number(payment.amount ?? packagePrice ?? 0),
      payment_record_status: payment.status || order.payment_record_status,
      paid_at: payment.paid_at || null,
      gateway: payment.gateway || null,
      transaction_id: payment.transaction_id || null,
      gateway_order_id: payment.gateway_order_id || null,
      editor_url: order.payment_status === 'paid' && order.editor_token ? publicAppUrl(env, `/edit/${order.editor_token}`) : null,
      website_url: invitation.slug ? publicAppUrl(env, `/${invitation.slug}`) : null,
    };
  });
}

async function adminAffiliateOptions(env) {
  if (!hasRealSupabaseConfig(env)) {
    const unique = new Map();
    for (const order of demoOrders(env)) {
      if (!order.affiliate_id || unique.has(order.affiliate_id)) continue;
      unique.set(order.affiliate_id, {
        id: order.affiliate_id,
        full_name: order.affiliate_name || order.referral_name || 'Affiliate',
        email: order.affiliate_email || '',
        referral_code: order.affiliate_referral_code || '',
        status: order.affiliate_status || 'active',
      });
    }
    return [...unique.values()];
  }
  const { data, error } = await database(env).from('affiliate_accounts')
    .select('id,full_name,email,referral_code,status')
    .in('status', ['active', 'suspended'])
    .order('full_name', { ascending: true });
  if (error) throw error;
  return data || [];
}

admin.get('/admin/summary', async (c) => {
  const db = hasRealSupabaseConfig(c.env) ? database(c.env) : null;
  const [
    allOrders,
    templates,
    affiliateOptions,
    templateCountRes,
    withdrawalRes,
    affiliateRes,
  ] = await Promise.all([
    adminOrders(c.env),
    allTemplates(c.env),
    adminAffiliateOptions(c.env),
    db
      ? db.from('templates').select('id', { count: 'exact', head: true })
      : Promise.resolve({ count: null, error: null }),
    db
      ? (async () => {
          try {
            return await db.from('affiliate_withdrawals')
              .select('id,affiliate_id,amount,fee_percent,fee_amount,net_amount,payout_method,provider,account_name,account_number,status,admin_note,requested_at,processed_at,updated_at')
              .order('requested_at', { ascending: false })
              .limit(1000);
          } catch (extraErr) {
            console.warn('Non-fatal: failed to fetch admin summary withdrawals', extraErr);
            return { data: [] };
          }
        })()
      : Promise.resolve({ data: [] }),
    db
      ? (async () => {
          try {
            return await db.from('affiliate_accounts')
              .select('id,email,full_name,phone,nik,referral_code,status,account_tier,pro_source,created_at,updated_at')
              .order('created_at', { ascending: false })
              .limit(1000);
          } catch (extraErr) {
            console.warn('Non-fatal: failed to fetch admin summary affiliates', extraErr);
            return { data: [] };
          }
        })()
      : Promise.resolve({ data: [] }),
  ]);

  if (templateCountRes?.error) throw templateCountRes.error;
  const templateCount = db ? (templateCountRes.count || 0) : templates.length;

  const demoLinks = allOrders.filter(isAdminDemoOrder);
  const orders = allOrders.filter((order) => !isAdminDemoOrder(order));
  const salesOrders = orders.filter((order) => order.order_source !== 'admin_free');
  const paidOrders = salesOrders.filter((order) => order.payment_status === 'paid');
  const summary = {
    total_orders: salesOrders.length,
    total_paid: paidOrders.length,
    total_published: salesOrders.filter((order) => order.status === 'published').length,
    total_templates: templateCount,
    total_revenue: paidOrders.reduce((total, order) => total + Number(order.payment_amount ?? order.package_price ?? 0), 0),
    total_pending: salesOrders.filter((order) => order.payment_status === 'pending').length,
    total_inactive: salesOrders.filter((order) => order.website_active === false).length,
  };
  const revenueByDate = paidOrders.reduce((items, order) => {
    const date = String(order.paid_at || order.created_at || '').slice(0, 10);
    if (!date) return items;
    items[date] = (items[date] || 0) + Number(order.payment_amount ?? order.package_price ?? 0);
    return items;
  }, {});
  const referralSummary = Object.values(salesOrders.reduce((items, order) => {
    const name = String(order.referral_name || '').trim() || 'Tanpa referral';
    if (!items[name]) items[name] = { name, orders: 0, revenue: 0 };
    items[name].orders += 1;
    if (order.payment_status === 'paid') items[name].revenue += Number(order.payment_amount ?? order.package_price ?? 0);
    return items;
  }, {})).sort((a, b) => b.revenue - a.revenue || b.orders - a.orders);

  const affiliates = affiliateRes?.data || [];
  const affMap = new Map(affiliates.map((a) => [a.id, a]));
  const withdrawals = (withdrawalRes?.data || []).map((w) => ({
    ...w,
    amount: Number(w.amount || 0),
    fee_percent: Number(w.fee_percent || 0),
    fee_amount: Number(w.fee_amount || 0),
    net_amount: Number(w.net_amount || w.amount || 0),
    affiliate: affMap.get(w.affiliate_id) || null,
  }));

  return c.json({
    ok: true,
    summary,
    orders,
    demo_links: demoLinks,
    withdrawals,
    affiliates,
    templates: templates.map((template) => adminTemplate(c.env, template)),
    affiliate_options: affiliateOptions,
    revenue_by_date: revenueByDate,
    referral_summary: referralSummary,
    mode: hasRealSupabaseConfig(c.env) ? 'database' : 'demo'
  });
});

admin.get('/admin/orders', async (c) => {
  const allOrders = await adminOrders(c.env);
  return c.json({ ok: true, orders: allOrders.filter((order) => !isAdminDemoOrder(order)), mode: hasRealSupabaseConfig(c.env) ? 'database' : 'demo' });
});

async function nextAvailableDemoSlug(env, template, selectedPackage) {
  const base = buildDemoSlugBase(template, selectedPackage);
  const db = hasRealSupabaseConfig(env) ? database(env) : null;
  const isSlugBusy = async (candidate) => {
    if (!candidate || RESERVED_SLUGS.has(candidate)) return true;
    const conflict = await findActiveSlugConflict(env, candidate);
    if (conflict) return true;
    if (db) {
      const { data } = await db.from('invitations').select('id').eq('slug', candidate).limit(1);
      if (data && data.length > 0) return true;
    } else {
      const demoTaken = [...(DEMO_STATE.orders.values?.() || [])].some((item) => item.slug === candidate);
      if (demoTaken) return true;
    }
    return false;
  };
  if (!(await isSlugBusy(base))) return base;
  for (let i = 2; i <= 50; i += 1) {
    const candidate = `${base.slice(0, 110)}-${i}`;
    if (!(await isSlugBusy(candidate))) return candidate;
  }
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = `${base.slice(0, 108)}-${randomHex(2)}`;
    if (!(await isSlugBusy(candidate))) return candidate;
  }
  return `${base.slice(0, 104)}-${randomHex(4)}`;
}

admin.get('/admin/demo-links', async (c) => {
  const demoLinks = (await adminOrders(c.env)).filter(isAdminDemoOrder);
  return c.json({ ok: true, demo_links: demoLinks, mode: hasRealSupabaseConfig(c.env) ? 'database' : 'demo' });
});

admin.post('/admin/demo-links', async (c) => {
  const input = await c.req.json().catch(() => ({}));
  const templateCode = cleanText(input.template_code, 50);
  const packageCode = cleanText(input.package_code, 30);
  const rawEmail = cleanText(input.customer_email, 254).toLowerCase();

  const templates = await allTemplates(c.env);
  const template = templates.find((item) => item.code === templateCode || canonicalTemplateCode(item.code) === canonicalTemplateCode(templateCode));
  const selectedPackage = template?.packages?.find((item) => item.code === packageCode);
  const errors = {};
  if (!template) errors.template_code = 'Pilih nama template yang tersedia.';
  if (!selectedPackage) errors.package_code = 'Pilih kategori / paket yang tersedia.';
  if (rawEmail && !validEmail(rawEmail)) errors.customer_email = 'Masukkan alamat email yang valid.';
  if (Object.keys(errors).length) {
    return c.json({ ok: false, message: errors.customer_email || 'Pilih template dan kategori terlebih dahulu.', errors }, 422);
  }

  const nowDate = new Date();
  const now = nowDate.toISOString();
  const activeUntil = demoActiveUntilIso(nowDate);
  const code = `DEMO-${randomHex(4).toUpperCase()}`;
  const editorToken = randomHex(32);
  const slug = await nextAvailableDemoSlug(c.env, template, selectedPackage);
  const customerName = `Demo · ${template.name} (${selectedPackage.name})`;
  const storedEmail = rawEmail || DEMO_PLACEHOLDER_EMAIL;
  const starterFields = buildDemoInitialInvitationFields(nowDate);

  if (!hasRealSupabaseConfig(c.env)) {
    DEMO_STATE.orders.set(code, {
      id: `demo-${code}`,
      order_code: code,
      customer_name: customerName,
      customer_email: storedEmail,
      customer_phone: '6280000000000',
      template_id: template.id,
      template_code: template.code,
      template_name: template.name,
      template_category: template.category,
      package_id: selectedPackage.id,
      package_code: selectedPackage.code,
      package_name: selectedPackage.name,
      package_price: Number(selectedPackage.price || 0),
      gallery_limit: selectedPackage.gallery_limit ?? 2,
      has_music: Boolean(selectedPackage.has_music),
      has_gift: Boolean(selectedPackage.has_gift),
      has_wishes: Boolean(selectedPackage.has_wishes),
      editor_token: editorToken,
      status: 'published',
      payment_status: 'paid',
      payment_amount: 0,
      paid_at: now,
      gateway: 'admin_demo',
      transaction_id: code,
      order_source: 'admin_free',
      complimentary_note: ADMIN_DEMO_NOTE_MARKER,
      referral_name: null,
      referral_amount: 0,
      slug,
      is_active: true,
      website_active: true,
      website_enabled: true,
      published_at: now,
      active_until: activeUntil,
      created_at: now,
      updated_at: now,
      ...starterFields,
    });
  } else {
    const db = database(c.env);
    const { data: insertedOrder, error: orderError } = await db.from('orders').insert({
      order_code: code,
      template_id: template.id,
      package_id: selectedPackage.id,
      customer_name: customerName,
      customer_phone: '6280000000000',
      customer_email: storedEmail,
      editor_token: editorToken,
      status: 'published',
      payment_status: 'paid',
      order_source: 'admin_free',
      complimentary_note: ADMIN_DEMO_NOTE_MARKER,
    }).select('id').single();
    if (orderError) throw orderError;

    try {
      const { error: paymentError } = await db.from('payments').insert({
        order_id: insertedOrder.id,
        gateway: 'admin_demo',
        transaction_id: code,
        amount: 0,
        status: 'paid',
        paid_at: now,
      });
      if (paymentError) throw paymentError;

      const { error: invError } = await db.from('invitations').insert({
        order_id: insertedOrder.id,
        slug,
        is_active: true,
        published_at: now,
        active_until: activeUntil,
        ...starterFields,
      });
      if (invError) throw invError;
    } catch (childErr) {
      await db.from('orders').delete().eq('id', insertedOrder.id).catch(() => {});
      throw childErr;
    }
  }

  let created = (await adminOrders(c.env)).find((item) => item.order_code === code);
  const editorUrl = created?.editor_url || publicAppUrl(c.env, `/edit/${encodeURIComponent(editorToken)}`);
  const websiteUrl = created?.website_url || publicAppUrl(c.env, `/${encodeURIComponent(slug)}`);

  let emailSent = false;
  let emailWarning = '';
  if (hasRealDemoRecipientEmail(storedEmail)) {
    try {
      const sent = await sendDemoLinkEmail(c.env, {
        order_code: code,
        customer_email: storedEmail,
        template_name: template.name,
        package_name: selectedPackage.name,
        slug,
      }, websiteUrl, editorUrl);
      emailSent = sent?.skipped !== true;
      if (!emailSent) emailWarning = 'SMTP belum dikonfigurasi, email link demo belum terkirim.';
    } catch (emailError) {
      console.error('Demo link email failed:', emailError.message);
      emailWarning = 'Link demo berhasil dibuat, tetapi email gagal dikirim. Gunakan tombol Kirim Email untuk mencoba ulang.';
    }

    if (emailSent) {
      if (!hasRealSupabaseConfig(c.env)) {
        const stored = DEMO_STATE.orders.get(code);
        if (stored) stored.editor_email_sent_at = now;
      } else {
        const db = database(c.env);
        const { error: stampError } = await db.from('orders').update({ editor_email_sent_at: now }).eq('order_code', code);
        if (stampError) console.error('Demo email timestamp failed:', stampError.message);
      }
      created = { ...(created || {}), editor_email_sent_at: now };
    }
  }

  const baseMessage = `Link demo ${template.name} (${selectedPackage.name}) berhasil dibuat dan otomatis dipublish.`;
  const fullMessage = hasRealDemoRecipientEmail(storedEmail)
    ? (emailSent ? `${baseMessage} Email link demo terkirim ke ${storedEmail}.` : `${baseMessage} (${emailWarning})`)
    : baseMessage;

  return c.json({
    ok: true,
    email_sent: emailSent,
    demo_link: {
      ...(created || {}),
      order_code: code,
      customer_email: storedEmail,
      slug,
      slug_locked: true,
      editor_url: editorUrl,
      website_url: websiteUrl,
    },
    message: fullMessage,
  }, 201);
});

admin.patch('/admin/demo-links/:code', async (c) => {
  const code = cleanText(c.req.param('code'), 64);
  if (!code) return c.json({ ok: false, message: 'Kode link demo tidak valid.' }, 400);

  const input = await c.req.json().catch(() => ({}));
  const templateCode = cleanText(input.template_code, 50);
  const packageCode = cleanText(input.package_code, 30);
  const hasEmailField = Object.hasOwn(input, 'customer_email');
  const rawEmail = hasEmailField ? cleanText(input.customer_email, 254).toLowerCase() : '';

  const templates = await allTemplates(c.env);
  const template = templates.find((item) => item.code === templateCode || canonicalTemplateCode(item.code) === canonicalTemplateCode(templateCode));
  const selectedPackage = template?.packages?.find((item) => item.code === packageCode);
  const errors = {};
  if (!template) errors.template_code = 'Pilih nama template yang tersedia.';
  if (!selectedPackage) errors.package_code = 'Pilih kategori / paket yang tersedia.';
  if (hasEmailField && rawEmail && !validEmail(rawEmail)) errors.customer_email = 'Masukkan alamat email yang valid.';
  if (Object.keys(errors).length) {
    return c.json({ ok: false, message: errors.customer_email || 'Periksa kembali data link demo.', errors }, 422);
  }

  const now = new Date().toISOString();
  const nextCustomerName = `Demo · ${template.name} (${selectedPackage.name})`;
  let existingSlug = null;
  let emailChanged = false;

  if (!hasRealSupabaseConfig(c.env)) {
    const existing = DEMO_STATE.orders.get(code);
    if (!existing || !isAdminDemoOrder(existing)) {
      return c.json({ ok: false, message: 'Link demo tidak ditemukan.' }, 404);
    }
    const nextEmail = hasEmailField ? (rawEmail || DEMO_PLACEHOLDER_EMAIL) : (existing.customer_email || DEMO_PLACEHOLDER_EMAIL);
    emailChanged = nextEmail.toLowerCase() !== String(existing.customer_email || '').trim().toLowerCase();
    existingSlug = existing.slug || null;
    Object.assign(existing, {
      template_id: template.id,
      template_code: template.code,
      template_name: template.name,
      template_category: template.category,
      package_id: selectedPackage.id,
      package_code: selectedPackage.code,
      package_name: selectedPackage.name,
      package_price: Number(selectedPackage.price || 0),
      gallery_limit: selectedPackage.gallery_limit ?? 2,
      has_music: Boolean(selectedPackage.has_music),
      has_gift: Boolean(selectedPackage.has_gift),
      has_wishes: Boolean(selectedPackage.has_wishes),
      customer_name: nextCustomerName,
      customer_email: nextEmail,
      editor_email_sent_at: emailChanged ? null : (existing.editor_email_sent_at || null),
      updated_at: now,
    });
  } else {
    const db = database(c.env);
    const { data: order, error: orderReadError } = await db.from('orders')
      .select('id,order_code,customer_email,complimentary_note,order_source')
      .eq('order_code', code)
      .maybeSingle();
    if (orderReadError) throw orderReadError;
    if (!order) return c.json({ ok: false, message: 'Link demo tidak ditemukan.' }, 404);

    let payment = null;
    try {
      const { data: payRow } = await db.from('payments').select('gateway').eq('order_id', order.id).maybeSingle();
      payment = payRow || null;
    } catch {}
    if (!isAdminDemoOrder({ ...order, gateway: payment?.gateway })) {
      return c.json({ ok: false, message: 'Data yang dipilih bukan link demo.' }, 400);
    }

    const nextEmail = hasEmailField ? (rawEmail || DEMO_PLACEHOLDER_EMAIL) : (order.customer_email || DEMO_PLACEHOLDER_EMAIL);
    emailChanged = nextEmail.toLowerCase() !== String(order.customer_email || '').trim().toLowerCase();
    const orderUpdate = {
      template_id: template.id,
      package_id: selectedPackage.id,
      customer_name: nextCustomerName,
      customer_email: nextEmail,
      updated_at: now,
    };
    if (emailChanged) orderUpdate.editor_email_sent_at = null;
    const { error: updateError } = await db.from('orders').update(orderUpdate).eq('id', order.id);
    if (updateError) throw updateError;

    const { data: invRow } = await db.from('invitations').select('slug').eq('order_id', order.id).maybeSingle();
    existingSlug = invRow?.slug || null;
  }

  if (existingSlug) {
    await deleteR2KeysAndCache(c.env, null, existingSlug);
  }

  const updated = (await adminOrders(c.env)).find((item) => item.order_code === code);
  return c.json({
    ok: true,
    email_changed: emailChanged,
    demo_link: { ...(updated || {}), slug_locked: true },
    message: `Data link demo berhasil diperbarui menjadi ${template.name} (${selectedPackage.name}).`,
  });
});

admin.post('/admin/demo-links/:code/resend-email', async (c) => {
  const code = cleanText(c.req.param('code'), 64);
  if (!code) return c.json({ ok: false, message: 'Kode link demo tidak valid.' }, 400);

  const order = (await adminOrders(c.env)).find((item) => item.order_code === code);
  if (!order || !isAdminDemoOrder(order)) {
    return c.json({ ok: false, message: 'Link demo tidak ditemukan.' }, 404);
  }
  if (!hasRealDemoRecipientEmail(order.customer_email)) {
    return c.json({ ok: false, message: 'Email penerima belum diisi. Klik Edit untuk mengisi email terlebih dahulu.' }, 422);
  }

  const websiteUrl = order.website_url || (order.slug ? publicAppUrl(c.env, `/${encodeURIComponent(order.slug)}`) : '');
  const editorUrl = order.editor_url || '';

  try {
    const sent = await sendDemoLinkEmail(c.env, order, websiteUrl, editorUrl);
    if (sent?.skipped) {
      return c.json({ ok: false, message: 'SMTP belum dikonfigurasi sehingga email belum dapat dikirim.' }, 503);
    }
  } catch (emailError) {
    console.error('Demo link resend email failed:', emailError.message);
    return c.json({ ok: false, message: 'Email gagal dikirim. Periksa konfigurasi SMTP lalu coba lagi.' }, 502);
  }

  const sentAt = new Date().toISOString();
  if (!hasRealSupabaseConfig(c.env)) {
    const stored = DEMO_STATE.orders.get(code);
    if (stored) stored.editor_email_sent_at = sentAt;
  } else {
    const db = database(c.env);
    const { error } = await db.from('orders').update({ editor_email_sent_at: sentAt }).eq('order_code', code);
    if (error) throw error;
  }

  return c.json({
    ok: true,
    email_sent_at: sentAt,
    message: `Link demo berhasil dikirim ulang ke ${order.customer_email}.`,
  });
});

admin.delete('/admin/demo-links/:code', async (c) => {
  const code = cleanText(c.req.param('code'), 64);
  if (!code) return c.json({ ok: false, message: 'Kode link demo tidak valid.' }, 400);

  if (!hasRealSupabaseConfig(c.env)) {
    const existing = DEMO_STATE.orders.get(code);
    if (!existing || !isAdminDemoOrder(existing)) {
      return c.json({ ok: false, message: 'Link demo tidak ditemukan.' }, 404);
    }
    const r2Keys = await collectInvitationR2Keys(c.env, null, existing);
    DEMO_STATE.orders.delete(code);
    await deleteR2KeysAndCache(c.env, r2Keys, existing.slug);
    return c.json({
      ok: true,
      deleted_order_code: code,
      deleted_media_count: r2Keys.size,
      message: `Link demo ${code} beserta seluruh data dan file media berhasil dihapus permanen.`,
    });
  }

  const db = database(c.env);
  const { data: order, error: orderReadError } = await db.from('orders')
    .select('id,order_code,customer_name,order_source,complimentary_note')
    .eq('order_code', code)
    .maybeSingle();
  if (orderReadError) throw orderReadError;
  if (!order) return c.json({ ok: false, message: 'Link demo tidak ditemukan.' }, 404);

  let payment = null;
  try {
    const { data: payRow } = await db.from('payments').select('gateway').eq('order_id', order.id).maybeSingle();
    payment = payRow || null;
  } catch {}

  if (!isAdminDemoOrder({ ...order, gateway: payment?.gateway })) {
    return c.json({ ok: false, message: 'Data yang dipilih bukan link demo.' }, 400);
  }

  const { data: invitation, error: invReadError } = await db.from('invitations')
    .select('id,slug,cover_image,groom_photo,bride_photo,music_file')
    .eq('order_id', order.id)
    .maybeSingle();
  if (invReadError) throw invReadError;

  const r2Keys = invitation?.id ? await collectInvitationR2Keys(c.env, db, invitation) : new Set();

  if (invitation?.id) {
    try {
      await db.from('site_settings').delete().eq('key', `inv_theme_${invitation.id}`);
    } catch {}
  }

  const { error: deleteOrderError } = await db.from('orders').delete().eq('id', order.id);
  if (deleteOrderError) throw deleteOrderError;

  await deleteR2KeysAndCache(c.env, r2Keys, invitation?.slug);

  return c.json({
    ok: true,
    deleted_order_code: order.order_code,
    deleted_media_count: r2Keys.size,
    message: `Link demo ${order.customer_name || order.order_code} beserta seluruh data, gambar, dan media berhasil dihapus permanen.`,
  });
});

admin.post('/admin/complimentary-orders', async (c) => {
  const input = await c.req.json().catch(() => ({}));
  const customerName = cleanText(input.customer_name, 120);
  const customerEmail = cleanText(input.customer_email, 254).toLowerCase();
  const customerPhone = cleanText(input.customer_phone, 24);
  const templateCode = cleanText(input.template_code, 50);
  const packageCode = cleanText(input.package_code, 30);
  const complimentaryNote = cleanText(input.complimentary_note, 500);
  const errors = {};

  if (customerName.length < 3) errors.customer_name = 'Nama lengkap minimal 3 karakter.';
  if (!validEmail(customerEmail)) errors.customer_email = 'Masukkan alamat email yang valid.';
  if (!validPhone(customerPhone)) errors.customer_phone = 'Gunakan nomor Indonesia yang diawali 08 atau +62.';

  const templates = await allTemplates(c.env);
  const template = templates.find((item) => item.code === templateCode || canonicalTemplateCode(item.code) === canonicalTemplateCode(templateCode));
  const selectedPackage = template?.packages?.find((item) => item.code === packageCode);
  if (!template) errors.template_code = 'Pilih template yang tersedia.';
  if (!selectedPackage) errors.package_code = 'Pilih paket yang tersedia untuk template tersebut.';
  if (Object.keys(errors).length) return c.json({ ok: false, message: 'Periksa kembali data order gratis.', errors }, 422);

  const code = orderCode();
  const editorToken = randomHex(32);
  const now = new Date().toISOString();
  if (!hasRealSupabaseConfig(c.env)) {
    DEMO_STATE.orders.set(code, {
      id: `demo-${code}`,
      order_code: code,
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: normalizePhone(customerPhone),
      template_id: template.id,
      template_code: template.code,
      template_name: template.name,
      template_category: template.category,
      package_id: selectedPackage.id,
      package_code: selectedPackage.code,
      package_name: selectedPackage.name,
      package_price: Number(selectedPackage.price || 0),
      editor_token: editorToken,
      status: 'editing',
      payment_status: 'paid',
      payment_amount: 0,
      paid_at: now,
      gateway: 'admin_complimentary',
      transaction_id: `FREE-${code}`,
      order_source: 'admin_free',
      complimentary_note: complimentaryNote,
      referral_name: null,
      referral_amount: 0,
      website_active: false,
      active_until: null,
      created_at: now,
      updated_at: now,
    });
  } else {
    const db = database(c.env);
    const { error } = await db.rpc('create_daymoment_admin_free_order', {
      p_order_code: code,
      p_template_id: template.id,
      p_package_id: selectedPackage.id,
      p_customer_name: customerName,
      p_customer_phone: normalizePhone(customerPhone),
      p_customer_email: customerEmail,
      p_editor_token: editorToken,
      p_complimentary_note: complimentaryNote || null,
    });
    if (error) throw error;
  }

  let createdOrder = (await adminOrders(c.env)).find((item) => item.order_code === code);
  const editorUrl = publicAppUrl(c.env, `/edit/${encodeURIComponent(editorToken)}`);
  let emailSent = false;
  let emailWarning = '';
  try {
    const sent = await sendComplimentaryOrderEmail(c.env, createdOrder || {
      order_code: code,
      customer_name: customerName,
      customer_email: customerEmail,
      template_name: template.name,
      package_name: selectedPackage.name,
    }, editorUrl);
    emailSent = sent?.skipped !== true;
    if (!emailSent) emailWarning = 'SMTP belum dikonfigurasi, jadi email belum terkirim.';
  } catch (emailError) {
    console.error('Complimentary order email failed:', emailError.message);
    emailWarning = 'Order berhasil dibuat, tetapi email gagal dikirim. Gunakan tombol kirim ulang.';
  }

  if (emailSent) {
    if (!hasRealSupabaseConfig(c.env)) {
      const stored = DEMO_STATE.orders.get(code);
      if (stored) stored.editor_email_sent_at = now;
    } else {
      const db = database(c.env);
      const { error: emailStampError } = await db.from('orders').update({ editor_email_sent_at: now }).eq('order_code', code);
      if (emailStampError) console.error('Complimentary email timestamp failed:', emailStampError.message);
    }
    createdOrder = { ...createdOrder, editor_email_sent_at: now };
  }

  return c.json({
    ok: true,
    order: { ...createdOrder, editor_url: editorUrl },
    email_sent: emailSent,
    message: emailSent ? 'Order gratis berhasil dibuat dan akses editor sudah dikirim ke email customer.' : emailWarning,
  }, 201);
});

admin.post('/admin/complimentary-orders/:code/resend-email', async (c) => {
  const code = c.req.param('code');
  const order = (await adminOrders(c.env)).find((item) => item.order_code === code);
  if (!order || order.order_source !== 'admin_free' || isAdminDemoOrder(order)) return c.json({ ok: false, message: 'Order gratis tidak ditemukan.' }, 404);
  if (!order.editor_url) return c.json({ ok: false, message: 'Akses editor untuk order ini belum tersedia.' }, 422);

  try {
    const sent = await sendComplimentaryOrderEmail(c.env, order, order.editor_url);
    if (sent?.skipped) return c.json({ ok: false, message: 'SMTP belum dikonfigurasi sehingga email belum dapat dikirim.' }, 503);
  } catch (emailError) {
    console.error('Complimentary order resend failed:', emailError.message);
    return c.json({ ok: false, message: 'Email gagal dikirim. Periksa konfigurasi SMTP lalu coba lagi.' }, 502);
  }

  const sentAt = new Date().toISOString();
  if (!hasRealSupabaseConfig(c.env)) {
    const stored = DEMO_STATE.orders.get(code);
    if (stored) stored.editor_email_sent_at = sentAt;
  } else {
    const db = database(c.env);
    const { error } = await db.from('orders').update({ editor_email_sent_at: sentAt }).eq('order_code', code);
    if (error) throw error;
  }
  return c.json({ ok: true, email_sent_at: sentAt, message: `Akses editor berhasil dikirim ulang ke ${order.customer_email}.` });
});

admin.get('/admin/templates', async (c) => {
  const templates = await allTemplates(c.env);
  return c.json({ ok: true, templates: templates.map((template) => adminTemplate(c.env, template)), mode: hasRealSupabaseConfig(c.env) ? 'database' : 'demo' });
});

function adminAffiliate(account) {
  return {
    id: account.id,
    email: account.email,
    full_name: account.full_name,
    phone: account.phone,
    nik: account.nik,
    social_platform: account.social_platform,
    social_handle: account.social_handle,
    social_follower_count: account.social_follower_count != null ? Number(account.social_follower_count) : null,
    referral_code: account.referral_code,
    status: account.status,
    account_tier: account.account_tier || 'basic',
    pro_source: account.pro_source || null,
    pro_activated_at: account.pro_activated_at || null,
    email_verified_at: account.email_verified_at,
    reviewed_at: account.reviewed_at,
    review_note: account.review_note,
    resubmitted_at: account.resubmitted_at,
    created_at: account.created_at,
    updated_at: account.updated_at,
    ktp_url: account.ktp_object_key ? `/api/admin/affiliates/${account.id}/ktp` : null,
    social_proof_url: account.social_proof_object_key ? `/api/admin/affiliates/${account.id}/social-proof` : null,
  };
}

admin.get('/admin/affiliates', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: true, affiliates: [], social_platforms: [], summary: { pending: 0, active: 0, rejected: 0 } });
  const db = database(c.env);
  const [accountResult, platformResult] = await Promise.all([
    db.from('affiliate_accounts')
      .select('id,email,full_name,phone,nik,referral_code,ktp_object_key,social_platform,social_handle,social_follower_count,social_proof_object_key,status,account_tier,pro_source,pro_activated_at,email_verified_at,reviewed_at,review_note,resubmitted_at,created_at,updated_at')
      .order('updated_at', { ascending: false })
      .limit(500),
    db.from('affiliate_social_platforms')
      .select('id,name,is_active,sort_order')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
  ]);
  if (accountResult.error) throw accountResult.error;
  if (platformResult.error) throw platformResult.error;
  const data = accountResult.data;
  const affiliateIds = (data || []).map((account) => account.id);
  const [historyResult, customCommissionsMap, orderResult, templateMetaResult, packageMetaResult] = affiliateIds.length
    ? await Promise.all([
      db.from('affiliate_review_history')
        .select('id,affiliate_id,action,note,created_at')
        .in('affiliate_id', affiliateIds)
        .order('created_at', { ascending: true }),
      getAffiliateCustomCommissionsMap(db, affiliateIds),
      db.from('orders')
        .select('id,order_code,affiliate_id,template_id,package_id,payment_status,affiliate_commission_amount,created_at')
        .in('affiliate_id', affiliateIds)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .limit(10000),
      db.from('templates').select('id,code,name'),
      db.from('template_packages').select('id,code,name'),
    ])
    : [{ data: [], error: null }, new Map(), { data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
  if (historyResult.error) throw historyResult.error;
  if (orderResult.error) throw orderResult.error;
  if (templateMetaResult.error) throw templateMetaResult.error;
  if (packageMetaResult.error) throw packageMetaResult.error;
  const adminTemplateById = new Map((templateMetaResult.data || []).map((t) => [String(t.id), t]));
  const adminPackageById = new Map((packageMetaResult.data || []).map((p) => [String(p.id), p]));
  const bonusLookup = { templateById: adminTemplateById, packageById: adminPackageById };
  const historyByAffiliate = (historyResult.data || []).reduce((items, entry) => {
    if (!items.has(entry.affiliate_id)) items.set(entry.affiliate_id, []);
    items.get(entry.affiliate_id).push({ id: entry.id, action: entry.action, note: entry.note, created_at: entry.created_at });
    return items;
  }, new Map());
  const ordersByAffiliate = (orderResult.data || []).reduce((items, order) => {
    if (!order?.affiliate_id) return items;
    if (!items.has(order.affiliate_id)) items.set(order.affiliate_id, []);
    items.get(order.affiliate_id).push(order);
    return items;
  }, new Map());
  const affiliates = (data || []).map((account) => {
    const customCommissions = customCommissionsMap.get(account.id) || {};
    const firstOrderBonus = summarizeAffiliateFirstOrderStatus(ordersByAffiliate.get(account.id) || [], bonusLookup);
    return {
      ...adminAffiliate(account),
      custom_commissions: customCommissions,
      custom_commission_count: Object.keys(customCommissions).length,
      first_order_bonus: firstOrderBonus,
      review_history: historyByAffiliate.get(account.id) || [],
    };
  });
  return c.json({
    ok: true,
    affiliates,
    social_platforms: platformResult.data || [],
    summary: {
      pending: affiliates.filter((item) => item.status === 'pending').length,
      active: affiliates.filter((item) => item.status === 'active').length,
      rejected: affiliates.filter((item) => item.status === 'rejected').length,
    },
  });
});

function jakartaCurrentYear() {
  return Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric' }).format(new Date())) || new Date().getFullYear();
}

function mergeTrafficYears(rawYears = []) {
  const years = new Set([String(jakartaCurrentYear())]);
  for (const yr of rawYears || []) {
    const str = String(yr || '').trim();
    if (/^\d{4}$/.test(str)) years.add(str);
  }
  return [...years].sort((a, b) => Number(b) - Number(a));
}

function parseAdminTrafficFilter(c) {
  const yearPattern = /^\d{4}$/;
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const rawYear = String(c.req.query('year') || '').trim();
  const year = yearPattern.test(rawYear) && Number(rawYear) >= 2000 && Number(rawYear) <= 2100 ? rawYear : '';
  const rawFrom = datePattern.test(c.req.query('from') || '') ? c.req.query('from') : '';
  const rawTo = datePattern.test(c.req.query('to') || '') ? c.req.query('to') : '';

  if (!year && rawFrom && rawTo && rawFrom > rawTo) {
    return { error: 'Tanggal awal tidak boleh melewati tanggal akhir.' };
  }

  return {
    year,
    effectiveFrom: year ? `${year}-01-01` : (rawFrom || null),
    effectiveTo: year ? `${year}-12-31` : (rawTo || null),
  };
}

function isMissingTrafficRelationError(error) {
  if (!error) return false;
  return ['42P01', 'PGRST205'].includes(error.code) || /affiliate_traffic_events/i.test(error.message || '');
}

function isMissingTrafficRpcError(error) {
  if (!error) return false;
  return ['PGRST202', '42883'].includes(error.code)
    || /get_admin_affiliate_traffic|get_affiliate_traffic_analytics|affiliate_traffic_events|schema cache/i.test(error.message || '');
}

async function fallbackAdminAffiliateTraffic(db, effectiveFrom, effectiveTo) {
  const { data: accounts, error: accountError } = await db.from('affiliate_accounts')
    .select('id,full_name,email,referral_code,status,account_tier,created_at')
    .in('status', ['active', 'suspended'])
    .order('full_name', { ascending: true })
    .limit(1000);
  if (accountError) throw accountError;

  const accountList = accounts || [];
  let eventsQuery = db.from('affiliate_traffic_events')
    .select('affiliate_id,event_type,page_type,visitor_hash,event_date,created_at')
    .order('created_at', { ascending: false })
    .limit(20000);
  if (effectiveFrom) eventsQuery = eventsQuery.gte('event_date', effectiveFrom);
  if (effectiveTo) eventsQuery = eventsQuery.lte('event_date', effectiveTo);

  const [eventsResult, yearsResult] = await Promise.all([
    eventsQuery,
    db.from('affiliate_traffic_events').select('event_date').order('event_date', { ascending: false }).limit(5000),
  ]);

  if (eventsResult.error) {
    if (isMissingTrafficRelationError(eventsResult.error) || /schema cache/i.test(eventsResult.error.message || '')) {
      return {
        schema_pending: true,
        available_years: mergeTrafficYears([]),
        totals: {
          views: 0,
          clicks: 0,
          storefront_views: 0,
          template_views: 0,
          unique_viewers: 0,
          unique_clickers: 0,
          total_affiliates: accountList.length,
          affiliates_with_traffic: 0,
        },
        affiliates: accountList.map((account) => ({
          id: account.id,
          full_name: account.full_name,
          email: account.email,
          referral_code: account.referral_code,
          status: account.status,
          account_tier: account.account_tier || 'basic',
          created_at: account.created_at,
          views: 0,
          clicks: 0,
          storefront_views: 0,
          template_views: 0,
          unique_viewers: 0,
          unique_clickers: 0,
          last_event_at: null,
        })),
      };
    }
    throw eventsResult.error;
  }

  const perAffiliate = new Map();
  accountList.forEach((account) => {
    perAffiliate.set(String(account.id), {
      id: account.id,
      full_name: account.full_name,
      email: account.email,
      referral_code: account.referral_code,
      status: account.status,
      account_tier: account.account_tier || 'basic',
      created_at: account.created_at,
      views: 0,
      clicks: 0,
      storefront_views: 0,
      template_views: 0,
      viewerHashes: new Set(),
      clickerHashes: new Set(),
      last_event_at: null,
    });
  });

  const totalViewerHashes = new Set();
  const totalClickerHashes = new Set();
  let totalViews = 0;
  let totalClicks = 0;
  let totalStorefrontViews = 0;
  let totalTemplateViews = 0;

  (eventsResult.data || []).forEach((row) => {
    const entry = perAffiliate.get(String(row.affiliate_id));
    if (!entry) return;
    if (row.event_type === 'view') {
      entry.views += 1;
      totalViews += 1;
      if (row.page_type === 'storefront') {
        entry.storefront_views += 1;
        totalStorefrontViews += 1;
      } else if (row.page_type === 'template') {
        entry.template_views += 1;
        totalTemplateViews += 1;
      }
      if (row.visitor_hash) {
        entry.viewerHashes.add(row.visitor_hash);
        totalViewerHashes.add(row.visitor_hash);
      }
    } else if (row.event_type === 'click') {
      entry.clicks += 1;
      totalClicks += 1;
      if (row.visitor_hash) {
        entry.clickerHashes.add(row.visitor_hash);
        totalClickerHashes.add(row.visitor_hash);
      }
    }
    if (row.created_at && (!entry.last_event_at || new Date(row.created_at) > new Date(entry.last_event_at))) {
      entry.last_event_at = row.created_at;
    }
  });

  const affiliates = [...perAffiliate.values()]
    .map(({ viewerHashes, clickerHashes, ...rest }) => ({
      ...rest,
      unique_viewers: viewerHashes.size,
      unique_clickers: clickerHashes.size,
    }))
    .sort((a, b) => (b.views - a.views) || (b.clicks - a.clicks) || String(a.full_name || '').localeCompare(String(b.full_name || ''), 'id'));

  const availableYears = mergeTrafficYears(
    (yearsResult.data || []).map((row) => String(row.event_date || '').slice(0, 4)).filter(Boolean)
  );

  return {
    schema_pending: false,
    available_years: availableYears,
    totals: {
      views: totalViews,
      clicks: totalClicks,
      storefront_views: totalStorefrontViews,
      template_views: totalTemplateViews,
      unique_viewers: totalViewerHashes.size,
      unique_clickers: totalClickerHashes.size,
      total_affiliates: affiliates.length,
      affiliates_with_traffic: affiliates.filter((item) => item.views > 0 || item.clicks > 0).length,
    },
    affiliates,
  };
}

admin.get('/admin/affiliate-traffic', async (c) => {
  const filter = parseAdminTrafficFilter(c);
  if (filter.error) return c.json({ ok: false, message: filter.error }, 422);

  if (!hasRealSupabaseConfig(c.env)) {
    const demoAccounts = await adminAffiliateOptions(c.env);
    return c.json({
      ok: true,
      schema_pending: false,
      filter: {
        year: filter.year || 'all',
        from: filter.effectiveFrom || '',
        to: filter.effectiveTo || '',
      },
      available_years: mergeTrafficYears([]),
      totals: {
        views: 0,
        clicks: 0,
        storefront_views: 0,
        template_views: 0,
        unique_viewers: 0,
        unique_clickers: 0,
        total_affiliates: demoAccounts.length,
        affiliates_with_traffic: 0,
      },
      affiliates: demoAccounts.map((account) => ({
        ...account,
        account_tier: 'basic',
        created_at: null,
        views: 0,
        clicks: 0,
        storefront_views: 0,
        template_views: 0,
        unique_viewers: 0,
        unique_clickers: 0,
        last_event_at: null,
      })),
    });
  }

  const db = database(c.env);
  const { data, error } = await db.rpc('get_admin_affiliate_traffic', {
    p_from: filter.effectiveFrom,
    p_to: filter.effectiveTo,
  });

  if (error) {
    if (isMissingTrafficRpcError(error) || isMissingTrafficRelationError(error)) {
      const fallback = await fallbackAdminAffiliateTraffic(db, filter.effectiveFrom, filter.effectiveTo);
      return c.json({
        ok: true,
        schema_pending: fallback.schema_pending,
        filter: {
          year: filter.year || 'all',
          from: filter.effectiveFrom || '',
          to: filter.effectiveTo || '',
        },
        available_years: fallback.available_years,
        totals: fallback.totals,
        affiliates: fallback.affiliates,
      });
    }
    throw error;
  }

  const affiliates = (Array.isArray(data?.affiliates) ? data.affiliates : []).map((item) => ({
    ...item,
    account_tier: item.account_tier || 'basic',
    views: Number(item.views || 0),
    clicks: Number(item.clicks || 0),
    storefront_views: Number(item.storefront_views || 0),
    template_views: Number(item.template_views || 0),
    unique_viewers: Number(item.unique_viewers || 0),
    unique_clickers: Number(item.unique_clickers || 0),
  }));

  return c.json({
    ok: true,
    schema_pending: false,
    filter: {
      year: filter.year || 'all',
      from: filter.effectiveFrom || '',
      to: filter.effectiveTo || '',
    },
    available_years: mergeTrafficYears(data?.available_years || []),
    totals: {
      views: Number(data?.totals?.views || 0),
      clicks: Number(data?.totals?.clicks || 0),
      storefront_views: Number(data?.totals?.storefront_views || 0),
      template_views: Number(data?.totals?.template_views || 0),
      unique_viewers: Number(data?.totals?.unique_viewers || 0),
      unique_clickers: Number(data?.totals?.unique_clickers || 0),
      total_affiliates: Number(data?.totals?.total_affiliates ?? affiliates.length),
      affiliates_with_traffic: Number(
        data?.totals?.affiliates_with_traffic ?? affiliates.filter((item) => item.views > 0 || item.clicks > 0).length
      ),
    },
    affiliates,
  });
});

admin.get('/admin/affiliate-traffic/:affiliateId', async (c) => {
  const filter = parseAdminTrafficFilter(c);
  if (filter.error) return c.json({ ok: false, message: filter.error }, 422);
  const affiliateId = String(c.req.param('affiliateId') || '').trim();
  if (!affiliateId) return c.json({ ok: false, message: 'ID affiliate tidak valid.' }, 400);

  if (!hasRealSupabaseConfig(c.env)) {
    return c.json({
      ok: true,
      schema_pending: false,
      affiliate: { id: affiliateId, full_name: 'Affiliate Demo', email: '', referral_code: '-', status: 'active', account_tier: 'basic' },
      available_years: mergeTrafficYears([]),
      totals: { views: 0, clicks: 0, storefront_views: 0, template_views: 0, unique_viewers: 0, unique_clickers: 0 },
      daily: [],
      targets: [],
    });
  }

  const db = database(c.env);
  const { data: account, error: accountError } = await db.from('affiliate_accounts')
    .select('id,full_name,email,referral_code,status,account_tier')
    .eq('id', affiliateId)
    .maybeSingle();
  if (accountError) throw accountError;
  if (!account) return c.json({ ok: false, message: 'Akun affiliate tidak ditemukan.' }, 404);

  const { data, error } = await db.rpc('get_affiliate_traffic_analytics', {
    p_affiliate_id: affiliateId,
    p_from: filter.effectiveFrom,
    p_to: filter.effectiveTo,
  });

  if (error) {
    if (isMissingTrafficRpcError(error) || isMissingTrafficRelationError(error)) {
      let eventsQuery = db.from('affiliate_traffic_events')
        .select('event_type,page_type,target_type,target_label,template_code,package_code,visitor_hash,event_date,created_at')
        .eq('affiliate_id', affiliateId)
        .order('event_date', { ascending: true })
        .limit(20000);
      if (filter.effectiveFrom) eventsQuery = eventsQuery.gte('event_date', filter.effectiveFrom);
      if (filter.effectiveTo) eventsQuery = eventsQuery.lte('event_date', filter.effectiveTo);
      const { data: eventRows, error: eventError } = await eventsQuery;
      if (eventError) {
        if (isMissingTrafficRelationError(eventError) || /schema cache/i.test(eventError.message || '')) {
          return c.json({
            ok: true,
            schema_pending: true,
            affiliate: account,
            available_years: mergeTrafficYears([]),
            totals: { views: 0, clicks: 0, storefront_views: 0, template_views: 0, unique_viewers: 0, unique_clickers: 0 },
            daily: [],
            targets: [],
          });
        }
        throw eventError;
      }

      const viewerHashes = new Set();
      const clickerHashes = new Set();
      const dailyMap = new Map();
      const targetMap = new Map();
      let views = 0;
      let clicks = 0;
      let storefrontViews = 0;
      let templateViews = 0;

      (eventRows || []).forEach((row) => {
        const dayKey = String(row.event_date || '');
        if (dayKey && !dailyMap.has(dayKey)) {
          dailyMap.set(dayKey, { date: dayKey, views: 0, clicks: 0, storefront_views: 0, template_views: 0 });
        }
        const dayEntry = dayKey ? dailyMap.get(dayKey) : null;
        if (row.event_type === 'view') {
          views += 1;
          if (dayEntry) dayEntry.views += 1;
          if (row.page_type === 'storefront') {
            storefrontViews += 1;
            if (dayEntry) dayEntry.storefront_views += 1;
          } else if (row.page_type === 'template') {
            templateViews += 1;
            if (dayEntry) dayEntry.template_views += 1;
          }
          if (row.visitor_hash) viewerHashes.add(row.visitor_hash);
        } else if (row.event_type === 'click') {
          clicks += 1;
          if (dayEntry) dayEntry.clicks += 1;
          if (row.visitor_hash) clickerHashes.add(row.visitor_hash);
        }

        const label = String(row.target_label || '').trim() || row.target_type || '-';
        const tpl = String(row.template_code || '').trim() || null;
        const pkg = String(row.package_code || '').trim() || null;
        const tKey = `${row.event_type}|${row.page_type}|${row.target_type}|${label}|${tpl || ''}|${pkg || ''}`;
        const existingTarget = targetMap.get(tKey) || {
          event_type: row.event_type,
          page_type: row.page_type,
          target_type: row.target_type,
          target_label: label,
          template_code: tpl,
          package_code: pkg,
          count: 0,
        };
        existingTarget.count += 1;
        targetMap.set(tKey, existingTarget);
      });

      return c.json({
        ok: true,
        schema_pending: false,
        affiliate: account,
        available_years: mergeTrafficYears((eventRows || []).map((row) => String(row.event_date || '').slice(0, 4)).filter(Boolean)),
        totals: {
          views,
          clicks,
          storefront_views: storefrontViews,
          template_views: templateViews,
          unique_viewers: viewerHashes.size,
          unique_clickers: clickerHashes.size,
        },
        daily: [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
        targets: [...targetMap.values()].sort((a, b) => b.count - a.count).slice(0, 50),
      });
    }
    throw error;
  }

  return c.json({
    ok: true,
    schema_pending: false,
    affiliate: account,
    available_years: mergeTrafficYears(data?.available_years || []),
    totals: {
      views: Number(data?.totals?.views || 0),
      clicks: Number(data?.totals?.clicks || 0),
      storefront_views: Number(data?.totals?.storefront_views || 0),
      template_views: Number(data?.totals?.template_views || 0),
      unique_viewers: Number(data?.totals?.unique_viewers || 0),
      unique_clickers: Number(data?.totals?.unique_clickers || 0),
    },
    daily: Array.isArray(data?.daily) ? data.daily : [],
    targets: Array.isArray(data?.targets) ? data.targets : [],
  });
});

async function issueAffiliateCorrection(c, db, account, reviewNote) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + (7 * 24 * 60 * 60 * 1000)).toISOString();
  const { data: correction, error: correctionError } = await db.from('affiliate_review_corrections')
    .insert({ affiliate_id: account.id, token_hash: await sha256(token), expires_at: expiresAt })
    .select('id')
    .single();
  if (correctionError) throw correctionError;

  const correctionUrl = affiliateAppUrl(c, `/update-registration?token=${encodeURIComponent(token)}`);
  try {
    const sent = await sendAffiliateReviewEmail(c.env, account, 'rejected', reviewNote, correctionUrl);
    if (sent?.skipped) throw new Error('SMTP admin belum dikonfigurasi.');
  } catch (error) {
    await db.from('affiliate_review_corrections').delete().eq('id', correction.id);
    throw error;
  }

  const { error: invalidateError } = await db.from('affiliate_review_corrections')
    .update({ used_at: new Date().toISOString() })
    .eq('affiliate_id', account.id)
    .neq('id', correction.id)
    .is('used_at', null);
  if (invalidateError) console.error('Gagal menonaktifkan link perbaikan lama:', invalidateError);
  return correctionUrl;
}

admin.get('/admin/affiliates/:affiliateId/ktp', async (c) => {
  if (!c.env.MEDIA || !hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Dokumen tidak ditemukan.' }, 404);
  const { data: account, error } = await database(c.env).from('affiliate_accounts')
    .select('ktp_object_key')
    .eq('id', c.req.param('affiliateId'))
    .maybeSingle();
  if (error) throw error;
  if (!account?.ktp_object_key) return c.json({ ok: false, message: 'Dokumen tidak ditemukan.' }, 404);
  const object = await c.env.MEDIA.get(account.ktp_object_key);
  if (!object) return c.json({ ok: false, message: 'Dokumen tidak ditemukan.' }, 404);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'private, no-store');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('content-disposition', 'inline; filename="identitas-affiliate"');
  return new Response(object.body, { headers });
});

admin.get('/admin/affiliates/:affiliateId/social-proof', async (c) => {
  if (!c.env.MEDIA || !hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Bukti media sosial tidak ditemukan.' }, 404);
  const { data: account, error } = await database(c.env).from('affiliate_accounts')
    .select('social_proof_object_key')
    .eq('id', c.req.param('affiliateId'))
    .maybeSingle();
  if (error) throw error;
  if (!account?.social_proof_object_key) return c.json({ ok: false, message: 'Bukti media sosial tidak ditemukan.' }, 404);
  const object = await c.env.MEDIA.get(account.social_proof_object_key);
  if (!object) return c.json({ ok: false, message: 'Bukti media sosial tidak ditemukan.' }, 404);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'private, no-store');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('content-disposition', 'inline; filename="media-sosial-affiliate"');
  return new Response(object.body, { headers });
});

admin.get('/admin/withdrawals', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: true, withdrawals: [], settings: { min_withdrawal_amount: 50000, fee_percent: 0, sender_bank_name: '', sender_account_name: '', sender_account_number: '' }, summary: { pending: 0, processing: 0, paid: 0, rejected: 0 } });
  const db = database(c.env);
  const [withdrawalResult, settingsResult] = await Promise.all([
    db.from('affiliate_withdrawals')
      .select('id,affiliate_id,amount,fee_percent,fee_amount,net_amount,payout_method,provider,account_name,account_number,sender_bank_name,sender_account_name,sender_account_number,status,admin_note,transfer_proof_object_key,requested_at,processed_at,updated_at')
      .order('requested_at', { ascending: false })
      .limit(1000),
    db.from('affiliate_withdrawal_settings')
      .select('min_withdrawal_amount,fee_percent,sender_bank_name,sender_account_name,sender_account_number,updated_at')
      .eq('singleton', true)
      .maybeSingle(),
  ]);
  if (withdrawalResult.error) throw withdrawalResult.error;
  if (settingsResult.error) throw settingsResult.error;
  const affiliateIds = [...new Set((withdrawalResult.data || []).map((item) => item.affiliate_id).filter(Boolean))];
  const affiliateResult = affiliateIds.length
    ? await db.from('affiliate_accounts').select('id,email,full_name,phone,referral_code').in('id', affiliateIds)
    : { data: [], error: null };
  if (affiliateResult.error) throw affiliateResult.error;
  const accountMap = new Map((affiliateResult.data || []).map((account) => [account.id, account]));
  const withdrawals = (withdrawalResult.data || []).map(({ transfer_proof_object_key: proofKey, ...item }) => ({
    ...item,
    amount: Number(item.amount || 0),
    fee_percent: Number(item.fee_percent || 0),
    fee_amount: Number(item.fee_amount || 0),
    net_amount: Number(item.net_amount || item.amount || 0),
    affiliate: accountMap.get(item.affiliate_id) || null,
    has_transfer_proof: Boolean(proofKey),
    transfer_proof_url: proofKey ? `/api/admin/withdrawals/${item.id}/proof` : null,
  }));
  return c.json({
    ok: true,
    withdrawals,
    settings: {
      min_withdrawal_amount: Number(settingsResult.data?.min_withdrawal_amount || 50000),
      fee_percent: Number(settingsResult.data?.fee_percent || 0),
      sender_bank_name: settingsResult.data?.sender_bank_name || '',
      sender_account_name: settingsResult.data?.sender_account_name || '',
      sender_account_number: settingsResult.data?.sender_account_number || '',
      updated_at: settingsResult.data?.updated_at || null,
    },
    summary: {
      pending: withdrawals.filter((item) => item.status === 'pending').length,
      processing: withdrawals.filter((item) => item.status === 'processing').length,
      paid: withdrawals.filter((item) => item.status === 'paid').length,
      rejected: withdrawals.filter((item) => ['rejected', 'cancelled'].includes(item.status)).length,
    },
  });
});

admin.patch('/admin/withdrawal-settings', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Pengaturan penarikan hanya tersedia pada database utama.' }, 422);
  const input = await c.req.json().catch(() => ({}));
  const feePercent = Number(input.fee_percent);
  const rawMinWithdrawal = String(input.min_withdrawal_amount ?? '').replace(/\D/g, '');
  const minWithdrawalAmount = rawMinWithdrawal ? Number(rawMinWithdrawal) : NaN;
  const senderBankName = cleanTemplateField(input.sender_bank_name, 80);
  const senderAccountName = cleanTemplateField(input.sender_account_name, 120);
  const senderAccountNumber = String(input.sender_account_number || '').trim().replace(/\s+/g, '').slice(0, 80);
  if (!Number.isFinite(feePercent) || feePercent < 0 || feePercent > 100) return c.json({ ok: false, message: 'Fee penarikan harus berada di antara 0% sampai 100%.' }, 422);
  if (!Number.isFinite(minWithdrawalAmount) || minWithdrawalAmount < 10000) return c.json({ ok: false, message: 'Minimal penarikan harus berupa angka minimal Rp 10.000.' }, 422);
  if (!senderBankName || !senderAccountName || senderAccountNumber.length < 5) return c.json({ ok: false, message: 'Lengkapi informasi rekening pengirim Daymoment.' }, 422);
  const { data, error } = await database(c.env).from('affiliate_withdrawal_settings').upsert({
    singleton: true,
    min_withdrawal_amount: Math.round(minWithdrawalAmount),
    fee_percent: Math.round(feePercent * 100) / 100,
    sender_bank_name: senderBankName,
    sender_account_name: senderAccountName,
    sender_account_number: senderAccountNumber,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'singleton' }).select('min_withdrawal_amount,fee_percent,sender_bank_name,sender_account_name,sender_account_number,updated_at').single();
  if (error) throw error;
  return c.json({ ok: true, settings: { ...data, min_withdrawal_amount: Number(data.min_withdrawal_amount || 50000), fee_percent: Number(data.fee_percent || 0) }, message: 'Pengaturan penarikan berhasil disimpan.' });
});

admin.post('/admin/withdrawals/:withdrawalId/process', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Penarikan hanya tersedia pada database utama.' }, 422);
  const input = await c.req.formData().catch(() => null);
  if (!input) return c.json({ ok: false, message: 'Data proses penarikan tidak valid.' }, 400);
  const status = String(input.get('status') || '');
  const adminNote = cleanTemplateField(input.get('adminNote'), 500) || null;
  const proof = input.get('proof');
  const hasNewProof = proof instanceof File && proof.size > 0;
  if (!['pending', 'processing', 'paid', 'rejected', 'cancelled'].includes(status)) return c.json({ ok: false, message: 'Status penarikan tidak valid.' }, 422);
  if (['rejected', 'cancelled'].includes(status) && !adminNote) return c.json({ ok: false, message: 'Catatan wajib diisi untuk penarikan yang ditolak atau dibatalkan.' }, 422);
  if (hasNewProof && proof.size > 4 * 1024 * 1024) return c.json({ ok: false, message: 'Ukuran bukti transfer maksimal 4 MB.' }, 422);
  if (hasNewProof && !(await validImageFile(proof))) return c.json({ ok: false, message: 'Bukti transfer harus berupa JPG, PNG, atau WEBP.' }, 422);
  if (hasNewProof && !c.env.MEDIA) return c.json({ ok: false, message: 'Penyimpanan bukti transfer belum tersedia.' }, 503);

  const db = database(c.env);
  const { data: current, error: currentError } = await db.from('affiliate_withdrawals')
    .select('id,affiliate_id,amount,fee_percent,fee_amount,net_amount,payout_method,provider,account_name,account_number,sender_bank_name,sender_account_name,sender_account_number,status,admin_note,requested_at,processed_at,transfer_proof_object_key')
    .eq('id', c.req.param('withdrawalId'))
    .maybeSingle();
  if (currentError) throw currentError;
  if (!current) return c.json({ ok: false, message: 'Permintaan penarikan tidak ditemukan.' }, 404);
  if (status === 'paid' && !hasNewProof && !current.transfer_proof_object_key) return c.json({ ok: false, message: 'Upload bukti transfer sebelum menandai penarikan sebagai selesai.' }, 422);

  let newProofKey = null;
  if (hasNewProof) {
    newProofKey = `withdrawal-proofs/${current.id}/${crypto.randomUUID()}.${imageExtension(proof)}`;
    await c.env.MEDIA.put(newProofKey, proof.stream(), {
      httpMetadata: { contentType: proof.type, cacheControl: 'private, no-store' },
      customMetadata: { uploadedAt: new Date().toISOString(), originalName: String(proof.name || 'bukti-transfer').slice(0, 150) },
    });
  }

  const terminal = ['paid', 'rejected', 'cancelled'].includes(status);
  const update = {
    status,
    admin_note: adminNote,
    processed_at: terminal ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
    ...(newProofKey ? { transfer_proof_object_key: newProofKey } : {}),
  };

  if (status === 'paid' && !current.sender_bank_name) {
    const { data: settings } = await db.from('affiliate_withdrawal_settings')
      .select('sender_bank_name,sender_account_name,sender_account_number')
      .eq('singleton', true)
      .maybeSingle();
    if (settings) {
      if (settings.sender_bank_name) update.sender_bank_name = settings.sender_bank_name;
      if (settings.sender_account_name) update.sender_account_name = settings.sender_account_name;
      if (settings.sender_account_number) update.sender_account_number = settings.sender_account_number;
    }
  }

  const { data: updated, error } = await db.from('affiliate_withdrawals').update(update).eq('id', current.id)
    .select('id,status,admin_note,sender_bank_name,sender_account_name,sender_account_number,processed_at,transfer_proof_object_key,updated_at').single();
  if (error) {
    if (newProofKey) await c.env.MEDIA.delete(newProofKey);
    throw error;
  }
  if (newProofKey && current.transfer_proof_object_key && current.transfer_proof_object_key !== newProofKey && current.transfer_proof_object_key.startsWith('withdrawal-proofs/')) {
    await c.env.MEDIA.delete(current.transfer_proof_object_key).catch((deleteError) => console.error('Gagal menghapus bukti transfer lama:', deleteError));
  }
  const statusChanged = current.status !== updated.status;
  const noteChanged = (current.admin_note || '') !== (updated.admin_note || '');
  const shouldNotify = statusChanged || (noteChanged && Boolean(updated.admin_note)) || (hasNewProof && status === 'paid');

  if (shouldNotify) {
    const notifyPromise = (async () => {
      const { data: affiliateAccount, error: affiliateError } = await db.from('affiliate_accounts')
        .select('id,email,full_name,referral_code')
        .eq('id', current.affiliate_id)
        .maybeSingle();
      if (affiliateError) throw affiliateError;
      if (!affiliateAccount) throw new Error('Affiliate penerima email status penarikan tidak ditemukan.');

      let senderInfo = {
        sender_bank_name: updated.sender_bank_name || current.sender_bank_name,
        sender_account_name: updated.sender_account_name || current.sender_account_name,
        sender_account_number: updated.sender_account_number || current.sender_account_number,
      };
      if (!senderInfo.sender_bank_name) {
        const { data: settings } = await db.from('affiliate_withdrawal_settings')
          .select('sender_bank_name,sender_account_name,sender_account_number')
          .eq('singleton', true)
          .maybeSingle();
        if (settings) {
          senderInfo = {
            sender_bank_name: settings.sender_bank_name,
            sender_account_name: settings.sender_account_name,
            sender_account_number: settings.sender_account_number,
          };
        }
      }

      const mergedWithdrawal = {
        ...current,
        ...senderInfo,
        ...updated,
      };

      const sent = await sendAffiliateWithdrawalStatusEmail(c.env, affiliateAccount, mergedWithdrawal);
      if (sent?.skipped) {
        console.log(`[Email Info] Email status penarikan untuk ${affiliateAccount.email} dilewati (SMTP belum aktif/kredensial kosong).`);
      } else {
        console.log(`[Email Success] Email status penarikan (${updated.status}) berhasil dikirim ke ${affiliateAccount.email}.`);
      }
    })().catch((emailError) => console.error('Withdrawal status email failed:', emailError.message));

    if (c.executionCtx?.waitUntil) {
      c.executionCtx.waitUntil(notifyPromise);
    }
  }

  return c.json({
    ok: true,
    withdrawal: {
      ...updated,
      has_transfer_proof: Boolean(updated.transfer_proof_object_key),
      transfer_proof_url: updated.transfer_proof_object_key ? `/api/admin/withdrawals/${updated.id}/proof` : null,
    },
    message: statusChanged
      ? status === 'paid'
        ? 'Penarikan ditandai selesai, bukti tersimpan, dan email status dikirim ke affiliate.'
        : 'Status penarikan berhasil diperbarui dan email pemberitahuan dikirim ke affiliate.'
      : shouldNotify
        ? 'Pembaruan penarikan berhasil disimpan dan email pemberitahuan dikirim ke affiliate.'
        : 'Data penarikan berhasil disimpan.',
  });
});

admin.get('/admin/withdrawals/:withdrawalId/proof', async (c) => {
  if (!c.env.MEDIA || !hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Bukti transfer tidak ditemukan.' }, 404);
  const { data, error } = await database(c.env).from('affiliate_withdrawals')
    .select('transfer_proof_object_key')
    .eq('id', c.req.param('withdrawalId'))
    .maybeSingle();
  if (error) throw error;
  if (!data?.transfer_proof_object_key) return c.json({ ok: false, message: 'Bukti transfer tidak ditemukan.' }, 404);
  const object = await c.env.MEDIA.get(data.transfer_proof_object_key);
  if (!object) return c.json({ ok: false, message: 'Bukti transfer tidak ditemukan.' }, 404);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'private, no-store');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('content-disposition', 'inline; filename="bukti-transfer-penarikan"');
  return new Response(object.body, { headers });
});

admin.get('/admin/pro-upgrades', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: true, requests: [], social_platforms: [{ id: 'demo-instagram', name: 'Instagram', is_active: true, sort_order: 10 }, { id: 'demo-facebook', name: 'Facebook', is_active: true, sort_order: 20 }], summary: { pending: 0, approved: 0, rejected: 0 } });
  const db = database(c.env);
  const [requestResult, platformResult] = await Promise.all([
    db.from('affiliate_pro_upgrade_requests')
      .select('id,affiliate_id,method,status,social_platform,social_handle,follower_count,payment_amount,gateway_order_id,transaction_id,review_note,reviewed_at,paid_at,created_at,updated_at,proof_object_key')
      .order('created_at', { ascending: false })
      .limit(500),
    db.from('affiliate_social_platforms')
      .select('id,name,is_active,sort_order,created_at,updated_at')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
  ]);
  if (requestResult.error) throw requestResult.error;
  if (platformResult.error) throw platformResult.error;
  const data = requestResult.data || [];
  const affiliateIds = [...new Set((data || []).map((item) => item.affiliate_id))];
  const accountResult = affiliateIds.length
    ? await db.from('affiliate_accounts').select('id,full_name,email,phone,referral_code,account_tier,pro_source,pro_activated_at').in('id', affiliateIds)
    : { data: [], error: null };
  if (accountResult.error) throw accountResult.error;
  const accounts = new Map((accountResult.data || []).map((account) => [account.id, account]));
  const requests = (data || []).map(({ proof_object_key: proofObjectKey, ...request }) => ({
    ...request,
    payment_amount: Number(request.payment_amount || 0),
    account: accounts.get(request.affiliate_id) || null,
    proof_url: proofObjectKey ? `/api/admin/pro-upgrades/${request.id}/proof` : null,
  }));
  return c.json({
    ok: true,
    requests,
    social_platforms: platformResult.data || [],
    summary: {
      pending: requests.filter((item) => item.method === 'social' && item.status === 'pending').length,
      approved: requests.filter((item) => ['approved', 'paid'].includes(item.status)).length,
      rejected: requests.filter((item) => item.status === 'rejected').length,
    },
  });
});

admin.post('/admin/pro-upgrade-platforms', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Pengaturan media sosial hanya tersedia pada database utama.' }, 422);
  const input = await c.req.json().catch(() => ({}));
  const name = cleanTemplateField(input.name, 40);
  if (name.length < 2) return c.json({ ok: false, message: 'Nama media sosial minimal 2 karakter.' }, 422);
  const db = database(c.env);
  const { data: lastPlatform, error: orderError } = await db.from('affiliate_social_platforms')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (orderError) throw orderError;
  const { data: platform, error } = await db.from('affiliate_social_platforms').insert({
    name,
    is_active: true,
    sort_order: Number(lastPlatform?.sort_order || 0) + 10,
  }).select('id,name,is_active,sort_order,created_at,updated_at').single();
  if (error) {
    if (error.code === '23505') return c.json({ ok: false, message: 'Media sosial tersebut sudah ada.' }, 409);
    throw error;
  }
  return c.json({ ok: true, platform, message: `${platform.name} berhasil ditambahkan ke pilihan affiliate.` }, 201);
});

admin.patch('/admin/pro-upgrade-platforms/:platformId', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Pengaturan media sosial hanya tersedia pada database utama.' }, 422);
  const input = await c.req.json().catch(() => ({}));
  if (typeof input.is_active !== 'boolean') return c.json({ ok: false, message: 'Status media sosial tidak valid.' }, 422);
  const db = database(c.env);
  const { data: current, error: readError } = await db.from('affiliate_social_platforms')
    .select('id,name,is_active')
    .eq('id', c.req.param('platformId'))
    .maybeSingle();
  if (readError) throw readError;
  if (!current) return c.json({ ok: false, message: 'Media sosial tidak ditemukan.' }, 404);
  if (current.is_active && input.is_active === false) {
    const { count, error: countError } = await db.from('affiliate_social_platforms')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true);
    if (countError) throw countError;
    if (Number(count || 0) <= 1) return c.json({ ok: false, message: 'Minimal satu media sosial harus tetap aktif.' }, 422);
  }
  const { data: platform, error } = await db.from('affiliate_social_platforms').update({
    is_active: input.is_active,
    updated_at: new Date().toISOString(),
  }).eq('id', current.id).select('id,name,is_active,sort_order,created_at,updated_at').single();
  if (error) throw error;
  return c.json({ ok: true, platform, message: platform.is_active ? `${platform.name} ditampilkan kembali.` : `${platform.name} disembunyikan dari pilihan affiliate.` });
});

admin.get('/admin/pro-upgrades/:requestId/proof', async (c) => {
  if (!c.env.MEDIA || !hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Bukti tidak ditemukan.' }, 404);
  const { data: request, error } = await database(c.env).from('affiliate_pro_upgrade_requests')
    .select('proof_object_key')
    .eq('id', c.req.param('requestId'))
    .eq('method', 'social')
    .maybeSingle();
  if (error) throw error;
  if (!request?.proof_object_key) return c.json({ ok: false, message: 'Bukti tidak ditemukan.' }, 404);
  const object = await c.env.MEDIA.get(request.proof_object_key);
  if (!object) return c.json({ ok: false, message: 'Bukti tidak ditemukan.' }, 404);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'private, no-store');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('content-disposition', 'inline; filename="bukti-media-sosial"');
  return new Response(object.body, { headers });
});

admin.patch('/admin/pro-upgrades/:requestId/review', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Review upgrade Pro hanya tersedia pada database utama.' }, 422);
  const input = await c.req.json().catch(() => ({}));
  const decision = String(input.decision || '');
  const reviewNote = cleanTemplateField(input.review_note, 500);
  if (!['approved', 'rejected'].includes(decision)) return c.json({ ok: false, message: 'Keputusan review tidak valid.' }, 422);
  if (decision === 'rejected' && !reviewNote) return c.json({ ok: false, message: 'Alasan penolakan wajib diisi.' }, 422);
  const db = database(c.env);
  const { data: request, error: readError } = await db.from('affiliate_pro_upgrade_requests')
    .select('id,affiliate_id,method,status')
    .eq('id', c.req.param('requestId'))
    .maybeSingle();
  if (readError) throw readError;
  if (!request) return c.json({ ok: false, message: 'Pengajuan upgrade Pro tidak ditemukan.' }, 404);
  if (request.method !== 'social' || request.status !== 'pending') return c.json({ ok: false, message: 'Pengajuan ini sudah selesai atau tidak memerlukan review.' }, 409);
  const reviewedAt = new Date().toISOString();
  const { data: updated, error: updateError } = await db.from('affiliate_pro_upgrade_requests').update({
    status: decision,
    review_note: reviewNote || null,
    reviewed_at: reviewedAt,
    updated_at: reviewedAt,
  }).eq('id', request.id).select('id,affiliate_id,method,status,social_platform,social_handle,follower_count,review_note,reviewed_at,created_at').single();
  if (updateError) throw updateError;
  if (decision === 'approved') {
    const { error: accountError } = await db.from('affiliate_accounts').update({
      account_tier: 'pro',
      pro_source: 'social',
      pro_activated_at: reviewedAt,
      updated_at: reviewedAt,
    }).eq('id', request.affiliate_id);
    if (accountError) {
      await db.from('affiliate_pro_upgrade_requests').update({ status: 'pending', review_note: null, reviewed_at: null, updated_at: new Date().toISOString() }).eq('id', request.id);
      throw accountError;
    }
  }
  const { data: affiliateAccount, error: affiliateError } = await db.from('affiliate_accounts')
    .select('id,email,full_name')
    .eq('id', request.affiliate_id)
    .maybeSingle();
  if (affiliateError) console.error('Gagal membaca penerima email review upgrade Pro:', affiliateError);
  if (affiliateAccount) {
    try {
      const sent = await sendAffiliateProUpgradeReviewEmail(c.env, affiliateAccount, decision, reviewNote);
      if (sent?.skipped) console.warn('Email hasil review upgrade Pro dilewati karena SMTP belum dikonfigurasi.');
    } catch (emailError) {
      console.error('Email hasil review upgrade Pro gagal dikirim:', emailError);
    }
  }
  return c.json({
    ok: true,
    request: updated,
    message: decision === 'approved' ? 'Pengajuan disetujui. Akun affiliate sekarang sudah Pro.' : 'Pengajuan upgrade Pro ditolak.',
  });
});

admin.get('/admin/affiliates/:affiliateId/commissions', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) {
    return c.json({ ok: false, message: 'Pengaturan komisi affiliate hanya tersedia pada database utama.' }, 422);
  }
  const db = database(c.env);
  const affiliateId = cleanText(c.req.param('affiliateId'), 80);
  if (!affiliateId) return c.json({ ok: false, message: 'ID affiliate tidak valid.' }, 400);

  const { data: current, error: readError } = await db.from('affiliate_accounts')
    .select('id,full_name,email,referral_code,status')
    .eq('id', affiliateId)
    .maybeSingle();
  if (readError) throw readError;
  if (!current) return c.json({ ok: false, message: 'Affiliate tidak ditemukan.' }, 404);
  if (!['active', 'suspended'].includes(current.status)) {
    return c.json({ ok: false, message: 'Data ini belum menjadi akun affiliate yang disetujui.' }, 409);
  }

  const { data: templateRows, error: templateError } = await db.from('templates')
    .select('id,code,name,category,is_active,template_packages(id,code,name,price,affiliate_commission_default_percent,sort_order,is_active)')
    .order('id');
  if (templateError) throw templateError;

  const templateMap = new Map((templateRows || []).map((item) => [String(item.id), item.code]));
  const customCommissions = await getAffiliateCustomCommissions(db, current.id, templateMap);

  const templates = (templateRows || []).map((template) => {
    const hasCustom = Object.prototype.hasOwnProperty.call(customCommissions, template.code);
    const customPercent = hasCustom ? clampCommissionPercent(customCommissions[template.code]) : null;
    const packages = (template.template_packages || [])
      .slice()
      .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
      .map((pkg) => {
        const { percent, isCustom, defaultPercent } = resolveAffiliateCommissionPercent(customCommissions, template, pkg);
        const price = Number(pkg.price || 0);
        return {
          id: pkg.id,
          code: pkg.code,
          name: pkg.name,
          price,
          is_active: pkg.is_active !== false,
          default_commission_percent: defaultPercent,
          effective_commission_percent: percent,
          effective_commission_amount: Math.round(price * percent / 100),
          is_custom_commission: isCustom,
        };
      });
    return {
      id: template.id,
      code: template.code,
      name: template.name,
      category: template.category,
      is_active: template.is_active !== false,
      custom_commission_percent: customPercent,
      packages,
    };
  });

  return c.json({
    ok: true,
    affiliate: current,
    custom_commissions: customCommissions,
    custom_commission_count: Object.keys(customCommissions).length,
    templates,
  });
});

admin.put('/admin/affiliates/:affiliateId/commissions', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) {
    return c.json({ ok: false, message: 'Pengaturan komisi affiliate hanya tersedia pada database utama.' }, 422);
  }
  const db = database(c.env);
  const affiliateId = cleanText(c.req.param('affiliateId'), 80);
  if (!affiliateId) return c.json({ ok: false, message: 'ID affiliate tidak valid.' }, 400);

  const { data: current, error: readError } = await db.from('affiliate_accounts')
    .select('id,full_name,status')
    .eq('id', affiliateId)
    .maybeSingle();
  if (readError) throw readError;
  if (!current) return c.json({ ok: false, message: 'Affiliate tidak ditemukan.' }, 404);
  if (!['active', 'suspended'].includes(current.status)) {
    return c.json({ ok: false, message: 'Data ini belum menjadi akun affiliate yang disetujui.' }, 409);
  }

  const input = await c.req.json().catch(() => ({}));
  const rawCommissions = input?.commissions;
  if (!rawCommissions || typeof rawCommissions !== 'object' || Array.isArray(rawCommissions)) {
    return c.json({ ok: false, message: 'Format data komisi khusus tidak valid.' }, 422);
  }

  const validated = {};
  for (const [templateCode, rawValue] of Object.entries(rawCommissions)) {
    if (rawValue === null || rawValue === undefined || (typeof rawValue === 'string' && rawValue.trim() === '')) {
      continue;
    }
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      return c.json({ ok: false, message: `Persentase komisi untuk template ${templateCode} harus antara 0% sampai 100%.` }, 422);
    }
    validated[templateCode] = Math.round(parsed * 100) / 100;
  }

  const { data: templateRows, error: templateError } = await db.from('templates').select('id,code');
  if (templateError) throw templateError;

  const saved = await saveAffiliateCustomCommissions(db, current.id, validated, templateRows || []);
  const customCount = Object.keys(saved).length;
  return c.json({
    ok: true,
    affiliate_id: current.id,
    custom_commissions: saved,
    custom_commission_count: customCount,
    message: customCount > 0
      ? `Komisi khusus untuk ${current.full_name} berhasil disimpan (${customCount} template).`
      : `Komisi ${current.full_name} dikembalikan ke pengaturan default global.`,
  });
});

admin.patch('/admin/affiliates/:affiliateId/account', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Pengelolaan affiliate hanya tersedia pada database utama.' }, 422);
  const input = await c.req.json().catch(() => ({}));
  const fullName = cleanTemplateField(input.full_name, 120);
  const email = String(input.email || '').trim().toLowerCase().slice(0, 254);
  const phone = normalizeAffiliatePhone(input.phone);
  const nik = String(input.nik || '').replace(/\D/g, '').slice(0, 16);
  const referralCode = String(input.referral_code || '').trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 32);
  if (fullName.length < 2) return c.json({ ok: false, message: 'Nama affiliate minimal 2 karakter.' }, 422);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ ok: false, message: 'Alamat email tidak valid.' }, 422);
  if (!/^\+?\d{9,15}$/.test(phone)) return c.json({ ok: false, message: 'Nomor WhatsApp tidak valid.' }, 422);
  if (!/^\d{16}$/.test(nik)) return c.json({ ok: false, message: 'NIK wajib terdiri dari 16 digit angka.' }, 422);
  if (!/^[a-zA-Z0-9]{3,32}$/.test(referralCode)) return c.json({ ok: false, message: 'Kode referral wajib 3–32 karakter berupa huruf atau angka.' }, 422);

  const rawPassword = input.new_password !== undefined ? input.new_password : input.password;
  const hasPasswordInput = rawPassword !== undefined && rawPassword !== null && String(rawPassword) !== '';
  const newPassword = hasPasswordInput ? String(rawPassword) : '';
  if (hasPasswordInput) {
    if (newPassword.length < 8) return c.json({ ok: false, message: 'Password baru minimal 8 karakter.' }, 422);
    if (new TextEncoder().encode(newPassword).byteLength > 72) {
      return c.json({ ok: false, message: 'Password baru terlalu panjang. Gunakan maksimal 72 byte.' }, 422);
    }
    if (input.confirm_password !== undefined && String(input.confirm_password) !== newPassword) {
      return c.json({ ok: false, message: 'Konfirmasi password baru belum sama.' }, 422);
    }
  }

  const db = database(c.env);
  const { data: current, error: readError } = await db.from('affiliate_accounts')
    .select('id,email,full_name,status')
    .eq('id', c.req.param('affiliateId'))
    .maybeSingle();
  if (readError) throw readError;
  if (!current) return c.json({ ok: false, message: 'Affiliate tidak ditemukan.' }, 404);
  if (!['active', 'suspended'].includes(current.status)) return c.json({ ok: false, message: 'Data ini belum menjadi akun affiliate yang disetujui.' }, 409);

  const { data: updated, error } = await db.from('affiliate_accounts')
    .update({ full_name: fullName, email, phone, nik, referral_code: referralCode, updated_at: new Date().toISOString() })
    .eq('id', current.id)
    .select('id,email,full_name,phone,nik,referral_code,ktp_object_key,status,account_tier,pro_source,pro_activated_at,email_verified_at,reviewed_at,review_note,resubmitted_at,created_at,updated_at')
    .single();
  if (error) {
    if (error.code === '23505' || /duplicate key/i.test(error.message || '')) {
      return c.json({ ok: false, message: 'Email, NIK, atau kode referral sudah digunakan affiliate lain.' }, 409);
    }
    throw error;
  }

  if (hasPasswordInput) {
    const { data: setOk, error: setErr } = await db.rpc('admin_set_affiliate_password', {
      p_affiliate_id: current.id,
      p_new_password: newPassword,
    });
    if (setErr) {
      if (setErr.code === 'PGRST202' || /admin_set_affiliate_password|schema cache/i.test(setErr.message || '')) {
        if (current.status !== 'active') {
          return c.json({
            ok: false,
            message: 'Password akun nonaktif membutuhkan migrasi 2026_11_22_affiliate_custom_commissions.sql (atau aktifkan akun terlebih dahulu).',
          }, 409);
        }
        const { data: changed, error: fallbackErr } = await db.rpc('change_affiliate_password', {
          p_affiliate_id: current.id,
          p_new_password: newPassword,
        });
        if (fallbackErr) {
          if (fallbackErr.code === 'PGRST202' || /change_affiliate_password|schema cache/i.test(fallbackErr.message || '')) {
            return c.json({ ok: false, message: 'Fungsi perubahan password affiliate belum tersedia.' }, 503);
          }
          throw fallbackErr;
        }
        if (!changed) return c.json({ ok: false, message: 'Password affiliate gagal diperbarui.' }, 409);
      } else {
        throw setErr;
      }
    } else if (!setOk) {
      return c.json({ ok: false, message: 'Password affiliate gagal diperbarui.' }, 409);
    }

    const revokedAt = new Date().toISOString();
    await Promise.allSettled([
      db.from('affiliate_sessions').update({ revoked_at: revokedAt }).eq('affiliate_id', current.id).is('revoked_at', null),
      db.from('affiliate_password_resets').update({ used_at: revokedAt }).eq('affiliate_id', current.id).is('used_at', null),
    ]);
  }

  return c.json({
    ok: true,
    affiliate: adminAffiliate(updated),
    password_changed: hasPasswordInput,
    message: hasPasswordInput
      ? 'Data dan password akun affiliate berhasil diperbarui.'
      : 'Data affiliate berhasil diperbarui.',
  });
});

admin.patch('/admin/affiliates/:affiliateId/status', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Pengelolaan affiliate hanya tersedia pada database utama.' }, 422);
  const input = await c.req.json().catch(() => ({}));
  const nextStatus = String(input.status || '');
  if (!['active', 'suspended'].includes(nextStatus)) return c.json({ ok: false, message: 'Status affiliate tidak valid.' }, 422);
  const db = database(c.env);
  const { data: current, error: readError } = await db.from('affiliate_accounts')
    .select('id,status,updated_at')
    .eq('id', c.req.param('affiliateId'))
    .maybeSingle();
  if (readError) throw readError;
  if (!current) return c.json({ ok: false, message: 'Affiliate tidak ditemukan.' }, 404);
  if (!['active', 'suspended'].includes(current.status)) return c.json({ ok: false, message: 'Akun ini belum pernah disetujui sebagai affiliate.' }, 409);
  if (current.status === nextStatus) {
    return c.json({ ok: true, message: nextStatus === 'active' ? 'Akun affiliate sudah aktif.' : 'Akun affiliate sudah dinonaktifkan.' });
  }

  const { data: updated, error } = await db.from('affiliate_accounts')
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq('id', current.id)
    .select('id,email,full_name,phone,nik,referral_code,ktp_object_key,status,account_tier,pro_source,pro_activated_at,email_verified_at,reviewed_at,review_note,resubmitted_at,created_at,updated_at')
    .single();
  if (error) throw error;
  try {
    const sent = await sendAffiliateAccountStatusEmail(c.env, updated, nextStatus);
    if (sent?.skipped) throw new Error('SMTP admin belum dikonfigurasi.');
  } catch (sendError) {
    const { error: rollbackError } = await db.from('affiliate_accounts')
      .update({ status: current.status, updated_at: current.updated_at })
      .eq('id', current.id);
    if (rollbackError) console.error('Rollback status affiliate gagal:', rollbackError);
    console.error('Email status affiliate gagal:', sendError);
    return c.json({ ok: false, message: 'Email pemberitahuan gagal dikirim. Status akun belum diubah, silakan coba lagi.' }, 502);
  }
  if (nextStatus === 'suspended') {
    const { error: sessionError } = await db.from('affiliate_sessions')
      .update({ revoked_at: new Date().toISOString() })
      .eq('affiliate_id', current.id)
      .is('revoked_at', null);
    if (sessionError) console.error('Gagal mencabut sesi affiliate yang dinonaktifkan:', sessionError);
  }
  return c.json({
    ok: true,
    affiliate: adminAffiliate(updated),
    message: nextStatus === 'active'
      ? 'Akun affiliate berhasil diaktifkan kembali dan email pemberitahuan telah dikirim.'
      : 'Akun affiliate berhasil dinonaktifkan, seluruh sesi login dicabut, dan email pemberitahuan telah dikirim.',
  });
});

admin.delete('/admin/affiliates/:affiliateId', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Pengelolaan affiliate hanya tersedia pada database utama.' }, 422);
  const affiliateId = cleanText(c.req.param('affiliateId'), 80);
  if (!affiliateId) return c.json({ ok: false, message: 'ID affiliate tidak valid.' }, 400);

  const db = database(c.env);
  const { data: current, error: readError } = await db.from('affiliate_accounts')
    .select('id,full_name,email,status,ktp_object_key,social_proof_object_key')
    .eq('id', affiliateId)
    .maybeSingle();
  if (readError) throw readError;
  if (!current) return c.json({ ok: false, message: 'Data affiliate tidak ditemukan.' }, 404);

  const isR2Key = (val) => {
    const s = String(val || '').trim();
    return Boolean(s && !s.startsWith('/') && !/^https?:\/\//i.test(s) && !s.startsWith('data:'));
  };
  const r2Keys = new Set();
  if (isR2Key(current.ktp_object_key)) r2Keys.add(current.ktp_object_key.trim());
  if (isR2Key(current.social_proof_object_key)) r2Keys.add(current.social_proof_object_key.trim());

  try {
    const { data: withdrawalRows } = await db.from('affiliate_withdrawals')
      .select('transfer_proof_object_key')
      .eq('affiliate_id', current.id);
    (withdrawalRows || []).forEach((row) => {
      if (isR2Key(row?.transfer_proof_object_key)) r2Keys.add(row.transfer_proof_object_key.trim());
    });
  } catch {}

  try {
    const { data: upgradeRows } = await db.from('affiliate_pro_upgrade_requests')
      .select('proof_object_key')
      .eq('affiliate_id', current.id);
    (upgradeRows || []).forEach((row) => {
      if (isR2Key(row?.proof_object_key)) r2Keys.add(row.proof_object_key.trim());
    });
  } catch {}

  try {
    await db.from('affiliate_login_history').delete().eq('affiliate_id', current.id);
  } catch {}

  const { error: detachOrdersError } = await db.from('orders')
    .update({ affiliate_id: null })
    .eq('affiliate_id', current.id);
  if (detachOrdersError) throw detachOrdersError;

  await deleteAffiliateCustomCommissionsFallback(db, current.id);

  const { error: deleteError } = await db.from('affiliate_accounts')
    .delete()
    .eq('id', current.id);
  if (deleteError) throw deleteError;

  if (c.env.MEDIA && r2Keys.size > 0) {
    await Promise.allSettled([...r2Keys].map((key) => c.env.MEDIA.delete(key).catch(() => {})));
  }

  return c.json({
    ok: true,
    deleted_id: current.id,
    message: `Data affiliate ${current.full_name} berhasil dihapus permanen.`,
  });
});

admin.patch('/admin/affiliates/:affiliateId/review', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Review affiliate hanya tersedia pada database utama.' }, 422);
  const input = await c.req.json().catch(() => ({}));
  const decision = String(input.decision || '');
  const reviewNote = cleanTemplateField(input.review_note, 500);
  if (!['approved', 'rejected'].includes(decision)) return c.json({ ok: false, message: 'Keputusan review tidak valid.' }, 422);
  if (decision === 'rejected' && !reviewNote) return c.json({ ok: false, message: 'Alasan penolakan wajib diisi agar dapat dikirim ke affiliate.' }, 422);

  const db = database(c.env);
  const { data: account, error: readError } = await db.from('affiliate_accounts')
    .select('id,email,full_name,email_verified_at,nik,ktp_object_key,social_platform,social_handle,social_follower_count,social_proof_object_key,status,reviewed_at,review_note,resubmitted_at')
    .eq('id', c.req.param('affiliateId'))
    .maybeSingle();
  if (readError) throw readError;
  if (!account) return c.json({ ok: false, message: 'Pendaftaran affiliate tidak ditemukan.' }, 404);
  if (account.status !== 'pending') return c.json({ ok: false, message: 'Pendaftaran ini sudah pernah direview.' }, 409);
  if (decision === 'approved' && !account.email_verified_at) return c.json({ ok: false, message: 'Email pendaftar belum diverifikasi.' }, 422);
  if (decision === 'approved' && (!account.nik || !account.ktp_object_key)) return c.json({ ok: false, message: 'Data NIK atau KTP belum lengkap.' }, 422);
  if (decision === 'approved' && (!account.social_platform || !account.social_handle || account.social_follower_count == null || !account.social_proof_object_key)) return c.json({ ok: false, message: 'Data media sosial affiliate belum lengkap.' }, 422);

  const nextStatus = decision === 'approved' ? 'active' : 'rejected';
  const reviewTimestamp = new Date().toISOString();
  const { data: updated, error: updateError } = await db.from('affiliate_accounts')
    .update({ status: nextStatus, reviewed_at: reviewTimestamp, review_note: reviewNote || null })
    .eq('id', account.id)
    .select('id,email,full_name,phone,nik,referral_code,ktp_object_key,social_platform,social_handle,social_follower_count,social_proof_object_key,status,account_tier,pro_source,pro_activated_at,email_verified_at,reviewed_at,review_note,resubmitted_at,created_at,updated_at')
    .single();
  if (updateError) throw updateError;
  const { data: historyEntry, error: historyError } = await db.from('affiliate_review_history')
    .insert({ affiliate_id: account.id, action: decision, note: reviewNote || null, created_at: reviewTimestamp })
    .select('id,action,note,created_at')
    .single();
  if (historyError) {
    await db.from('affiliate_accounts')
      .update({ status: account.status, reviewed_at: account.reviewed_at, review_note: account.review_note })
      .eq('id', account.id);
    console.error('Riwayat review affiliate gagal disimpan:', historyError);
    return c.json({ ok: false, message: 'Gagal memproses review. Silakan coba lagi.' }, 500);
  }
  try {
    if (decision === 'rejected') {
      await issueAffiliateCorrection(c, db, updated, reviewNote);
    } else {
      const sent = await sendAffiliateReviewEmail(c.env, updated, decision, reviewNote);
      if (sent?.skipped) throw new Error('SMTP admin belum dikonfigurasi.');
    }
  } catch (sendError) {
    await db.from('affiliate_review_history').delete().eq('id', historyEntry.id);
    const { error: rollbackError } = await db.from('affiliate_accounts')
      .update({ status: account.status, reviewed_at: account.reviewed_at, review_note: account.review_note })
      .eq('id', account.id);
    if (rollbackError) console.error('Rollback review affiliate gagal:', rollbackError);
    console.error('Email hasil review affiliate gagal:', sendError);
    return c.json({ ok: false, message: 'Email hasil review gagal dikirim. Status pendaftaran belum diubah, silakan coba lagi.' }, 502);
  }
  if (nextStatus !== 'active') {
    const { error: sessionError } = await db.from('affiliate_sessions')
      .update({ revoked_at: new Date().toISOString() })
      .eq('affiliate_id', account.id)
      .is('revoked_at', null);
    if (sessionError) throw sessionError;
  }
  const { data: reviewHistory, error: reviewHistoryError } = await db.from('affiliate_review_history')
    .select('id,action,note,created_at')
    .eq('affiliate_id', account.id)
    .order('created_at', { ascending: true });
  if (reviewHistoryError) console.error('Gagal memuat ulang riwayat review affiliate:', reviewHistoryError);
  return c.json({
    ok: true,
    affiliate: {
      ...adminAffiliate(updated),
      review_history: reviewHistoryError ? [historyEntry] : reviewHistory,
    },
    message: decision === 'approved' ? 'Pendaftaran disetujui dan hasilnya dikirim melalui email.' : 'Pendaftaran ditolak dan alasannya dikirim melalui email.',
  });
});

admin.post('/admin/affiliates/:affiliateId/resend-correction', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Fitur ini hanya tersedia pada database utama.' }, 422);
  const db = database(c.env);
  const { data: account, error } = await db.from('affiliate_accounts')
    .select('id,email,full_name,status,review_note')
    .eq('id', c.req.param('affiliateId'))
    .maybeSingle();
  if (error) throw error;
  if (!account) return c.json({ ok: false, message: 'Pendaftaran affiliate tidak ditemukan.' }, 404);
  if (account.status !== 'rejected') return c.json({ ok: false, message: 'Link perbaikan hanya dapat dikirim untuk pendaftaran yang ditolak.' }, 409);
  if (!account.review_note) return c.json({ ok: false, message: 'Alasan penolakan belum tersedia.' }, 422);

  try {
    await issueAffiliateCorrection(c, db, account, account.review_note);
  } catch (sendError) {
    console.error('Kirim ulang email perbaikan affiliate gagal:', sendError);
    return c.json({ ok: false, message: 'Email perbaikan gagal dikirim. Silakan coba lagi.' }, 502);
  }
  return c.json({ ok: true, message: 'Email berisi alasan dan link perbaikan berhasil dikirim ulang.' });
});

async function issueAffiliateEmailVerification(c, db, account) {
  const token = randomToken(32);
  const tokenHash = await sha256(token);
  const expiresAt = new Date(Date.now() + (24 * 60 * 60 * 1000)).toISOString();

  await db.from('affiliate_email_verifications')
    .delete()
    .eq('affiliate_id', account.id)
    .is('used_at', null);

  const { data: created, error: insertError } = await db.from('affiliate_email_verifications')
    .insert({ affiliate_id: account.id, token_hash: tokenHash, expires_at: expiresAt })
    .select('id')
    .single();
  if (insertError) throw insertError;

  const verificationUrl = affiliateAppUrl(c, `/verify-email?token=${encodeURIComponent(token)}`);
  try {
    const sent = await sendAffiliateVerificationEmail(c.env, account, verificationUrl);
    if (sent?.skipped) throw new Error('SMTP affiliate belum dikonfigurasi.');
  } catch (sendError) {
    if (created?.id) {
      await db.from('affiliate_email_verifications').delete().eq('id', created.id).catch(() => {});
    }
    throw sendError;
  }
  return verificationUrl;
}

admin.post('/admin/affiliates/:affiliateId/resend-verification', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Fitur ini hanya tersedia pada database utama.' }, 422);
  const affiliateId = cleanText(c.req.param('affiliateId'), 80);
  if (!affiliateId) return c.json({ ok: false, message: 'ID affiliate tidak valid.' }, 400);

  const db = database(c.env);
  const { data: account, error } = await db.from('affiliate_accounts')
    .select('id,email,full_name,status,email_verified_at')
    .eq('id', affiliateId)
    .maybeSingle();
  if (error) throw error;
  if (!account) return c.json({ ok: false, message: 'Data pendaftar affiliate tidak ditemukan.' }, 404);
  if (account.email_verified_at) {
    return c.json({ ok: false, message: 'Email pendaftar ini sudah terverifikasi.' }, 409);
  }

  try {
    await issueAffiliateEmailVerification(c, db, account);
  } catch (sendError) {
    console.error('Kirim ulang email verifikasi affiliate gagal:', sendError);
    return c.json({ ok: false, message: 'Email verifikasi gagal dikirim. Periksa konfigurasi SMTP lalu coba lagi.' }, 502);
  }
  return c.json({ ok: true, message: `Email verifikasi berhasil dikirim ulang ke ${account.email}.` });
});

admin.patch('/admin/affiliates/:affiliateId/registration', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Fitur ini hanya tersedia pada database utama.' }, 422);
  const affiliateId = cleanText(c.req.param('affiliateId'), 80);
  if (!affiliateId) return c.json({ ok: false, message: 'ID affiliate tidak valid.' }, 400);

  const input = await c.req.json().catch(() => ({}));
  const fullName = cleanTemplateField(input.full_name, 120);
  const email = cleanText(input.email, 254).toLowerCase();
  const phone = normalizeAffiliatePhone(input.phone);
  const nik = String(input.nik || '').replace(/\D/g, '').slice(0, 16);
  const socialPlatform = cleanTemplateField(input.social_platform, 60);
  const socialHandle = cleanTemplateField(input.social_handle, 80).replace(/^@+/, '');
  const rawFollowers = input.social_follower_count;
  const followersNum = rawFollowers === '' || rawFollowers == null ? null : Number(String(rawFollowers).replace(/[^\d]/g, ''));
  const resendVerification = input.resend_verification === true;

  if (fullName.length < 2) return c.json({ ok: false, message: 'Nama lengkap minimal 2 karakter.' }, 422);
  if (!validEmail(email)) return c.json({ ok: false, message: 'Format email tidak valid.' }, 422);
  if (!validPhone(phone)) return c.json({ ok: false, message: 'Nomor WhatsApp tidak valid.' }, 422);
  if (nik && nik.length !== 16) return c.json({ ok: false, message: 'NIK harus terdiri dari 16 digit angka.' }, 422);
  if (followersNum !== null && (!Number.isFinite(followersNum) || followersNum < 0)) {
    return c.json({ ok: false, message: 'Jumlah followers tidak valid.' }, 422);
  }

  const db = database(c.env);
  const { data: current, error: readError } = await db.from('affiliate_accounts')
    .select('id,email,full_name,phone,nik,status,email_verified_at,social_platform,social_handle,social_follower_count')
    .eq('id', affiliateId)
    .maybeSingle();
  if (readError) throw readError;
  if (!current) return c.json({ ok: false, message: 'Data pendaftar affiliate tidak ditemukan.' }, 404);

  const { data: duplicateEmail, error: dupEmailError } = await db.from('affiliate_accounts')
    .select('id')
    .ilike('email', email)
    .neq('id', current.id)
    .maybeSingle();
  if (dupEmailError) throw dupEmailError;
  if (duplicateEmail) {
    return c.json({ ok: false, message: 'Email tersebut sudah digunakan oleh akun affiliate lain.' }, 409);
  }

  if (nik) {
    const { data: duplicateNik, error: dupNikError } = await db.from('affiliate_accounts')
      .select('id')
      .eq('nik', nik)
      .neq('id', current.id)
      .maybeSingle();
    if (dupNikError) throw dupNikError;
    if (duplicateNik) {
      return c.json({ ok: false, message: 'NIK tersebut sudah digunakan oleh akun affiliate lain.' }, 409);
    }
  }

  const emailChanged = String(current.email || '').trim().toLowerCase() !== email;
  const updatePayload = {
    full_name: fullName,
    email,
    phone,
    ...(nik ? { nik } : {}),
    social_platform: socialPlatform || current.social_platform || null,
    social_handle: socialHandle || null,
    social_follower_count: followersNum,
    ...(emailChanged ? { email_verified_at: null } : {}),
  };

  const { data: updated, error: updateError } = await db.from('affiliate_accounts')
    .update(updatePayload)
    .eq('id', current.id)
    .select('id,email,full_name,phone,nik,status,email_verified_at,social_platform,social_handle,social_follower_count')
    .single();
  if (updateError) throw updateError;

  let verificationSent = false;
  let verificationError = '';
  if (resendVerification && !updated.email_verified_at) {
    try {
      await issueAffiliateEmailVerification(c, db, updated);
      verificationSent = true;
    } catch (sendError) {
      console.error('Kirim email verifikasi setelah edit data gagal:', sendError);
      verificationError = 'Data tersimpan, namun pengiriman ulang verifikasi gagal. Coba klik "Kirim ulang verifikasi email".';
    }
  }

  const message = verificationSent
    ? `Data pendaftar ${updated.full_name} berhasil diperbarui dan email verifikasi telah dikirim ke ${updated.email}.`
    : verificationError || `Data pendaftar ${updated.full_name} berhasil diperbarui.`;

  return c.json({
    ok: true,
    affiliate: updated,
    verification_sent: verificationSent,
    message,
  });
});

admin.patch('/admin/affiliates/:affiliateId/email', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) return c.json({ ok: false, message: 'Fitur ini hanya tersedia pada database utama.' }, 422);
  const affiliateId = cleanText(c.req.param('affiliateId'), 80);
  if (!affiliateId) return c.json({ ok: false, message: 'ID affiliate tidak valid.' }, 400);

  const input = await c.req.json().catch(() => ({}));
  const email = cleanText(input.email, 254).toLowerCase();
  const resendVerification = input.resend_verification === true;
  if (!validEmail(email)) {
    return c.json({ ok: false, message: 'Format email tidak valid.' }, 422);
  }

  const db = database(c.env);
  const { data: current, error: readError } = await db.from('affiliate_accounts')
    .select('id,email,full_name,status,email_verified_at')
    .eq('id', affiliateId)
    .maybeSingle();
  if (readError) throw readError;
  if (!current) return c.json({ ok: false, message: 'Data pendaftar affiliate tidak ditemukan.' }, 404);

  const { data: duplicate, error: dupError } = await db.from('affiliate_accounts')
    .select('id')
    .ilike('email', email)
    .neq('id', current.id)
    .maybeSingle();
  if (dupError) throw dupError;
  if (duplicate) {
    return c.json({ ok: false, message: 'Email tersebut sudah digunakan oleh akun affiliate lain.' }, 409);
  }

  const emailChanged = String(current.email || '').trim().toLowerCase() !== email;
  const updatePayload = emailChanged
    ? { email, email_verified_at: null }
    : { email };

  const { data: updated, error: updateError } = await db.from('affiliate_accounts')
    .update(updatePayload)
    .eq('id', current.id)
    .select('id,email,full_name,status,email_verified_at')
    .single();
  if (updateError) throw updateError;

  let verificationSent = false;
  let verificationError = '';
  if (resendVerification && !updated.email_verified_at) {
    try {
      await issueAffiliateEmailVerification(c, db, updated);
      verificationSent = true;
    } catch (sendError) {
      console.error('Kirim email verifikasi setelah edit email gagal:', sendError);
      verificationError = 'Email tersimpan, namun pengiriman ulang verifikasi gagal. Coba klik "Kirim ulang verifikasi".';
    }
  }

  const message = verificationSent
    ? `Email diperbarui ke ${updated.email} dan tautan verifikasi berhasil dikirim.`
    : verificationError || (emailChanged
      ? `Email berhasil diperbarui ke ${updated.email}.`
      : 'Email tidak berubah.');

  return c.json({
    ok: true,
    affiliate: updated,
    verification_sent: verificationSent,
    message,
  });
});

admin.get('/admin/media/*', (c) => servePublicR2Media(c, /^\/api\/admin\/media\//, { notFoundMessage: 'Gambar tidak tersedia.' }));

admin.post('/admin/homepage/hero-image', async (c) => {
  if (!hasRealSupabaseConfig(c.env)) {
    return c.json({ ok: false, message: 'Pengaturan homepage hanya tersedia pada database utama.' }, 422);
  }

  const form = await c.req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return c.json({ ok: false, message: 'Pilih gambar hero terlebih dahulu.' }, 422);
  if (file.size > 4 * 1024 * 1024) return c.json({ ok: false, message: 'Ukuran gambar maksimal 4 MB.' }, 422);
  if (!(await validImageFile(file))) return c.json({ ok: false, message: 'Format gambar harus JPG, PNG, atau WEBP.' }, 422);
  if (!c.env.MEDIA) return c.json({ ok: false, message: 'Penyimpanan gambar belum tersedia.' }, 503);

  const db = database(c.env);
  const current = await homepageAdminSettings(db);
  const key = `homepage/hero/${crypto.randomUUID()}.${imageExtension(file)}`;
  await c.env.MEDIA.put(key, file.stream(), {
    httpMetadata: { contentType: file.type, cacheControl: 'public, max-age=31536000, immutable' },
    customMetadata: { originalName: String(file.name || 'homepage-hero').slice(0, 150) },
  });

  const { error } = await db.from('site_settings').upsert({
    key: 'homepage_hero_image',
    value: key,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'key' });
  if (error) {
    await c.env.MEDIA.delete(key);
    if (['42P01', 'PGRST205'].includes(error.code)) {
      return c.json({ ok: false, message: 'Pengaturan homepage belum tersedia. Jalankan migration homepage terlebih dahulu.' }, 503);
    }
    throw error;
  }

  if (current.hero_image_key?.startsWith('homepage/hero/') && current.hero_image_key !== key) {
    await c.env.MEDIA.delete(current.hero_image_key);
  }
  return c.json({
    ok: true,
    hero_image_key: key,
    hero_image_url: `/api/admin/media/${key}`,
    message: 'Gambar hero homepage berhasil diganti.',
  });
});

admin.patch('/admin/templates/:templateCode', async (c) => {
  const input = await c.req.json().catch(() => ({}));
  const update = {
    name: cleanTemplateField(input.name, 100),
    category: cleanTemplateField(input.category, 50),
    description: cleanTemplateField(input.description, 255),
  };
  if (!update.name) return c.json({ ok: false, message: 'Nama template wajib diisi.' }, 422);
  if (!update.category) return c.json({ ok: false, message: 'Kategori template wajib diisi.' }, 422);
  if (!update.description) return c.json({ ok: false, message: 'Deskripsi template wajib diisi.' }, 422);

  if (!hasRealSupabaseConfig(c.env)) {
    const template = demoTemplates().find((item) => item.code === c.req.param('templateCode'));
    if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);
    Object.assign(template, update);
    return c.json({ ok: true, template: adminTemplate(c.env, template), message: 'Informasi template berhasil disimpan.' });
  }

  const { data: template, error } = await database(c.env).from('templates')
    .update(update)
    .eq('code', c.req.param('templateCode'))
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);
  return c.json({ ok: true, template: adminTemplate(c.env, template), message: 'Informasi template berhasil disimpan.' });
});

admin.patch('/admin/templates/:templateCode/visibility', async (c) => {
  const input = await c.req.json().catch(() => ({}));
  const isActive = input.is_active === true;
  const templateCode = c.req.param('templateCode');
  if (!hasRealSupabaseConfig(c.env)) {
    const template = demoTemplates().find((item) => item.code === templateCode);
    if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);
    template.is_active = isActive;
    return c.json({ ok: true, is_active: isActive, message: isActive ? 'Template ditampilkan kembali.' : 'Template disembunyikan dari katalog.' });
  }
  const { data: template, error } = await database(c.env).from('templates')
    .update({ is_active: isActive })
    .eq('code', templateCode)
    .select('id,is_active')
    .maybeSingle();
  if (error) throw error;
  if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);
  return c.json({ ok: true, is_active: template.is_active, message: isActive ? 'Template ditampilkan kembali.' : 'Template disembunyikan dari katalog.' });
});

admin.post('/admin/templates/:templateCode/cover', async (c) => {
  const form = await c.req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return c.json({ ok: false, message: 'Pilih gambar sampul terlebih dahulu.' }, 422);
  if (file.size > 4 * 1024 * 1024) return c.json({ ok: false, message: 'Ukuran sampul maksimal 4 MB.' }, 422);
  if (!(await validImageFile(file))) return c.json({ ok: false, message: 'Format sampul harus JPG, PNG, atau WEBP.' }, 422);
  if (!c.env.MEDIA) return c.json({ ok: false, message: 'Penyimpanan gambar belum tersedia.' }, 503);

  const templateCode = c.req.param('templateCode');
  let template;
  if (!hasRealSupabaseConfig(c.env)) {
    template = demoTemplates().find((item) => item.code === templateCode);
  } else {
    const codesToTry = Array.from(new Set([templateCode, canonicalTemplateCode(templateCode)].filter(Boolean)));
    const { data, error } = await database(c.env).from('templates').select('*').in('code', codesToTry).limit(1).maybeSingle();
    if (error) throw error;
    template = data;
  }
  if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);

  const safeCode = String(templateCode).replace(/[^a-z0-9_-]/gi, '').slice(0, 50) || 'template';
  const oldThumbnail = String(template.thumbnail || '');
  const key = `template-covers/${safeCode}/${crypto.randomUUID()}.${imageExtension(file)}`;
  await c.env.MEDIA.put(key, file.stream(), {
    httpMetadata: { contentType: file.type, cacheControl: 'public, max-age=31536000, immutable' },
    customMetadata: { originalName: String(file.name || 'cover').slice(0, 150) },
  });

  try {
    if (!hasRealSupabaseConfig(c.env)) template.thumbnail = key;
    else {
      const { error } = await database(c.env).from('templates').update({ thumbnail: key }).eq('id', template.id);
      if (error) throw error;
    }
  } catch (error) {
    await c.env.MEDIA.delete(key);
    throw error;
  }

  if (oldThumbnail.startsWith('template-covers/') && oldThumbnail !== key) await c.env.MEDIA.delete(oldThumbnail);
  return c.json({
    ok: true,
    thumbnail: key,
    thumbnail_url: templateCoverUrl(c.env, key),
    message: 'Gambar sampul berhasil diganti.',
  });
});

admin.post('/admin/templates/:templateCode/phone-cover', async (c) => {
  const form = await c.req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return c.json({ ok: false, message: 'Pilih gambar sampul HP terlebih dahulu.' }, 422);
  if (file.size > 4 * 1024 * 1024) return c.json({ ok: false, message: 'Ukuran sampul HP maksimal 4 MB.' }, 422);
  if (!(await validImageFile(file))) return c.json({ ok: false, message: 'Format sampul HP harus JPG, PNG, atau WEBP.' }, 422);
  if (!c.env.MEDIA) return c.json({ ok: false, message: 'Penyimpanan gambar belum tersedia.' }, 503);

  const templateCode = c.req.param('templateCode');
  let template;
  if (!hasRealSupabaseConfig(c.env)) {
    template = demoTemplates().find((item) => item.code === templateCode);
  } else {
    const { data, error } = await database(c.env).from('templates').select('*').eq('code', templateCode).maybeSingle();
    if (error) throw error;
    template = data;
  }
  if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);

  const safeCode = String(templateCode).replace(/[^a-z0-9_-]/gi, '').slice(0, 50) || 'template';
  const oldPhoneCover = String(template.phone_cover || '');
  const key = `template-phone-covers/${safeCode}/${crypto.randomUUID()}.${imageExtension(file)}`;
  await c.env.MEDIA.put(key, file.stream(), {
    httpMetadata: { contentType: file.type, cacheControl: 'public, max-age=31536000, immutable' },
    customMetadata: { originalName: String(file.name || 'phone-cover').slice(0, 150) },
  });

  try {
    if (!hasRealSupabaseConfig(c.env)) template.phone_cover = key;
    else {
      const { error } = await database(c.env).from('templates').update({ phone_cover: key }).eq('id', template.id);
      if (error) throw error;
    }
  } catch (error) {
    await c.env.MEDIA.delete(key);
    throw error;
  }

  if (oldPhoneCover.startsWith('template-phone-covers/') && oldPhoneCover !== key) {
    await c.env.MEDIA.delete(oldPhoneCover).catch(() => {});
  }

  return c.json({
    ok: true,
    phone_cover: key,
    phone_cover_url: templateCoverUrl(c.env, key),
    message: 'Sampul HP berhasil diperbarui.',
  });
});

admin.delete('/admin/templates/:templateCode/phone-cover', async (c) => {
  const templateCode = c.req.param('templateCode');
  let template;
  if (!hasRealSupabaseConfig(c.env)) {
    template = demoTemplates().find((item) => item.code === templateCode);
  } else {
    const { data, error } = await database(c.env).from('templates').select('*').eq('code', templateCode).maybeSingle();
    if (error) throw error;
    template = data;
  }
  if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);

  const oldPhoneCover = String(template.phone_cover || '');
  if (oldPhoneCover.startsWith('template-phone-covers/')) {
    await c.env.MEDIA.delete(oldPhoneCover).catch(() => {});
  }

  if (!hasRealSupabaseConfig(c.env)) {
    template.phone_cover = null;
  } else {
    const { error } = await database(c.env).from('templates').update({ phone_cover: null }).eq('id', template.id);
    if (error) throw error;
  }

  return c.json({
    ok: true,
    phone_cover: null,
    phone_cover_url: null,
    message: 'Sampul HP berhasil direset ke sampul bawaan.',
  });
});

admin.patch('/admin/templates/:templateCode/packages/:packageCode/price', async (c) => {
  const input = await c.req.json().catch(() => ({}));
  const price = Math.max(0, Number(input.price ?? 0));
  const hasCommission = input.commission_percent !== undefined && input.commission_percent !== null;
  const commissionPercent = Number(input.commission_percent ?? 0);
  if (!Number.isFinite(price)) {
    return c.json({ ok: false, message: 'Harga paket tidak valid.' }, 400);
  }
  if (hasCommission && (!Number.isFinite(commissionPercent) || commissionPercent < 0 || commissionPercent > 100)) {
    return c.json({ ok: false, message: 'Komisi affiliate harus berada di antara 0% sampai 100%.' }, 422);
  }

  if (!hasRealSupabaseConfig(c.env)) {
    const template = demoTemplates().find((item) => item.code === c.req.param('templateCode'));
    if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);
    const selectedPackage = template.template_packages?.find((item) => item.code === c.req.param('packageCode'));
    if (!selectedPackage) return c.json({ ok: false, message: 'Paket template tidak ditemukan.' }, 404);
    selectedPackage.price = Math.round(price);
    if (hasCommission) selectedPackage.affiliate_commission_default_percent = Math.round(commissionPercent * 100) / 100;
    if (template.packages) {
      const packageMatch = template.packages.find((item) => item.code === c.req.param('packageCode'));
      if (packageMatch) {
        packageMatch.price = Math.round(price);
        if (hasCommission) packageMatch.affiliate_commission_default_percent = Math.round(commissionPercent * 100) / 100;
      }
    }
    return c.json({ ok: true, template_code: template.code, package_code: selectedPackage.code, price: Math.round(price), commission_percent: Number(selectedPackage.affiliate_commission_default_percent || 0) });
  }

  const db = database(c.env);
  const { data: template, error: templateError } = await db.from('templates').select('id').eq('code', c.req.param('templateCode')).maybeSingle();
  if (templateError) throw templateError;
  if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);
  const { data: selectedPackage, error: packageError } = await db.from('template_packages').select('id,affiliate_commission_default_percent').eq('template_id', template.id).eq('code', c.req.param('packageCode')).maybeSingle();
  if (packageError) throw packageError;
  if (!selectedPackage) return c.json({ ok: false, message: 'Paket template tidak ditemukan.' }, 404);
  const nextCommission = hasCommission ? Math.round(commissionPercent * 100) / 100 : Number(selectedPackage.affiliate_commission_default_percent || 0);
  const { error } = await db.from('template_packages').update({ price: Math.round(price), affiliate_commission_default_percent: nextCommission }).eq('id', selectedPackage.id);
  if (error) throw error;
  return c.json({ ok: true, template_code: template.code, package_code: c.req.param('packageCode'), price: Math.round(price), commission_percent: nextCommission });
});

admin.patch('/admin/templates/:templateCode/packages/:packageCode/visibility', async (c) => {
  const input = await c.req.json().catch(() => ({}));
  const isActive = input.is_active === true;
  const templateCode = c.req.param('templateCode');
  const packageCode = c.req.param('packageCode');
  if (!hasRealSupabaseConfig(c.env)) {
    const template = demoTemplates().find((item) => item.code === templateCode);
    const selectedPackage = template?.template_packages?.find((item) => item.code === packageCode);
    if (!template || !selectedPackage) return c.json({ ok: false, message: 'Paket template tidak ditemukan.' }, 404);
    selectedPackage.is_active = isActive;
    return c.json({ ok: true, is_active: isActive, message: isActive ? 'Paket ditampilkan kembali.' : 'Paket disembunyikan dari katalog.' });
  }
  const db = database(c.env);
  const { data: template, error: templateError } = await db.from('templates').select('id').eq('code', templateCode).maybeSingle();
  if (templateError) throw templateError;
  if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);
  const { data: selectedPackage, error } = await db.from('template_packages')
    .update({ is_active: isActive })
    .eq('template_id', template.id)
    .eq('code', packageCode)
    .select('id,is_active')
    .maybeSingle();
  if (error) throw error;
  if (!selectedPackage) return c.json({ ok: false, message: 'Paket template tidak ditemukan.' }, 404);
  return c.json({ ok: true, is_active: selectedPackage.is_active, message: isActive ? 'Paket ditampilkan kembali.' : 'Paket disembunyikan dari katalog.' });
});

admin.get('/admin/templates/:templateCode/editor-demo', async (c) => {
  const templateCode = c.req.param('templateCode');
  const templates = await allTemplates(c.env);
  const template = templates.find((item) => item.code === templateCode || canonicalTemplateCode(item.code) === canonicalTemplateCode(templateCode));
  if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);

  const demoData = await getTemplateDemoData(c.env, templateCode);
  c.header('Cache-Control', 'no-store, no-cache, must-revalidate');
  return c.json({
    ok: true,
    template: adminTemplate(c.env, template),
    packages: template.packages || [],
    invitation: demoData.invitation,
    gallery: demoData.gallery,
  });
});

admin.put('/admin/templates/:templateCode/editor-demo', async (c) => {
  const templateCode = c.req.param('templateCode');
  const input = await c.req.json().catch(() => ({}));
  const invitation = input.invitation || {};

  const cleanInvitation = {
    groom_full_name: cleanTemplateField(invitation.groom_full_name, 150),
    groom_nickname: cleanTemplateField(invitation.groom_nickname, 80),
    groom_father: cleanTemplateField(invitation.groom_father, 150),
    groom_mother: cleanTemplateField(invitation.groom_mother, 150),
    bride_full_name: cleanTemplateField(invitation.bride_full_name, 150),
    bride_nickname: cleanTemplateField(invitation.bride_nickname, 80),
    bride_father: cleanTemplateField(invitation.bride_father, 150),
    bride_mother: cleanTemplateField(invitation.bride_mother, 150),
    akad_date: cleanTemplateField(invitation.akad_date, 20),
    akad_start_time: cleanTemplateField(invitation.akad_start_time, 10),
    akad_end_time: cleanTemplateField(invitation.akad_end_time, 10),
    reception_date: cleanTemplateField(invitation.reception_date, 20),
    reception_start_time: cleanTemplateField(invitation.reception_start_time, 10),
    reception_end_time: cleanTemplateField(invitation.reception_end_time, 10),
    venue_name: cleanTemplateField(invitation.venue_name, 180),
    venue_address: cleanMultilineTemplateField(invitation.venue_address, 1000),
    maps_url: cleanTemplateField(invitation.maps_url, 500),
    nearest_landmark: cleanTemplateField(invitation.nearest_landmark, 240),
    route_directions: cleanMultilineTemplateField(invitation.route_directions, 1200),
    transportation_guide: cleanMultilineTemplateField(invitation.transportation_guide, 1000),
    love_story: cleanMultilineTemplateField(invitation.love_story, 3000),
    instagram: cleanTemplateField(invitation.instagram, 100),
    music_title: cleanTemplateField(invitation.music_title, 150),
    guest_name: cleanTemplateField(invitation.guest_name, 100) || 'Bapak/Ibu/Saudara/i',
    guest_salutation: cleanTemplateField(invitation.guest_salutation, 60) || 'Kepada Yth.',
    guest_list: Array.isArray(invitation.guest_list)
      ? invitation.guest_list.map((g, idx) => ({
          id: g.id || `guest-${idx + 1}`,
          name: cleanTemplateField(g.name, 100),
          salutation: cleanTemplateField(g.salutation, 60) || 'Kepada Yth.',
        })).filter((g) => g.name)
      : [],
    gift_accounts: Array.isArray(invitation.gift_accounts)
      ? invitation.gift_accounts.map((acc, idx) => ({
          id: acc.id || `gift-${idx + 1}`,
          provider: cleanTemplateField(acc.provider, 50) || 'Bank',
          account_number: cleanTemplateField(acc.account_number, 50),
          account_name: cleanTemplateField(acc.account_name, 100),
          label: cleanTemplateField(acc.label, 80),
        })).filter((acc) => acc.account_number)
      : [],
    greetings: Array.isArray(invitation.greetings)
      ? invitation.greetings.map((g, idx) => ({
          id: g.id || `greet-${idx + 1}`,
          guest_name: cleanTemplateField(g.guest_name, 120),
          attendance_status: ['attending', 'not_attending', 'unsure'].includes(g.attendance_status) ? g.attendance_status : 'attending',
          message: cleanMultilineTemplateField(g.message, 500),
          created_at: g.created_at || new Date().toISOString(),
        })).filter((g) => g.guest_name && g.message)
      : [],
  };

  const themeColors =
    extractThemeColorsForPersistence(invitation, templateCode) ||
    extractVintageColorsFromPayload(invitation);
  if (themeColors) {
    cleanInvitation.theme_colors = themeColors;
  }

  const updated = await saveTemplateDemoData(c.env, templateCode, { invitation: cleanInvitation });
  return c.json({
    ok: true,
    message: 'Data editor demo berhasil disimpan.',
    invitation: updated.invitation,
    gallery: updated.gallery,
  });
});

admin.post('/admin/templates/:templateCode/editor-demo/music', async (c) => {
  const templateCode = c.req.param('templateCode');
  const form = await c.req.formData();
  const file = form.get('file') || form.get('music');
  const title = String(form.get('title') || '').trim();

  if (!(file instanceof File)) {
    return c.json({ ok: false, message: 'Pilih berkas musik terlebih dahulu.' }, 422);
  }

  try {
    const result = await uploadTemplateMusic(c.env, templateCode, file, title);
    return c.json({
      ok: true,
      message: 'Musik latar berhasil diunggah.',
      url: result.url,
      title: result.title,
      invitation: result.invitation,
    });
  } catch (err) {
    return c.json({ ok: false, message: err.message || 'Gagal mengunggah musik.' }, 422);
  }
});

admin.delete('/admin/templates/:templateCode/editor-demo/music', async (c) => {
  const templateCode = c.req.param('templateCode');

  try {
    const result = await deleteTemplateMusic(c.env, templateCode);
    return c.json({
      ok: true,
      message: 'Musik latar berhasil dihapus.',
      invitation: result.invitation,
    });
  } catch (err) {
    return c.json({ ok: false, message: err.message || 'Gagal menghapus musik.' }, 422);
  }
});

admin.post('/admin/templates/:templateCode/editor-demo/gallery', async (c) => {
  const templateCode = c.req.param('templateCode');
  const form = await c.req.formData();
  const packageCode = String(form.get('package_code') || 'essential').toLowerCase();
  const slotIndex = parseInt(form.get('slot_index'), 10) || 0;
  const file = form.get('file') || form.get('photo');

  if (!(file instanceof File)) {
    return c.json({ ok: false, message: 'Pilih foto terlebih dahulu.' }, 422);
  }

  try {
    const result = await uploadTemplateGalleryPhoto(c.env, templateCode, packageCode, slotIndex, file);
    return c.json({
      ok: true,
      message: `Foto berhasil disimpan ke slot ${slotIndex + 1} (${packageCode}).`,
      media: result.media,
      gallery: result.gallery,
    });
  } catch (err) {
    return c.json({ ok: false, message: err.message || 'Gagal mengunggah foto galeri.' }, 422);
  }
});

admin.delete('/admin/templates/:templateCode/editor-demo/gallery', async (c) => {
  const templateCode = c.req.param('templateCode');
  const input = await c.req.json().catch(() => ({}));
  const packageCode = String(input.package_code || 'essential').toLowerCase();
  const slotIndex = parseInt(input.slot_index, 10) || 0;

  try {
    const result = await deleteTemplateGalleryPhoto(c.env, templateCode, packageCode, slotIndex);
    return c.json({
      ok: true,
      message: `Foto slot ${slotIndex + 1} (${packageCode}) berhasil dihapus.`,
      gallery: result.gallery,
    });
  } catch (err) {
    return c.json({ ok: false, message: err.message || 'Gagal menghapus foto galeri.' }, 422);
  }
});

admin.post('/admin/templates/:templateCode/editor-demo/photo', async (c) => {
  const templateCode = c.req.param('templateCode');
  const form = await c.req.formData();
  const kind = String(form.get('kind') || 'cover_image');
  const file = form.get('file') || form.get('photo');

  if (!(file instanceof File)) {
    return c.json({ ok: false, message: 'Pilih foto terlebih dahulu.' }, 422);
  }

  try {
    const result = await uploadTemplateCouplePhoto(c.env, templateCode, kind, file);
    return c.json({
      ok: true,
      message: 'Foto berhasil disimpan.',
      path: result.path,
      url: result.url,
      invitation: result.invitation,
    });
  } catch (err) {
    return c.json({ ok: false, message: err.message || 'Gagal mengunggah foto.' }, 422);
  }
});

admin.post('/admin/templates/:templateCode/editor-demo/package-photo', async (c) => {
  const templateCode = c.req.param('templateCode');
  const form = await c.req.formData();
  const kind = String(form.get('kind') || 'cover_image');
  const packageCode = String(form.get('package_code') || 'essential').toLowerCase();
  const file = form.get('file') || form.get('photo');

  if (!(file instanceof File)) {
    return c.json({ ok: false, message: 'Pilih berkas foto terlebih dahulu.' }, 422);
  }

  try {
    const result = await uploadTemplatePackagePhoto(c.env, templateCode, kind, packageCode, file);
    return c.json({
      ok: true,
      message: `Foto ${kind === 'cover_image' ? 'cover' : 'panggung'} (${packageCode}) berhasil disimpan.`,
      path: result.path,
      url: result.url,
      invitation: result.invitation,
    });
  } catch (err) {
    return c.json({ ok: false, message: err.message || 'Gagal mengunggah foto paket.' }, 422);
  }
});

admin.delete('/admin/templates/:templateCode/editor-demo/package-photo', async (c) => {
  const templateCode = c.req.param('templateCode');
  const input = await c.req.json().catch(() => ({}));
  const kind = String(input.kind || 'cover_image');
  const packageCode = String(input.package_code || 'essential').toLowerCase();

  try {
    const result = await deleteTemplatePackagePhoto(c.env, templateCode, kind, packageCode);
    return c.json({
      ok: true,
      message: `Foto ${kind === 'cover_image' ? 'cover' : 'panggung'} (${packageCode}) berhasil dihapus.`,
      invitation: result.invitation,
    });
  } catch (err) {
    return c.json({ ok: false, message: err.message || 'Gagal menghapus foto paket.' }, 422);
  }
});

admin.patch('/admin/orders/:code', async (c) => {
  const input = await c.req.json().catch(() => ({}));
  const customerName = String(input.customer_name || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const customerEmail = String(input.customer_email || '').trim().toLowerCase().slice(0, 254);
  const customerPhone = normalizeAffiliatePhone(input.customer_phone);
  const orderStatus = String(input.status || 'waiting_payment');
  const paymentStatus = String(input.payment_status || 'pending');
  const templateCode = String(input.template_code || '').trim();
  const packageCode = String(input.package_code || '').trim();
  const affiliateId = String(input.affiliate_id || '').trim() || null;
  const commissionPercent = Number(input.affiliate_commission_percent || 0);
  const commissionAmount = Math.round(Number(input.affiliate_commission_amount || 0));
  const paymentAmount = Math.round(Number(input.payment_amount || 0));
  const allowedOrderStatuses = ['waiting_payment', 'editing', 'published', 'cancelled'];
  const allowedPaymentStatuses = ['pending', 'paid', 'failed', 'expired', 'refunded'];

  if (customerName.length < 2) return c.json({ ok: false, message: 'Nama customer minimal 2 karakter.' }, 422);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) return c.json({ ok: false, message: 'Alamat email customer tidak valid.' }, 422);
  if (customerPhone.length < 8) return c.json({ ok: false, message: 'Nomor WhatsApp customer tidak valid.' }, 422);
  if (!allowedOrderStatuses.includes(orderStatus)) return c.json({ ok: false, message: 'Status order tidak valid.' }, 422);
  if (!allowedPaymentStatuses.includes(paymentStatus)) return c.json({ ok: false, message: 'Status pembayaran tidak valid.' }, 422);
  if (!templateCode || !packageCode) return c.json({ ok: false, message: 'Template dan paket wajib dipilih.' }, 422);
  if (!Number.isFinite(commissionPercent) || commissionPercent < 0 || commissionPercent > 100) return c.json({ ok: false, message: 'Persentase komisi harus 0% sampai 100%.' }, 422);
  if (!Number.isFinite(commissionAmount) || commissionAmount < 0) return c.json({ ok: false, message: 'Nominal komisi tidak valid.' }, 422);
  if (!Number.isFinite(paymentAmount) || paymentAmount < 0) return c.json({ ok: false, message: 'Nominal pembayaran tidak valid.' }, 422);

  if (!hasRealSupabaseConfig(c.env)) {
    const order = DEMO_STATE.orders.get(c.req.param('code'));
    if (!order) return c.json({ ok: false, message: 'Order tidak ditemukan.' }, 404);
    const template = demoTemplates().find((item) => item.code === templateCode);
    const packageInfo = template?.template_packages?.find((item) => item.code === packageCode);
    if (!template || !packageInfo) return c.json({ ok: false, message: 'Template atau paket tidak ditemukan.' }, 404);
    const affiliate = affiliateId ? (await adminAffiliateOptions(c.env)).find((item) => item.id === affiliateId) : null;
    Object.assign(order, {
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      status: orderStatus,
      payment_status: paymentStatus,
      template_code: template.code,
      template_name: template.name,
      package_code: packageInfo.code,
      package_name: packageInfo.name,
      package_price: Number(packageInfo.price || 0),
      payment_amount: paymentAmount,
      affiliate_id: affiliate?.id || null,
      affiliate_name: affiliate?.full_name || null,
      affiliate_email: affiliate?.email || null,
      affiliate_referral_code: affiliate?.referral_code || null,
      referral_name: affiliate?.full_name || '',
      referral_amount: affiliate ? commissionAmount : 0,
      affiliate_commission_percent: affiliate ? Math.round(commissionPercent * 100) / 100 : 0,
      affiliate_commission_amount: affiliate ? commissionAmount : 0,
      updated_at: new Date().toISOString(),
    });
    if (input.slug !== undefined) {
      const cleanSlug = cleanText(input.slug, 120).toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');
      if (cleanSlug) {
        if (order.status === 'published' && (order.is_active || order.website_active)) {
          const conflict = await findActiveSlugConflict(c.env, cleanSlug, { excludeOrderId: order.id });
          if (conflict) {
            return c.json({ ok: false, message: `Slug "${cleanSlug}" sudah aktif digunakan oleh pesanan lain (${conflict.order_code} - ${conflict.customer_name}).` }, 422);
          }
        }
        order.slug = cleanSlug;
        order.website_url = publicAppUrl(c.env, `/${cleanSlug}`);
      }
    }
    return c.json({ ok: true, order: demoOrders(c.env).find((item) => item.order_code === order.order_code), message: 'Data pesanan berhasil diperbarui.' });
  }

  const db = database(c.env);
  const { data: currentOrder, error: currentError } = await db.from('orders').select('id,order_code').eq('order_code', c.req.param('code')).maybeSingle();
  if (currentError) throw currentError;
  if (!currentOrder) return c.json({ ok: false, message: 'Order tidak ditemukan.' }, 404);

  const { data: template, error: templateError } = await db.from('templates').select('id,code,name').eq('code', templateCode).maybeSingle();
  if (templateError) throw templateError;
  if (!template) return c.json({ ok: false, message: 'Template tidak ditemukan.' }, 404);
  const { data: packageInfo, error: packageError } = await db.from('template_packages').select('id,code,name,price').eq('template_id', template.id).eq('code', packageCode).maybeSingle();
  if (packageError) throw packageError;
  if (!packageInfo) return c.json({ ok: false, message: 'Paket tidak tersedia untuk template tersebut.' }, 422);

  let affiliate = null;
  if (affiliateId) {
    const { data: account, error: affiliateError } = await db.from('affiliate_accounts').select('id,full_name,email,referral_code,status').eq('id', affiliateId).maybeSingle();
    if (affiliateError) throw affiliateError;
    if (!account) return c.json({ ok: false, message: 'Affiliate tidak ditemukan.' }, 404);
    affiliate = account;
  }

  const { data: payment, error: paymentReadError } = await db.from('payments').select('paid_at').eq('order_id', currentOrder.id).maybeSingle();
  if (paymentReadError) throw paymentReadError;
  const paymentUpdate = { status: paymentStatus, amount: paymentAmount };
  if (paymentStatus === 'paid' && !payment?.paid_at) paymentUpdate.paid_at = new Date().toISOString();
  const { error: paymentError } = await db.from('payments').update(paymentUpdate).eq('order_id', currentOrder.id);
  if (paymentError) throw paymentError;

  const effectiveCommissionPercent = affiliate ? Math.round(commissionPercent * 100) / 100 : 0;
  const effectiveCommissionAmount = affiliate ? commissionAmount : 0;
  const { error: updateError } = await db.from('orders').update({
    customer_name: customerName,
    customer_email: customerEmail,
    customer_phone: customerPhone,
    template_id: template.id,
    package_id: packageInfo.id,
    status: orderStatus,
    payment_status: paymentStatus,
    affiliate_id: affiliate?.id || null,
    referral_name: affiliate?.full_name || null,
    referral_amount: effectiveCommissionAmount,
    affiliate_commission_percent: effectiveCommissionPercent,
    affiliate_commission_amount: effectiveCommissionAmount,
  }).eq('id', currentOrder.id);
  if (updateError) throw updateError;

  if (input.slug !== undefined) {
    const cleanSlug = cleanText(input.slug, 120).toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');
    if (cleanSlug) {
      const { data: currentInv } = await db.from('invitations').select('id,is_active,published_at').eq('order_id', currentOrder.id).maybeSingle();
      if (currentInv && currentInv.is_active && currentInv.published_at) {
        const conflict = await findActiveSlugConflict(c.env, cleanSlug, { excludeInvitationId: currentInv.id, excludeOrderId: currentOrder.id });
        if (conflict) {
          return c.json({ ok: false, message: `Slug "${cleanSlug}" sudah aktif digunakan oleh pesanan lain (${conflict.order_code} - ${conflict.customer_name}).` }, 422);
        }
      }
      await db.from('invitations').update({ slug: cleanSlug }).eq('order_id', currentOrder.id);
    }
  }

  const updatedOrder = (await adminOrders(c.env)).find((item) => item.order_code === currentOrder.order_code);
  return c.json({ ok: true, order: updatedOrder, message: 'Data pesanan berhasil diperbarui.' });
});

admin.delete('/admin/orders/:code', async (c) => {
  const code = cleanText(c.req.param('code'), 64);
  if (!code) return c.json({ ok: false, message: 'Kode order tidak valid.' }, 400);

  if (!hasRealSupabaseConfig(c.env)) {
    if (!DEMO_STATE.orders.has(code)) {
      return c.json({ ok: false, message: 'Data customer / order tidak ditemukan.' }, 404);
    }
    DEMO_STATE.orders.delete(code);
    return c.json({
      ok: true,
      deleted_order_code: code,
      message: 'Data customer dan seluruh catatan afiliasinya berhasil dihapus permanen.',
    });
  }

  const db = database(c.env);
  const { data: order, error: orderReadError } = await db.from('orders')
    .select('id,order_code,customer_name,affiliate_id,referral_name,affiliate_commission_amount')
    .eq('order_code', code)
    .maybeSingle();
  if (orderReadError) throw orderReadError;
  if (!order) return c.json({ ok: false, message: 'Data customer / order tidak ditemukan.' }, 404);

  const { data: invitation, error: invReadError } = await db.from('invitations')
    .select('id,slug,cover_image,groom_photo,bride_photo,music_file')
    .eq('order_id', order.id)
    .maybeSingle();
  if (invReadError) throw invReadError;

  const r2Keys = invitation?.id
    ? await collectInvitationR2Keys(c.env, db, invitation)
    : new Set();

  if (invitation?.id) {
    try {
      await db.from('site_settings').delete().eq('key', `inv_theme_${invitation.id}`);
    } catch {}
  }

  const { error: deleteOrderError } = await db.from('orders').delete().eq('id', order.id);
  if (deleteOrderError) throw deleteOrderError;

  await deleteR2KeysAndCache(c.env, r2Keys, invitation?.slug || null);

  return c.json({
    ok: true,
    deleted_order_code: order.order_code,
    deleted_r2_count: r2Keys.size,
    had_affiliate: Boolean(order.affiliate_id || order.referral_name || Number(order.affiliate_commission_amount || 0) > 0),
    message: `Data customer ${order.customer_name} (${order.order_code}), ${r2Keys.size} file media di R2, dan seluruh catatan terkait di data affiliate berhasil dihapus permanen.`,
  });
});

admin.get('/admin/orders/:code/assets.zip', async (c) => {
  const code = cleanText(c.req.param('code'), 64);
  if (!code) return c.json({ ok: false, message: 'Kode order tidak valid.' }, 400);
  if (!c.env?.MEDIA) return c.json({ ok: false, message: 'Bucket R2 MEDIA belum terhubung.' }, 503);

  let orderInfo = null;
  let invitation = null;
  let mediaRows = [];

  if (!hasRealSupabaseConfig(c.env)) {
    const demoOrd = DEMO_STATE.orders.get(code);
    if (!demoOrd) return c.json({ ok: false, message: 'Data customer / order tidak ditemukan.' }, 404);
    orderInfo = {
      order_code: demoOrd.order_code,
      customer_name: demoOrd.customer_name || '-',
      customer_email: demoOrd.customer_email || '-',
      template_name: demoOrd.template_name || '-',
      package_name: demoOrd.package_name || '-',
    };
    invitation = demoOrd.invitation || demoOrd;
    mediaRows = Array.isArray(demoOrd.media) ? demoOrd.media : [];
  } else {
    const db = database(c.env);
    const { data: order, error: orderError } = await db.from('orders')
      .select('id,order_code,customer_name,customer_email,status,template_id,package_id')
      .eq('order_code', code)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) return c.json({ ok: false, message: 'Data customer / order tidak ditemukan.' }, 404);
    orderInfo = order;

    const { data: inv, error: invError } = await db.from('invitations')
      .select('id,slug,cover_image,groom_photo,bride_photo,music_file')
      .eq('order_id', order.id)
      .maybeSingle();
    if (invError) throw invError;
    invitation = inv || null;

    if (invitation?.id) {
      const { data: mRows } = await db.from('invitation_media')
        .select('id,file_path')
        .eq('invitation_id', invitation.id)
        .order('id');
      mediaRows = Array.isArray(mRows) ? mRows : [];
    }
  }

  const extOf = (key, fallback = 'bin') => {
    const clean = String(key || '').split('?')[0];
    const dot = clean.lastIndexOf('.');
    if (dot > clean.lastIndexOf('/')) {
      const ext = clean.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (ext) return ext;
    }
    return fallback;
  };
  const baseNameOf = (key) => String(key || '').split('/').pop() || 'file';

  const plannedFiles = [];
  const seenKeys = new Set();
  const pushKey = (rawVal, zipName) => {
    const key = extractR2Key(rawVal);
    if (!key || seenKeys.has(key)) return;
    seenKeys.add(key);
    plannedFiles.push({ key, zipName });
  };

  if (invitation) {
    pushKey(invitation.cover_image, `01-cover.${extOf(invitation.cover_image, 'jpg')}`);
    pushKey(invitation.groom_photo, `02-foto-pria.${extOf(invitation.groom_photo, 'jpg')}`);
    pushKey(invitation.bride_photo, `03-foto-wanita.${extOf(invitation.bride_photo, 'jpg')}`);
    pushKey(invitation.music_file, `04-musik.${extOf(invitation.music_file, 'mp3')}`);
    mediaRows.forEach((row, idx) => {
      const k = extractR2Key(row?.file_path);
      if (k) pushKey(k, `galeri/${String(idx + 1).padStart(2, '0')}-${baseNameOf(k)}`);
    });

    if (invitation.id && typeof c.env.MEDIA.list === 'function') {
      try {
        let cursor;
        let guard = 0;
        do {
          const listed = await c.env.MEDIA.list({ prefix: `invitations/${invitation.id}/`, cursor, limit: 1000 });
          for (const obj of listed.objects || []) {
            if (obj?.key && !seenKeys.has(obj.key)) {
              pushKey(obj.key, `lainnya/${baseNameOf(obj.key)}`);
            }
          }
          cursor = listed.truncated ? listed.cursor : undefined;
          guard += 1;
        } while (cursor && guard < 10);
      } catch {}
    }
  }

  const entries = [];
  const fetchedList = [];
  const missingList = [];
  for (const item of plannedFiles) {
    try {
      const obj = await c.env.MEDIA.get(item.key);
      if (!obj) {
        missingList.push(item.key);
        continue;
      }
      const buf = await obj.arrayBuffer();
      entries.push({
        name: item.zipName,
        data: new Uint8Array(buf),
        date: obj.uploaded ? new Date(obj.uploaded) : new Date(),
      });
      fetchedList.push(`${item.zipName}  <--  ${item.key}`);
    } catch {
      missingList.push(item.key);
    }
  }

  const infoLines = [
    `Daymoment — Arsip Aset Editor Customer`,
    `======================================`,
    `Kode Order : ${orderInfo.order_code}`,
    `Customer   : ${orderInfo.customer_name || '-'}`,
    `Email      : ${orderInfo.customer_email || '-'}`,
    `Slug       : ${invitation?.slug ? `/${invitation.slug}` : '(belum terbit)'}`,
    `Diunduh    : ${new Date().toISOString()}`,
    `Total File : ${fetchedList.length}`,
    '',
    'Daftar File:',
    ...(fetchedList.length ? fetchedList.map((line, i) => `${i + 1}. ${line}`) : ['(Belum ada file foto atau musik yang diunggah di bucket R2 untuk undangan ini.)']),
    ...(missingList.length ? ['', 'File tidak ditemukan di R2:', ...missingList.map((k) => `- ${k}`)] : []),
  ];
  entries.unshift({ name: 'INFO-CUSTOMER.txt', data: infoLines.join('\r\n') });

  const zipBytes = buildZipArchive(entries);
  const safeFilename = `aset-${String(orderInfo.order_code || code).replace(/[^a-zA-Z0-9_-]/g, '')}.zip`;

  return new Response(zipBytes, {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${safeFilename}"`,
      'Content-Length': String(zipBytes.byteLength),
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Archive-File-Count': String(fetchedList.length),
    },
  });
});

admin.patch('/admin/orders/:code/website', async (c) => {
  const input = await c.req.json().catch(() => ({}));
  const hasActiveChange = typeof input.active === 'boolean';
  const requestedDate = String(input.active_until || '').trim();
  let requestedActiveUntil = null;
  if (requestedDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) return c.json({ ok: false, message: 'Tanggal masa aktif tidak valid.' }, 422);
    requestedActiveUntil = new Date(`${requestedDate}T23:59:59.999+07:00`);
    if (Number.isNaN(requestedActiveUntil.getTime()) || requestedActiveUntil <= new Date()) return c.json({ ok: false, message: 'Masa aktif baru harus berakhir setelah hari ini.' }, 422);
  }
  if (!hasRealSupabaseConfig(c.env)) {
    const order = DEMO_STATE.orders.get(c.req.param('code'));
    if (!order) return c.json({ ok: false, message: 'Order tidak ditemukan.' }, 404);
    const currentEnabled = Boolean(order.website_enabled ?? order.is_active ?? order.website_active);
    const active = hasActiveChange ? input.active : currentEnabled;
    if (active && order.slug) {
      const conflict = await findActiveSlugConflict(c.env, order.slug, { excludeOrderId: order.id });
      if (conflict) {
        return c.json({
          ok: false,
          code: 'SLUG_IN_USE',
          message: `Tidak dapat mengaktifkan website karena slug "${order.slug}" saat ini sedang aktif digunakan oleh pesanan lain (${conflict.order_code} - ${conflict.customer_name}). Silakan ubah slug undangan ini terlebih dahulu sebelum mengaktifkannya.`
        }, 409);
      }
    }
    const currentActiveUntil = order.active_until ? new Date(order.active_until) : null;
    const isCurrentExpired = !currentActiveUntil || currentActiveUntil <= new Date();
    const nextActiveUntil = requestedActiveUntil?.toISOString()
      || (!isCurrentExpired ? order.active_until : null)
      || (active ? new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString() : null);
    if (active && (!order.published_at || order.status !== 'published')) {
      order.status = 'published';
      order.published_at = new Date().toISOString();
      order.slug = order.slug || (cleanText(order.customer_name || 'undangan').toLowerCase().replace(/[^a-z0-9]/g, '') || 'undangan') + '-' + randomHex(3);
      order.website_url = publicAppUrl(c.env, `/${order.slug}`);
    }
    if (active && (!nextActiveUntil || new Date(nextActiveUntil) <= new Date())) return c.json({ ok: false, message: 'Pilih tanggal masa aktif baru terlebih dahulu.' }, 422);
    order.active_until = nextActiveUntil;
    order.website_enabled = active;
    order.is_active = active;
    order.website_active = active && new Date(nextActiveUntil) > new Date();
    return c.json({ ok: true, website_active: order.website_active, website_enabled: active, active_until: nextActiveUntil, message: requestedActiveUntil ? 'Masa aktif website customer berhasil diperpanjang.' : active ? 'Website customer diaktifkan.' : 'Website customer dinonaktifkan.' });
  }
  const db = database(c.env);
  const { data: order, error: orderError } = await db.from('orders').select('id,status,customer_name').eq('order_code', c.req.param('code')).maybeSingle();
  if (orderError) throw orderError;
  if (!order) return c.json({ ok: false, message: 'Order tidak ditemukan.' }, 404);
  const { data: invitation, error: invitationReadError } = await db.from('invitations').select('id,published_at,active_until,is_active,slug').eq('order_id', order.id).maybeSingle();
  if (invitationReadError) throw invitationReadError;
  if (!invitation) return c.json({ ok: false, message: 'Data undangan tidak ditemukan.' }, 404);
  const currentEnabled = invitation.is_active === true;
  const active = hasActiveChange ? input.active : currentEnabled;
  if (active && invitation.slug) {
    const conflict = await findActiveSlugConflict(c.env, invitation.slug, {
      excludeInvitationId: invitation.id,
      excludeOrderId: order.id,
    });
    if (conflict) {
      return c.json({
        ok: false,
        code: 'SLUG_IN_USE',
        message: `Tidak dapat mengaktifkan website karena slug "${invitation.slug}" saat ini sedang aktif digunakan oleh pesanan lain (${conflict.order_code} - ${conflict.customer_name}). Silakan ubah slug undangan ini terlebih dahulu sebelum mengaktifkannya.`
      }, 409);
    }
  }
  const currentActiveUntil = invitation.active_until ? new Date(invitation.active_until) : null;
  const isCurrentExpired = !currentActiveUntil || currentActiveUntil <= new Date();
  const nextActiveUntil = requestedActiveUntil?.toISOString()
    || (!isCurrentExpired ? invitation.active_until : null)
    || (active ? new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString() : null);

  if (active && (!invitation.published_at || order.status !== 'published')) {
    const slugToUse = invitation.slug || ((cleanText(order.customer_name || 'undangan').toLowerCase().replace(/[^a-z0-9]/g, '') || 'undangan') + '-' + randomHex(3));
    const conflict = await findActiveSlugConflict(c.env, slugToUse, {
      excludeInvitationId: invitation.id,
      excludeOrderId: order.id,
    });
    if (conflict) {
      return c.json({
        ok: false,
        code: 'SLUG_IN_USE',
        message: `Tidak dapat mengaktifkan website karena slug "${slugToUse}" saat ini sedang aktif digunakan oleh pesanan lain (${conflict.order_code} - ${conflict.customer_name}). Silakan ubah slug undangan ini terlebih dahulu sebelum mengaktifkannya.`
      }, 409);
    }
    const publishedAt = new Date().toISOString();
    await db.from('orders').update({ status: 'published' }).eq('id', order.id);
    const update = {
      is_active: true,
      published_at: publishedAt,
      active_until: nextActiveUntil,
      slug: slugToUse,
    };
    const { error: pubError } = await db.from('invitations').update(update).eq('order_id', order.id);
    if (pubError) throw pubError;
    return c.json({ ok: true, website_active: true, website_enabled: true, active_until: nextActiveUntil, message: 'Website customer berhasil diterbitkan & diaktifkan.' });
  }

  if (active && (!nextActiveUntil || new Date(nextActiveUntil) <= new Date())) return c.json({ ok: false, message: 'Pilih tanggal masa aktif baru terlebih dahulu.' }, 422);
  const update = { is_active: active };
  if (requestedActiveUntil) update.active_until = nextActiveUntil;
  const { error } = await db.from('invitations').update(update).eq('order_id', order.id);
  if (error) throw error;
  if (invitation.slug) {
    try {
      const edgeCache = globalThis.caches?.default;
      if (edgeCache) {
        await edgeCache.delete(new Request(`https://daymoment-cache.local/invitations/${encodeURIComponent(invitation.slug)}`));
      }
    } catch {}
  }
  return c.json({ ok: true, website_active: active && new Date(nextActiveUntil) > new Date(), website_enabled: active, active_until: nextActiveUntil, message: requestedActiveUntil ? 'Masa aktif website customer berhasil diperpanjang.' : active ? 'Website customer diaktifkan.' : 'Website customer dinonaktifkan.' });
});

admin.patch('/admin/orders/:code/referral', async (c) => {
  const input = await c.req.json().catch(() => ({}));
  const referralName = String(input.referral_name || '').trim().slice(0, 120);
  const referralAmount = Math.max(0, Math.round(Number(input.referral_amount) || 0));
  if (!hasRealSupabaseConfig(c.env)) {
    const order = DEMO_STATE.orders.get(c.req.param('code'));
    if (!order) return c.json({ ok: false, message: 'Order tidak ditemukan.' }, 404);
    order.referral_name = referralName;
    order.referral_amount = referralAmount;
    return c.json({ ok: true, referral_name: referralName, referral_amount: referralAmount });
  }
  const db = database(c.env);
  const { data: updated, error } = await db.from('orders')
    .update({ referral_name: referralName || null, referral_amount: referralAmount })
    .eq('order_code', c.req.param('code'))
    .select('order_code,referral_name,referral_amount')
    .maybeSingle();
  if (error) throw error;
  if (!updated) return c.json({ ok: false, message: 'Invoice tidak ditemukan di database.' }, 404);
  return c.json({ ok: true, order_code: updated.order_code, referral_name: updated.referral_name || '', referral_amount: Number(updated.referral_amount || 0) });
});


admin.get('/admin/feedbacks', async (c) => {
  const db = database(c.env);
  if (!hasRealSupabaseConfig(c.env) || !db) {
    return c.json({ ok: true, feedbacks: globalThis.__daymoment_demo_feedbacks__ || [] });
  }
  try {
    const { data, error } = await db.from('feedback_messages')
      .select('id,name,message,created_at')
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) {
      if (['42P01', 'PGRST205'].includes(error.code)) {
        return c.json({ ok: true, feedbacks: globalThis.__daymoment_demo_feedbacks__ || [] });
      }
      throw error;
    }
    return c.json({ ok: true, feedbacks: data || [] });
  } catch (err) {
    return c.json({ ok: true, feedbacks: globalThis.__daymoment_demo_feedbacks__ || [] });
  }
});

admin.delete('/admin/feedbacks/:id', async (c) => {
  const id = Number(c.req.param('id'));
  if (!id) return c.json({ ok: false, message: 'ID feedback tidak valid.' }, 400);

  if (globalThis.__daymoment_demo_feedbacks__) {
    globalThis.__daymoment_demo_feedbacks__ = globalThis.__daymoment_demo_feedbacks__.filter((item) => Number(item.id) !== id);
  }

  const db = database(c.env);
  if (!hasRealSupabaseConfig(c.env) || !db) {
    return c.json({ ok: true, message: 'Feedback berhasil dihapus.' });
  }
  try {
    const { error } = await db.from('feedback_messages').delete().eq('id', id);
    if (error && !['42P01', 'PGRST205'].includes(error.code)) throw error;
    return c.json({ ok: true, message: 'Feedback berhasil dihapus.' });
  } catch (err) {
    return c.json({ ok: false, message: err.message || 'Gagal menghapus feedback.' }, 500);
  }
});

admin.get('/admin/notifications', async (c) => {
  const env = c.env;
  const isRealDb = hasRealSupabaseConfig(env);
  const db = isRealDb ? database(env) : null;

  // 1. Orders
  let ordersList = [];
  try {
    ordersList = (await adminOrders(env)).filter((o) => !isAdminDemoOrder(o));
  } catch (err) {
    ordersList = [];
  }
  const pendingOrders = ordersList.filter((o) => o.payment_status === 'pending');
  const recentOrders = [...ordersList]
    .sort((a, b) => {
      if (a.payment_status === 'pending' && b.payment_status !== 'pending') return -1;
      if (b.payment_status === 'pending' && a.payment_status !== 'pending') return 1;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    })
    .slice(0, 6)
    .map((o) => ({
      id: String(o.id || o.order_code),
      order_code: o.order_code,
      title: o.customer_name || 'Pelanggan',
      snippet: `${o.order_code} · ${o.package_name || 'Paket'} (Rp ${(Number(o.payment_amount ?? o.package_price ?? 0)).toLocaleString('id-ID')})`,
      status: o.payment_status,
      status_label: o.payment_status === 'paid' ? 'Lunas' : o.payment_status === 'pending' ? 'Menunggu' : o.payment_status,
      created_at: o.created_at,
      view: 'order-history',
      type: 'order'
    }));

  // 2. Feedbacks
  let feedbacksList = [];
  if (isRealDb && db) {
    try {
      const { data, error } = await db.from('feedback_messages')
        .select('id,name,message,created_at')
        .order('created_at', { ascending: false })
        .limit(10);
      if (!error && data) feedbacksList = data;
      else feedbacksList = globalThis.__daymoment_demo_feedbacks__ || [];
    } catch {
      feedbacksList = globalThis.__daymoment_demo_feedbacks__ || [];
    }
  } else {
    feedbacksList = globalThis.__daymoment_demo_feedbacks__ || [];
  }
  const recentFeedbacks = (feedbacksList || []).slice(0, 6).map((f) => ({
    id: String(f.id),
    title: f.name || 'Pengunjung',
    snippet: String(f.message || '').slice(0, 85) + (String(f.message || '').length > 85 ? '...' : ''),
    status: 'new',
    status_label: 'Saran Klien',
    created_at: f.created_at,
    view: 'feedback',
    type: 'feedback'
  }));

  // 3. Withdrawals
  let withdrawalsList = [];
  let withdrawalAffiliateMap = new Map();
  if (isRealDb && db) {
    try {
      const { data, error } = await db.from('affiliate_withdrawals')
        .select('id,affiliate_id,amount,fee_percent,fee_amount,net_amount,status,payout_method,provider,account_name,account_number,admin_note,requested_at,updated_at')
        .order('requested_at', { ascending: false })
        .limit(15);
      if (!error && data) {
        withdrawalsList = data;
        const affiliateIds = [...new Set(data.map((w) => w.affiliate_id).filter(Boolean))];
        if (affiliateIds.length > 0) {
          const { data: accounts } = await db.from('affiliate_accounts').select('id,full_name,email').in('id', affiliateIds);
          if (accounts) accounts.forEach((acc) => withdrawalAffiliateMap.set(acc.id, acc));
        }
      } else if (error) {
        console.error('Failed to query affiliate_withdrawals for notifications:', error.message);
      }
    } catch (err) {
      console.error('Exception querying affiliate_withdrawals for notifications:', err.message);
    }
  }
  const pendingWithdrawals = withdrawalsList.filter((w) => w.status === 'pending');
  const statusLabels = {
    pending: 'Menunggu',
    processing: 'Diproses',
    paid: 'Selesai',
    rejected: 'Ditolak',
    cancelled: 'Dibatalkan',
  };
  const recentWithdrawals = withdrawalsList.slice(0, 8).map((w) => {
    const affiliate = withdrawalAffiliateMap.get(w.affiliate_id);
    const affiliateName = affiliate?.full_name || w.account_name || 'Affiliate';
    const amountStr = `Rp ${(Number(w.amount || 0)).toLocaleString('id-ID')}`;
    const statusText = statusLabels[w.status] || w.status;
    return {
      id: String(w.id),
      title: `${affiliateName} — ${amountStr}`,
      snippet: `${w.provider || w.payout_method || 'Bank'} · a.n ${w.account_name || '-'} · ${statusText}`,
      status: w.status,
      status_label: statusText,
      created_at: w.requested_at || w.updated_at,
      view: 'withdrawals',
      type: 'withdrawal',
    };
  });

  // 4. Affiliate Reviews
  let pendingAffiliatesList = [];
  if (isRealDb && db) {
    try {
      const { data, error } = await db.from('affiliate_accounts')
        .select('id,full_name,email,status,created_at')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(10);
      if (!error && data) pendingAffiliatesList = data;
    } catch {}
  }
  const recentAffiliates = pendingAffiliatesList.slice(0, 6).map((a) => ({
    id: String(a.id),
    title: a.full_name || 'Affiliate Baru',
    snippet: `${a.email || '-'} · Menunggu verifikasi pendaftaran`,
    status: 'pending',
    status_label: 'Perlu Review',
    created_at: a.created_at,
    view: 'affiliates',
    type: 'affiliate'
  }));

  const counts = {
    orders: pendingOrders.length,
    feedbacks: feedbacksList.length,
    withdrawals: pendingWithdrawals.length,
    affiliates: pendingAffiliatesList.length,
    total: pendingOrders.length + feedbacksList.length + pendingWithdrawals.length + pendingAffiliatesList.length,
  };

  return c.json({
    ok: true,
    counts,
    refreshed_at: new Date().toISOString(),
    notifications: {
      orders: recentOrders,
      feedbacks: recentFeedbacks,
      withdrawals: recentWithdrawals,
      affiliates: recentAffiliates,
    }
  });
});

const PROTECTED_DEMO_JSON_KEYS = new Set([
  'template-demo-data/java_vibes.json',
  'template-demo-data/lunara_azure.json',
  'template-demo-data/aurelia_grande.json',
  'template-demo-data/verdant_vow.json',
  'template-demo-data/vintage_classic.json',
  'template-demo-data/sakinah_islami.json',
]);

async function collectActiveR2Refs(env) {
  const activeRefs = new Map();
  const addRef = (rawPath, source, label, meta = {}) => {
    const key = extractR2Key(rawPath);
    if (!key) return;
    if (!activeRefs.has(key)) activeRefs.set(key, []);
    const list = activeRefs.get(key);
    if (!list.some((item) => item.source === source && item.label === label)) {
      list.push({ source, label, ...meta });
    }
  };

  for (const protectedKey of PROTECTED_DEMO_JSON_KEYS) {
    const code = protectedKey.replace(/^template-demo-data\/|\.json$/g, '');
    addRef(protectedKey, 'template_demo_backup', `Backup demo template (${code})`, { protected: true });
  }

  const isRealDb = hasRealSupabaseConfig(env);
  if (isRealDb) {
    const db = database(env);
    const fetchAllRows = async (table, selectClause) => {
      const rows = [];
      const pageSize = 1000;
      for (let from = 0; from < 20000; from += pageSize) {
        const { data, error } = await db.from(table).select(selectClause).range(from, from + pageSize - 1);
        if (error) {
          console.warn(`Storage audit query failed on ${table}:`, error.message || error);
          break;
        }
        if (!Array.isArray(data) || !data.length) break;
        rows.push(...data);
        if (data.length < pageSize) break;
      }
      return rows;
    };

    const [templates, settings, orders, invitations, invitationMedia, affiliates, withdrawals] = await Promise.all([
      fetchAllRows('templates', 'id,code,name,thumbnail,phone_cover'),
      fetchAllRows('site_settings', 'key,value'),
      fetchAllRows('orders', 'id,order_code,status,customer_name'),
      fetchAllRows('invitations', 'id,order_id,slug,cover_image,groom_photo,bride_photo,music_file'),
      fetchAllRows('invitation_media', 'id,invitation_id,file_path'),
      fetchAllRows('affiliate_accounts', 'id,full_name,status,ktp_object_key,social_proof_object_key'),
      fetchAllRows('affiliate_withdrawals', 'id,status,account_name,transfer_proof_object_key'),
    ]);

    for (const tpl of templates) {
      const label = `Katalog Template · ${tpl.name || tpl.code}`;
      addRef(tpl.thumbnail, 'template_cover', `${label} (Thumbnail)`);
      addRef(tpl.phone_cover, 'template_phone_cover', `${label} (Cover HP)`);
    }

    for (const setting of settings) {
      const key = String(setting.key || '');
      const rawVal = setting.value;
      if (key === 'homepage_hero_image') {
        addRef(rawVal, 'homepage', 'Halaman Depan · Gambar Hero');
        continue;
      }
      if (key.startsWith('template_demo_')) {
        let parsed = rawVal;
        if (typeof rawVal === 'string') {
          try { parsed = JSON.parse(rawVal); } catch { parsed = null; }
        }
        if (parsed && typeof parsed === 'object') {
          const tplLabel = `Preview Demo · ${key.replace(/^template_demo_/, '')}`;
          const inv = parsed.invitation || {};
          const gal = parsed.gallery || {};
          addRef(inv.cover_image, 'template_demo', `${tplLabel} (Cover)`);
          addRef(inv.stage_photo, 'template_demo', `${tplLabel} (Stage)`);
          addRef(inv.custom_couple_image, 'template_demo', `${tplLabel} (Stage)`);
          addRef(inv.bride_photo, 'template_demo', `${tplLabel} (Foto Wanita)`);
          addRef(inv.groom_photo, 'template_demo', `${tplLabel} (Foto Pria)`);
          addRef(inv.music_file, 'template_demo_music', `${tplLabel} (Musik)`);
          for (const pkg of ['essential', 'signature', 'prestige']) {
            addRef(inv[`cover_image_${pkg}`], 'template_demo', `${tplLabel} (Cover ${pkg})`);
            addRef(inv[`stage_photo_${pkg}`], 'template_demo', `${tplLabel} (Stage ${pkg})`);
            addRef(inv.covers?.[pkg], 'template_demo', `${tplLabel} (Cover ${pkg})`);
            addRef(inv.stage_photos?.[pkg], 'template_demo', `${tplLabel} (Stage ${pkg})`);
            if (Array.isArray(gal[pkg])) {
              gal[pkg].forEach((slot, idx) => {
                addRef(slot?.file_path, 'template_demo_gallery', `${tplLabel} (Galeri ${pkg} #${idx + 1})`);
              });
            }
          }
        }
      } else if (typeof rawVal === 'string' && /^(homepage\/|template-|invitations\/|affiliate-|withdrawal-)/.test(rawVal.trim())) {
        addRef(rawVal.trim(), 'site_settings', `Pengaturan Situs · ${key}`);
      }
    }

    const orderById = new Map(orders.map((o) => [String(o.id), o]));
    const invById = new Map(invitations.map((inv) => [String(inv.id), inv]));

    for (const inv of invitations) {
      const ord = orderById.get(String(inv.order_id));
      const tag = [ord?.order_code, ord?.customer_name, inv.slug ? `/${inv.slug}` : null].filter(Boolean).join(' · ') || `Invitation #${inv.id}`;
      const meta = {
        order_code: ord?.order_code || null,
        customer_name: ord?.customer_name || null,
        slug: inv.slug || null,
      };
      addRef(inv.cover_image, 'invitation', `Undangan · ${tag} (Cover)`, meta);
      addRef(inv.groom_photo, 'invitation', `Undangan · ${tag} (Foto Pria)`, meta);
      addRef(inv.bride_photo, 'invitation', `Undangan · ${tag} (Foto Wanita)`, meta);
      addRef(inv.music_file, 'invitation', `Undangan · ${tag} (Musik)`, meta);
    }

    for (const m of invitationMedia) {
      const inv = invById.get(String(m.invitation_id));
      const ord = inv ? orderById.get(String(inv.order_id)) : null;
      const tag = [ord?.order_code, ord?.customer_name, inv?.slug ? `/${inv.slug}` : null].filter(Boolean).join(' · ') || `Invitation #${m.invitation_id}`;
      const meta = {
        order_code: ord?.order_code || null,
        customer_name: ord?.customer_name || null,
        slug: inv?.slug || null,
      };
      addRef(m.file_path, 'invitation_gallery', `Galeri Undangan · ${tag}`, meta);
    }

    for (const aff of affiliates) {
      const affLabel = `Affiliate (${aff.status || '-'}) · ${aff.full_name || aff.id}`;
      addRef(aff.ktp_object_key, 'affiliate_ktp', `${affLabel} (KTP)`);
      addRef(aff.social_proof_object_key, 'affiliate_social', `${affLabel} (Bukti Sosmed)`);
    }

    for (const wd of withdrawals) {
      addRef(wd.transfer_proof_object_key, 'withdrawal_proof', `Bukti Pencairan (${wd.status || '-'}) · ${wd.account_name || wd.id}`);
    }
  }

  return { activeRefs, isRealDb };
}

admin.get('/admin/storage-audit', async (c) => {
  if (!c.env?.MEDIA || typeof c.env.MEDIA.list !== 'function') {
    return c.json({ ok: false, message: 'Bucket R2 MEDIA belum terhubung pada Worker ini.' }, 503);
  }

  const { activeRefs, isRealDb } = await collectActiveR2Refs(c.env);

  const r2Objects = [];
  let cursor;
  let guard = 0;
  do {
    const listed = await c.env.MEDIA.list({ cursor, limit: 1000 });
    for (const obj of listed.objects || []) {
      r2Objects.push({
        key: obj.key,
        size: Number(obj.size || 0),
        uploaded: obj.uploaded ? new Date(obj.uploaded).toISOString() : null,
      });
    }
    cursor = listed.truncated ? listed.cursor : undefined;
    guard += 1;
  } while (cursor && guard < 25);

  const folderMap = new Map();
  let totalBytes = 0;
  let activeCount = 0;
  let activeBytes = 0;
  let orphanCount = 0;
  let orphanBytes = 0;

  const items = r2Objects.map((obj) => {
    const slashIdx = obj.key.indexOf('/');
    const folder = slashIdx > 0 ? `${obj.key.slice(0, slashIdx)}/` : '(root)';
    const usages = activeRefs.get(obj.key) || [];
    const status = usages.length > 0 ? 'active' : 'orphan';

    totalBytes += obj.size;
    if (status === 'active') {
      activeCount += 1;
      activeBytes += obj.size;
    } else {
      orphanCount += 1;
      orphanBytes += obj.size;
    }

    if (!folderMap.has(folder)) {
      folderMap.set(folder, {
        folder,
        total_count: 0,
        total_bytes: 0,
        active_count: 0,
        active_bytes: 0,
        orphan_count: 0,
        orphan_bytes: 0,
      });
    }
    const f = folderMap.get(folder);
    f.total_count += 1;
    f.total_bytes += obj.size;
    if (status === 'active') {
      f.active_count += 1;
      f.active_bytes += obj.size;
    } else {
      f.orphan_count += 1;
      f.orphan_bytes += obj.size;
    }

    return {
      key: obj.key,
      folder,
      size: obj.size,
      uploaded: obj.uploaded,
      status,
      protected: PROTECTED_DEMO_JSON_KEYS.has(obj.key),
      usages,
    };
  });

  items.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'orphan' ? -1 : 1;
    return b.size - a.size;
  });

  const folders = [...folderMap.values()].sort((a, b) => b.orphan_bytes - a.orphan_bytes || b.total_bytes - a.total_bytes);

  c.header('Cache-Control', 'no-store, no-cache, must-revalidate');
  return c.json({
    ok: true,
    db_connected: isRealDb,
    audited_at: new Date().toISOString(),
    summary: {
      total_objects: r2Objects.length,
      total_bytes: totalBytes,
      active_objects: activeCount,
      active_bytes: activeBytes,
      orphan_objects: orphanCount,
      orphan_bytes: orphanBytes,
    },
    folders,
    items,
  });
});

admin.post('/admin/storage-audit/delete', async (c) => {
  if (!c.env?.MEDIA) {
    return c.json({ ok: false, message: 'Bucket R2 MEDIA belum terhubung pada Worker ini.' }, 503);
  }
  const input = await c.req.json().catch(() => ({}));
  const rawKeys = Array.isArray(input.keys) ? input.keys : [];
  const allowActive = input.allow_active === true;

  const cleanKeys = [...new Set(
    rawKeys
      .map((k) => String(k || '').trim().replace(/^\/+/, ''))
      .filter((k) => k && !k.includes('\0') && !k.includes('\\') && !k.split('/').some((seg) => !seg || seg === '.' || seg === '..'))
  )].slice(0, 200);

  if (!cleanKeys.length) {
    return c.json({ ok: false, message: 'Pilih minimal 1 file R2 yang valid untuk dihapus.' }, 422);
  }

  const { activeRefs } = await collectActiveR2Refs(c.env);
  const toDelete = [];
  const skippedProtected = [];
  const skippedActive = [];

  for (const key of cleanKeys) {
    if (PROTECTED_DEMO_JSON_KEYS.has(key)) {
      skippedProtected.push(key);
      continue;
    }
    if (!allowActive && activeRefs.has(key)) {
      skippedActive.push(key);
      continue;
    }
    toDelete.push(key);
  }

  if (toDelete.length) {
    await deleteR2KeysAndCache(c.env, toDelete, null);
  }

  return c.json({
    ok: true,
    deleted: toDelete,
    deleted_count: toDelete.length,
    skipped_active: skippedActive,
    skipped_protected: skippedProtected,
    message: toDelete.length
      ? `${toDelete.length} file berhasil dihapus permanen dari bucket R2.`
      : 'Tidak ada file yang dihapus (file terpilih masih aktif atau dilindungi).',
  });
});

export default admin;
