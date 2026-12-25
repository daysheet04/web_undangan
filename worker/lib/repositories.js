import { database, many, one } from './database.js';
import { cleanText } from './helpers.js';
import { extractVintageColorsFromPayload, normalizeVintageColors } from '../../src/lib/vintageThemeColors.js';
import { extractThemeColorsForPersistence } from '../../src/lib/islamicThemeConfig.js';

export function canonicalTemplateCode(rawCode) {
  const code = String(rawCode || '').toLowerCase().trim();
  if (code === 'puspa_jawi' || code === 'puspa-jawi' || code === 'java_vibes' || code === 'java-vibes') {
    return 'java_vibes';
  }
  if (code === 'lunara_azure' || code === 'lunara-azure' || code === 'butterfly_blum' || code === 'butterfly-blum' || code === 'butterfly_bloom' || code === 'butterfly-bloom') {
    return 'lunara_azure';
  }
  if (code === 'aurelia_grande' || code === 'aurelia-grande' || code === 'luxury_vibes' || code === 'luxury-vibes') {
    return 'aurelia_grande';
  }
  if (code === 'verdant_vow' || code === 'verdant-vow' || code === 'modern_javanese' || code === 'modern-javanese') {
    return 'verdant_vow';
  }
  if (code === 'vintage_classic' || code === 'vintage-classic' || code === 'classic_vintage' || code === 'classic-vintage' || code === 'vintage_editorial' || code === 'vintage-editorial' || code === 'the_heritage' || code === 'the-heritage') {
    return 'vintage_classic';
  }
  if (code === 'sakinah_islami' || code === 'sakinah-islami' || code === 'noor_sakinah' || code === 'noor-sakinah' || code === 'islami' || code === 'islamic_royal' || code === 'islamic-royal' || code === 'islamic_heritage' || code === 'islamic-heritage') {
    return 'sakinah_islami';
  }
  return code;
}
export function templateUrlSlug(value) {
  const source = typeof value === 'object' ? (value?.name || value?.code || '') : value;
  return String(source || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function matchesTemplateIdentifier(item, target) {
  const itemCode = String(item?.code || '').toLowerCase().trim();
  const targetCode = String(target || '').toLowerCase().trim();
  const canonical = canonicalTemplateCode(targetCode);
  return (
    itemCode === targetCode ||
    canonicalTemplateCode(itemCode) === canonical ||
    templateUrlSlug(item?.name) === templateUrlSlug(targetCode)
  );
}

const FALLBACK_TEMPLATES = [
  {
    id: 1,
    code: 'java_vibes',
    name: 'Java Vibes',
    category: 'Javanese Botanical',
    description: 'Romansa Jawa kontemporer dengan lanskap gunung, gapura ukir, puspa watercolor, dan awan bergerak.',
    thumbnail: '/assets/images/templates/puspa-jawi/puspa-cover-washi-v2.webp',
    phone_cover: null,
    is_active: true,
    template_packages: [
      { id: 1, code: 'essential', name: 'Essential', tagline: 'Undangan inti yang cantik dan ringkas.', price: 99000, gallery_limit: 2, has_music: false, has_gift: false, has_wishes: false, sort_order: 1, is_active: true },
      { id: 2, code: 'signature', name: 'Signature', tagline: 'Lebih hidup dengan musik dan ucapan tamu.', price: 159000, gallery_limit: 3, has_music: true, has_gift: false, has_wishes: true, sort_order: 2, is_active: true },
      { id: 3, code: 'prestige', name: 'Prestige', tagline: 'Pengalaman lengkap dengan seluruh fitur premium.', price: 249000, gallery_limit: 5, has_music: true, has_gift: true, has_wishes: true, sort_order: 3, is_active: true },
    ],
  },
  {
    id: 2,
    code: 'lunara_azure',
    name: 'Butterfly Bloom',
    category: 'Porcelain Moon Garden',
    description: 'Romansa biru porselen dengan taman cahaya bulan, botanical watercolor, frame editorial, dan motion berlapis tiga dimensi.',
    thumbnail: '/assets/images/templates/lunara-azure/lunara-opening-aurora-contour-v1.webp',
    phone_cover: null,
    is_active: true,
    template_packages: [
      { id: 4, code: 'essential', name: 'Essential', tagline: 'Undangan inti yang cantik dan ringkas.', price: 99000, gallery_limit: 2, has_music: false, has_gift: false, has_wishes: false, sort_order: 1, is_active: true },
      { id: 5, code: 'signature', name: 'Signature', tagline: 'Lebih hidup dengan musik dan ucapan tamu.', price: 159000, gallery_limit: 3, has_music: true, has_gift: false, has_wishes: true, sort_order: 2, is_active: true },
      { id: 6, code: 'prestige', name: 'Prestige', tagline: 'Pengalaman lengkap dengan seluruh fitur premium.', price: 249000, gallery_limit: 5, has_music: true, has_gift: true, has_wishes: true, sort_order: 3, is_active: true },
    ],
  },
  {
    id: 3, code: 'aurelia_grande', name: 'Aurelia Grande', category: 'Interactive 3D Ballroom',
    description: 'Ballroom ivory-champagne mewah yang dapat dijelajahi, lengkap dengan pasangan 3D interaktif dan panggung sinematik.', thumbnail: '/assets/images/templates/aurelia-grande/grand-ballroom-stage.webp', phone_cover: null, is_active: true,
    template_packages: [
      { id: 7, code: 'essential', name: 'Essential', tagline: 'Undangan inti yang cantik dan ringkas.', price: 129000, gallery_limit: 2, has_music: false, has_gift: false, has_wishes: false, sort_order: 1, is_active: true },
      { id: 8, code: 'signature', name: 'Signature', tagline: 'Ballroom hidup dengan musik dan ucapan tamu.', price: 199000, gallery_limit: 3, has_music: true, has_gift: false, has_wishes: true, sort_order: 2, is_active: true },
      { id: 9, code: 'prestige', name: 'Prestige', tagline: 'Pengalaman 3D lengkap dengan seluruh fitur premium.', price: 299000, gallery_limit: 5, has_music: true, has_gift: true, has_wishes: true, sort_order: 3, is_active: true },
    ],
  },
  {
    id: 4, code: 'verdant_vow', name: 'Verdant Vow', category: 'Sage Garden 4D',
    description: 'Perjalanan garden wedding emerald-sage dalam satu panggung sinematik, dengan pasangan, kabut, botanical aisle, dan parallax berlapis.', thumbnail: '/assets/images/templates/verdant-vow/cinematic/scene-01-grand-gate-v1.webp', phone_cover: null, is_active: true,
    template_packages: [
      { id: 10, code: 'essential', name: 'Essential', tagline: 'Undangan garden 4D yang cantik dan ringan.', price: 129000, gallery_limit: 2, has_music: false, has_gift: false, has_wishes: false, sort_order: 1, is_active: true },
      { id: 11, code: 'signature', name: 'Signature', tagline: 'Garden story dengan musik dan ucapan tamu.', price: 199000, gallery_limit: 3, has_music: true, has_gift: false, has_wishes: true, sort_order: 2, is_active: true },
      { id: 12, code: 'prestige', name: 'Prestige', tagline: 'Pengalaman 4D lengkap dengan seluruh fitur premium.', price: 299000, gallery_limit: 5, has_music: true, has_gift: true, has_wishes: true, sort_order: 3, is_active: true },
    ],
  },
  {
    id: 5, code: 'vintage_classic', name: 'Vintage Classic', category: 'Vintage Editorial',
    description: 'Undangan vintage klasik bernuansa kertas gading hangat dengan bingkai arch heirloom, ornamen ukiran tinta botani, segel lilin, dan animasi transisi yang lembut.',
    thumbnail: '/assets/images/templates/vintage-classic/demo-cover.webp', phone_cover: null, is_active: true,
    template_packages: [
      { id: 13, code: 'essential', name: 'Essential', tagline: 'Undangan klasik elegan yang cantik dan ringkas.', price: 58000, gallery_limit: 2, has_music: false, has_gift: false, has_wishes: false, sort_order: 1, is_active: true },
      { id: 14, code: 'signature', name: 'Signature', tagline: 'Lebih hidup dengan musik latar dan kartu RSVP ucapan.', price: 95000, gallery_limit: 3, has_music: true, has_gift: false, has_wishes: true, sort_order: 2, is_active: true },
      { id: 15, code: 'prestige', name: 'Prestige', tagline: 'Pengalaman vintage editorial lengkap dengan amplop digital.', price: 99000, gallery_limit: 5, has_music: true, has_gift: true, has_wishes: true, sort_order: 3, is_active: true },
    ],
  },
  {
    id: 6, code: 'sakinah_islami', name: 'Noor Sakinah', category: 'Islamic Royal',
    description: 'Undangan pernikahan Islami mewah dengan animasi pembuka 3D ordeng & siluet masjid, pilihan Surah Al-Qur’an default/custom, mode foto atau tanpa foto mannequin adat, bunga bergoyang unik di tiap bagian, serta kustomisasi warna.',
    thumbnail: '/assets/images/templates/sakinah-islami/demo-cover.webp', phone_cover: null, is_active: true,
    template_packages: [
      { id: 16, code: 'essential', name: 'Essential', tagline: 'Undangan Islami elegan lengkap dengan Surah pilihan & mode tanpa foto.', price: 58000, gallery_limit: 2, has_music: false, has_gift: false, has_wishes: false, sort_order: 1, is_active: true },
      { id: 17, code: 'signature', name: 'Signature', tagline: 'Lebih khidmat dengan musik latar Islami dan buku tamu doa restu.', price: 95000, gallery_limit: 3, has_music: true, has_gift: false, has_wishes: true, sort_order: 2, is_active: true },
      { id: 18, code: 'prestige', name: 'Prestige', tagline: 'Pengalaman Islami Royal lengkap dengan amplop digital dan folio kenangan.', price: 99000, gallery_limit: 5, has_music: true, has_gift: true, has_wishes: true, sort_order: 3, is_active: true },
    ],
  },
];

function templateMediaUrl(source) {
  if (!source) return null;
  const raw = String(source).trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw) || raw.startsWith('/')) return raw;
  return `/media/${raw.replace(/^\/+/, '')}`;
}

function normalizeTemplates(templates, { includeInactivePackages = false } = {}) {
  return templates.map((template) => {
    const packages = (template.template_packages || [])
      .filter((item) => includeInactivePackages || item.is_active)
      .sort((a, b) => a.sort_order - b.sort_order);
    return {
      ...template,
      thumbnail_url: template.thumbnail_url || templateMediaUrl(template.thumbnail),
      phone_cover_url: template.phone_cover_url || templateMediaUrl(template.phone_cover),
      packages,
      url_slug: templateUrlSlug(template),
      package_count: packages.length,
      starting_price: packages.length ? Math.min(...packages.map((item) => Number(item.price))) : null,
    };
  });
}

export async function allTemplates(env) {
  if (!hasRealSupabaseConfig(env)) {
    return normalizeTemplates(demoTemplates(), { includeInactivePackages: true });
  }
  const db = database(env);
  const { data } = await many(db.from('templates').select('*, template_packages(*)').order('id'));
  return normalizeTemplates(data || [], { includeInactivePackages: true });
}

export function hasRealSupabaseConfig(env) {
  const url = String(env?.SUPABASE_URL || '').trim();
  const key = String(env?.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return false;
  if (/^https:\/\/YOUR_PROJECT|^YOUR_|^SERVICE_ROLE|^INSERT_|^REPLACE_/.test(url) || /^YOUR_|^SERVICE_ROLE|^INSERT_|^REPLACE_/.test(key)) return false;
  return true;
}

export async function activeTemplates(env) {
  if (!hasRealSupabaseConfig(env)) {
    return normalizeTemplates(demoTemplates());
  }

  try {
    const db = database(env);
    const { data } = await many(db.from('templates').select('*, template_packages(*)').eq('is_active', true).order('id'));
    return normalizeTemplates(data || []);
  } catch (error) {
    console.warn('Falling back to demo templates because Supabase is unavailable.', error.message);
    return normalizeTemplates(FALLBACK_TEMPLATES);
  }
}

export async function templateByCode(env, code) {
  const target = String(code || '').toLowerCase().trim();
  const templates = await activeTemplates(env);
  const template = templates.find((item) => matchesTemplateIdentifier(item, target));
  if (template) return template;

  let exists = false;
  if (!hasRealSupabaseConfig(env)) {
    exists = demoTemplates().some((item) => matchesTemplateIdentifier(item, target));
  } else {
    const { data, error: readError } = await database(env).from('templates').select('id,code,name').limit(100);
    if (readError) throw readError;
    exists = (data || []).some((item) => matchesTemplateIdentifier(item, target));
  }
  if (!exists) {
    const fallbackMatch = normalizeTemplates(FALLBACK_TEMPLATES).find((item) => matchesTemplateIdentifier(item, target));
    if (fallbackMatch) return fallbackMatch;
  }
  const error = new Error(exists ? 'Template ini sedang maintenance dan belum dapat dipesan.' : 'Template tidak ditemukan.');
  error.status = exists ? 503 : 404;
  throw error;
}

function demoState() {
  globalThis.__daymoment_demo_state__ = globalThis.__daymoment_demo_state__ || { orders: new Map(), templates: null };
  if (!globalThis.__daymoment_demo_state__.templates) {
    globalThis.__daymoment_demo_state__.templates = JSON.parse(JSON.stringify(FALLBACK_TEMPLATES));
  }
  return globalThis.__daymoment_demo_state__;
}

export function demoTemplates() {
  return demoState().templates;
}

export async function orderByCode(env, code) {
  const db = database(env);
  return one(db.from('order_details').select('*').eq('order_code', code), 'Order tidak ditemukan.');
}

function mergeInvitationOrder(invitation, order) {
  return {
    ...order,
    ...invitation,
    id: invitation.id,
    order_id: invitation.order_id,
    editor_token: order.editor_token,
    order_code: order.order_code,
    order_status: order.status,
    payment_status: order.payment_status,
  };
}

function isMissingThemeColorsColumnError(error) {
  const code = String(error?.code || '');
  const msg = String(error?.message || error?.details || '');
  return code === '42703' || code === 'PGRST204' || /theme_colors/i.test(msg);
}

async function loadThemeColorsFallback(env, invitationId, templateCode = '') {
  if (!invitationId || !hasRealSupabaseConfig(env)) return null;
  try {
    const { data, error } = await database(env)
      .from('site_settings')
      .select('value')
      .eq('key', `inv_theme_${invitationId}`)
      .maybeSingle();
    if (error || !data?.value) return null;
    const islamicPayload = extractThemeColorsForPersistence({ theme_colors: data.value }, templateCode);
    if (islamicPayload) return islamicPayload;
    return normalizeVintageColors(data.value, { fallbackToDefaults: false });
  } catch {
    return null;
  }
}

async function saveThemeColorsFallback(env, invitationId, themeColors) {
  if (!invitationId || !themeColors || !hasRealSupabaseConfig(env)) return;
  const { error } = await database(env).from('site_settings').upsert(
    {
      key: `inv_theme_${invitationId}`,
      value: JSON.stringify(themeColors),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' },
  );
  if (error) throw error;
}

async function hydrateInvitationThemeColors(env, merged) {
  if (!merged) return merged;
  const direct =
    extractThemeColorsForPersistence(merged, merged.template_code) ||
    extractVintageColorsFromPayload(merged);
  if (direct) {
    return { ...merged, theme_colors: direct };
  }
  const fallback = await loadThemeColorsFallback(env, merged.id, merged.template_code);
  return { ...merged, theme_colors: fallback || null };
}

export async function updateInvitationWithThemeColors(env, invitation, fields = {}, themeColors = null) {
  const cleanFields = { ...(fields || {}) };
  if (!hasRealSupabaseConfig(env)) {
    const order = [...(demoState().orders.values?.() || [])].find(
      (item) => item.editor_token === invitation.editor_token,
    );
    if (order) {
      Object.assign(order, cleanFields);
      if (themeColors) {
        order.theme_colors = themeColors;
      }
    }
    return;
  }

  const db = database(env);
  const payload = themeColors ? { ...cleanFields, theme_colors: themeColors } : cleanFields;
  if (!Object.keys(payload).length) return;

  const { error } = await db.from('invitations').update(payload).eq('id', invitation.id);
  if (!error) return;

  if (themeColors && isMissingThemeColorsColumnError(error)) {
    if (Object.keys(cleanFields).length) {
      const { error: baseError } = await db.from('invitations').update(cleanFields).eq('id', invitation.id);
      if (baseError) throw baseError;
    }
    await saveThemeColorsFallback(env, invitation.id, themeColors);
    return;
  }

  throw error;
}

export async function invitationByToken(env, token) {
  if (!hasRealSupabaseConfig(env)) {
    const order = [...(demoState().orders.values?.() || [])].find((item) => item.editor_token === token);
    if (!order) {
      const error = new Error('Akses editor tidak valid.');
      error.status = 404;
      error.code = 'EDITOR_TOKEN_NOT_FOUND';
      throw error;
    }
    if (order.payment_status !== 'paid' || order.status === 'waiting_payment') {
      const error = new Error('Pembayaran harus diselesaikan sebelum membuka editor.');
      error.status = 402;
      error.code = 'PAYMENT_REQUIRED';
      throw error;
    }
    if (order.status === 'cancelled') {
      const error = new Error('Pesanan ini telah dibatalkan.');
      error.status = 403;
      error.code = 'ORDER_CANCELLED';
      throw error;
    }
    return {
      ...order,
      id: `demo-${order.order_code}`,
      order_id: order.id,
      editor_token: order.editor_token,
      order_status: order.status,
      payment_status: order.payment_status,
      template_id: order.template_id,
      template_code: order.template_code,
      template_name: order.template_name,
      template_category: order.template_category,
      package_id: order.package_id,
      package_code: order.package_code,
      package_name: order.package_name,
      package_price: order.package_price,
      gallery_limit: order.gallery_limit || 2,
      has_music: Boolean(order.has_music || order.package_has_music),
      has_gift: Boolean(order.has_gift || order.package_has_gift),
      has_wishes: Boolean(order.has_wishes || order.package_has_wishes),
      customer_name: order.customer_name,
      customer_email: order.customer_email,
      customer_phone: order.customer_phone,
      slug: order.slug || 'demo-undangan',
      theme_colors:
        extractThemeColorsForPersistence(order, order.template_code) ||
        extractVintageColorsFromPayload(order) ||
        null,
      is_active: Boolean(order.is_active),
      active_until: order.active_until || null,
      published_at: order.published_at || null,
      created_at: order.created_at || new Date().toISOString(),
      updated_at: order.updated_at || new Date().toISOString(),
    };
  }

  const db = database(env);
  const order = await one(db.from('order_details').select('*').eq('editor_token', token), 'Akses editor tidak valid.');
  if (order.payment_status !== 'paid' || order.status === 'waiting_payment') {
    const error = new Error('Pembayaran harus diselesaikan sebelum membuka editor.');
    error.status = 402;
    error.code = 'PAYMENT_REQUIRED';
    throw error;
  }
  if (order.status === 'cancelled') {
    const error = new Error('Pesanan ini telah dibatalkan.');
    error.status = 403;
    error.code = 'ORDER_CANCELLED';
    throw error;
  }
  const invitation = await one(db.from('invitations').select('*').eq('order_id', order.id), 'Data undangan tidak ditemukan.');
  return hydrateInvitationThemeColors(env, mergeInvitationOrder(invitation, order));
}

export async function findActiveSlugConflict(env, rawSlug, { excludeInvitationId, excludeOrderId } = {}) {
  const slug = cleanText(rawSlug, 120).toLowerCase().trim();
  if (!slug) return null;
  const now = new Date();

  if (!hasRealSupabaseConfig(env)) {
    const allOrders = [...(demoState().orders.values?.() || [])];
    const conflict = allOrders.find((order) => {
      if (order.slug !== slug) return false;
      if (excludeOrderId && (order.id === excludeOrderId || order.order_code === excludeOrderId)) return false;
      const invId = `demo-${order.order_code}`;
      if (excludeInvitationId && (invId === excludeInvitationId || order.id === excludeInvitationId)) return false;

      const isPublished = Boolean(order.published_at && order.status === 'published');
      const isEnabled = order.is_active === true && order.website_enabled !== false;
      const notExpired = !order.active_until || new Date(order.active_until) > now;
      return isPublished && isEnabled && notExpired;
    });
    if (!conflict) return null;
    return {
      id: conflict.id,
      order_id: conflict.id,
      order_code: conflict.order_code,
      customer_name: conflict.customer_name,
      slug: conflict.slug,
      active_until: conflict.active_until,
    };
  }

  const db = database(env);
  let query = db
    .from('invitations')
    .select('id,slug,is_active,published_at,active_until,order_id,orders!inner(id,order_code,customer_name,status)')
    .eq('slug', slug)
    .eq('is_active', true)
    .not('published_at', 'is', null)
    .eq('orders.status', 'published');

  if (excludeInvitationId) {
    query = query.neq('id', excludeInvitationId);
  }
  if (excludeOrderId) {
    query = query.neq('order_id', excludeOrderId);
  }

  const { data, error } = await query;
  if (error) throw error;
  if (!data || !data.length) return null;

  const active = data.find((item) => {
    if (!item.active_until) return true;
    return new Date(item.active_until) > now;
  });

  if (!active) return null;
  return {
    id: active.id,
    order_id: active.order_id,
    order_code: active.orders?.order_code,
    customer_name: active.orders?.customer_name,
    slug: active.slug,
    active_until: active.active_until,
  };
}

export async function publishedInvitation(env, slug) {
  const now = new Date();
  if (!hasRealSupabaseConfig(env)) {
    const matchingOrders = [...(demoState().orders.values?.() || [])].filter((item) => item.slug === slug);
    if (!matchingOrders.length) {
      const error = new Error('Undangan yang Anda cari tidak ditemukan.');
      error.status = 404;
      error.code = 'INVITATION_NOT_FOUND';
      throw error;
    }
    const activeOrder = matchingOrders.find((order) => {
      const isPublished = Boolean(order.published_at && order.status === 'published');
      const isEnabled = order.is_active === true && order.website_enabled !== false;
      const notExpired = !order.active_until || new Date(order.active_until) > now;
      return isPublished && isEnabled && notExpired;
    });
    const order = activeOrder || matchingOrders[0];
    if (order.is_active === false || order.website_enabled === false || order.website_active === false) {
      const error = new Error('Undangan ini sedang dinonaktifkan oleh pemilik atau admin.');
      error.status = 403;
      error.code = 'INVITATION_DEACTIVATED';
      throw error;
    }
    if (!order.published_at || order.status !== 'published') {
      const error = new Error('Undangan yang Anda cari belum diterbitkan.');
      error.status = 404;
      error.code = 'INVITATION_NOT_PUBLISHED';
      throw error;
    }
    if (order.active_until && new Date(order.active_until) <= now) {
      const error = new Error('Masa aktif undangan ini sudah berakhir.');
      error.status = 410;
      error.code = 'INVITATION_EXPIRED';
      throw error;
    }
    return {
      ...order,
      id: `demo-${order.order_code}`,
      theme_colors:
        extractThemeColorsForPersistence(order, order.template_code) ||
        extractVintageColorsFromPayload(order) ||
        null,
    };
  }
  const db = database(env);
  const { data: invitations, error: invError } = await db
    .from('invitations')
    .select('*')
    .eq('slug', slug)
    .order('is_active', { ascending: false })
    .order('published_at', { ascending: false, nullsFirst: false });
  if (invError) throw invError;
  if (!invitations || !invitations.length) {
    const error = new Error('Undangan yang Anda cari tidak ditemukan.');
    error.status = 404;
    error.code = 'INVITATION_NOT_FOUND';
    throw error;
  }
  const activeInvitation = invitations.find((i) => i.is_active && i.published_at && (!i.active_until || new Date(i.active_until) > now));
  const invitation = activeInvitation || invitations[0];
  if (invitation.is_active === false) {
    const error = new Error('Undangan ini sedang dinonaktifkan oleh pemilik atau admin.');
    error.status = 403;
    error.code = 'INVITATION_DEACTIVATED';
    throw error;
  }
  if (!invitation.published_at || !invitation.active_until) {
    const error = new Error('Undangan yang Anda cari belum diterbitkan.');
    error.status = 404;
    error.code = 'INVITATION_NOT_PUBLISHED';
    throw error;
  }
  if (invitation.active_until && new Date(invitation.active_until) <= now) {
    const error = new Error('Masa aktif undangan ini sudah berakhir.');
    error.status = 410;
    error.code = 'INVITATION_EXPIRED';
    throw error;
  }
  const order = await one(db.from('order_details').select('*').eq('id', invitation.order_id).eq('status', 'published'), 'Undangan yang Anda cari belum tersedia.');
  return hydrateInvitationThemeColors(env, mergeInvitationOrder(invitation, order));
}

export async function invitationExtras(env, invitationId, { guestPage, guestLimit, greetingLimit = 20 } = {}) {
  if (!hasRealSupabaseConfig(env)) {
    return { media: [], giftAccounts: [], greetings: [], invitees: [], inviteeCount: 0 };
  }
  const db = database(env);
  const mediaQuery = db.from('invitation_media').select('*').eq('invitation_id', invitationId).order('sort_order').order('id');
  const giftQuery = db.from('gift_accounts').select('*').eq('invitation_id', invitationId).eq('is_active', true).order('sort_order').order('id');
  const safeGreetingLimit = Math.max(1, Math.min(5000, Number(greetingLimit) || 20));
  const greetingQuery = db.from('guest_messages').select('id,guest_name,attendance_status,guest_count,message,created_at').eq('invitation_id', invitationId).eq('is_approved', true).order('created_at', { ascending: false }).limit(safeGreetingLimit);
  let guestQuery = db.from('invitation_guests').select('*', { count: 'exact' }).eq('invitation_id', invitationId).order('created_at', { ascending: false }).order('id', { ascending: false });
  if (guestPage && guestLimit) guestQuery = guestQuery.range((guestPage - 1) * guestLimit, guestPage * guestLimit - 1);
  const [media, giftAccounts, greetings, invitees] = await Promise.all([many(mediaQuery), many(giftQuery), many(greetingQuery), many(guestQuery)]);
  function normalizeIndonesianPhone(input) {
    if (!input) return '';
    let d = String(input).replace(/\D/g, '');
    if (!d) return '';
    if (d.startsWith('6208')) d = '628' + d.slice(4);
    else if (d.startsWith('08')) d = '628' + d.slice(2);
    else if (d.startsWith('8')) d = '628' + d.slice(1);
    else if (d.startsWith('0')) d = '62' + d.slice(1);
    return d;
  }

  const formattedGuests = (invitees.data || []).map((guest) => {
    const raw = guest.phone_number || (guest.guest_token?.startsWith('wa:') ? guest.guest_token.split(':')[1] : '');
    return {
      ...guest,
      phone_number: normalizeIndonesianPhone(raw),
    };
  });
  return { media: media.data, giftAccounts: giftAccounts.data, greetings: greetings.data, invitees: formattedGuests, inviteeCount: invitees.count };
}
