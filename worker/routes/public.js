import { Hono } from 'hono';
import { database } from '../lib/database.js';
import { cleanText, normalizeSlug } from '../lib/helpers.js';
import { hasRealSupabaseConfig, invitationExtras, publishedInvitation } from '../lib/repositories.js';
import { sendFeedbackToFormSubmit } from '../lib/formsubmit.js';
import { clientIp, consumeIpRateLimit } from '../lib/rateLimit.js';
import {
  checkFeedbackDbSpamGuard,
  checkGreetingDbSpamGuard,
  consumeFormTokenNonce,
  containsSpamLinks,
  isHoneypotTripped,
  issueFormToken,
  verifyBrowserSubmission,
  verifyFormToken,
} from '../lib/antiBot.js';

const publicRoutes = new Hono();

publicRoutes.get('/form-token', async (c) => {
  const browserCheck = verifyBrowserSubmission(c, {
    requireJsonContentType: false,
    allowSecFetchFallback: true,
  });
  if (!browserCheck.ok) {
    return c.json({ ok: false, code: browserCheck.code, message: browserCheck.message }, browserCheck.status);
  }

  const rate = await consumeIpRateLimit(c, { scope: 'form-token', limit: 25, windowSec: 60 });
  if (rate.limited) {
    c.header('Retry-After', String(rate.retryAfterSec));
    return c.json({ ok: false, message: 'Terlalu banyak permintaan sesi form. Mohon tunggu sebentar.' }, 429);
  }

  const rawAction = cleanText(c.req.query('action'), 20).toLowerCase();
  const action = rawAction === 'greeting' ? 'greeting' : 'feedback';
  const slug = action === 'greeting' ? normalizeSlug(c.req.query('slug')) : 'home';
  if (action === 'greeting' && !slug) {
    return c.json({ ok: false, message: 'Slug undangan tidak valid.' }, 400);
  }

  const formToken = await issueFormToken(c, { action, slug });
  c.header('Cache-Control', 'no-cache, no-store, must-revalidate');
  return c.json({ ok: true, form_token: formToken });
});

publicRoutes.get('/invitations/:slug', async (c) => {
  const slug = c.req.param('slug');
  const edgeCache = globalThis.caches?.default;
  const cacheRequest = new Request(`https://daymoment-cache.local/invitations/${encodeURIComponent(slug)}`);
  const bypassCache = c.req.query('fresh') === '1' || c.req.header('Cache-Control')?.includes('no-cache');
  const isLocalDev = Boolean(c.env.APP_URL && (c.env.APP_URL.includes('localhost') || c.env.APP_URL.includes('127.0.0.1')));
  const cached = (!bypassCache && !isLocalDev && edgeCache) ? await edgeCache.match(cacheRequest) : null;
  let core;
  if (cached) {
    core = await cached.json();
    if (core?.invitation?.is_active === false) {
      if (edgeCache) c.executionCtx.waitUntil(edgeCache.delete(cacheRequest));
      const error = new Error('Undangan ini sedang dinonaktifkan oleh pemilik atau admin.');
      error.status = 403;
      error.code = 'INVITATION_DEACTIVATED';
      throw error;
    }
  } else {
    const invitation = await publishedInvitation(c.env, slug);
    const extras = await invitationExtras(c.env, invitation.id);
    core = { invitation, ...extras };
    if (edgeCache && !isLocalDev && invitation.is_active !== false) {
      const response = new Response(JSON.stringify(core), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' },
      });
      c.executionCtx.waitUntil(edgeCache.put(cacheRequest, response));
    }
  }
  const guestName = cleanText(c.req.query('to'), 150) || 'Bapak/Ibu/Saudara/i';
  const effectiveSlug = normalizeSlug(core?.invitation?.slug || slug);
  const formToken = await issueFormToken(c, { action: 'greeting', slug: effectiveSlug });
  c.header('Cache-Control', 'no-cache, no-store, must-revalidate');
  return c.json({ ok: true, ...core, guestName, guestSalutation: 'Kepada Yth.', isPreview: false, form_token: formToken });
});

publicRoutes.post('/greetings', async (c) => {
  const browserCheck = verifyBrowserSubmission(c, { requireJsonContentType: true });
  if (!browserCheck.ok) {
    return c.json({ ok: false, code: browserCheck.code, message: browserCheck.message }, browserCheck.status);
  }

  let input;
  try {
    input = await c.req.json();
  } catch {
    return c.json({ ok: false, message: 'Data ucapan tidak valid.' }, 400);
  }

  if (isHoneypotTripped(input)) {
    const nextToken = await issueFormToken(c, { action: 'greeting', slug: cleanText(input?.slug, 120) });
    return c.json(
      {
        ok: true,
        message: 'Terima kasih, ucapan Anda sudah terkirim.',
        greeting: {
          id: `hp-${Date.now()}`,
          guest_name: cleanText(input?.guest_name, 120) || 'Tamu',
          attendance_status: ['attending', 'not_attending', 'unsure'].includes(input?.attendance_status)
            ? input.attendance_status
            : 'unsure',
          guest_count: 1,
          message: cleanText(input?.message, 500) || '',
          created_at: 'Baru saja',
        },
        next_form_token: nextToken,
      },
      201,
    );
  }

  const requestedSlug = cleanText(input?.slug, 120);
  const invitation = await publishedInvitation(c.env, requestedSlug);
  if (!invitation.has_wishes) return c.json({ ok: false, message: 'Fitur ucapan tidak tersedia untuk undangan ini.' }, 403);

  const effectiveSlug = normalizeSlug(invitation.slug || requestedSlug);
  const tokenCheck = await verifyFormToken(c, {
    token: input?._ft,
    powNonce: input?._fn,
    action: 'greeting',
    slug: effectiveSlug,
  });
  if (!tokenCheck.ok) {
    const body = { ok: false, code: tokenCheck.code, message: tokenCheck.message };
    if (tokenCheck.code === 'FORM_TOKEN_EXPIRED' || tokenCheck.code === 'FORM_TOKEN_USED') {
      body.next_form_token = await issueFormToken(c, { action: 'greeting', slug: effectiveSlug });
    }
    return c.json(body, tokenCheck.status);
  }

  const guestName = cleanText(input?.guest_name, 120);
  const attendance = cleanText(input?.attendance_status, 30);
  const guestCount = Math.max(1, Math.min(10, Number(input?.guest_count) || 1));
  const message = cleanText(input?.message, 500);
  const errors = {};
  if (!guestName || guestName.length < 2) errors.guest_name = 'Nama wajib diisi minimal 2 karakter.';
  if (!['attending', 'not_attending', 'unsure'].includes(attendance)) errors.attendance_status = 'Pilih status kehadiran.';
  if (!message || message.length < 2) errors.message = 'Ucapan wajib diisi minimal 2 karakter.';
  if (containsSpamLinks(guestName) || containsSpamLinks(message)) {
    errors.message = 'Ucapan tidak boleh berisi tautan atau alamat situs web.';
  }
  if (Object.keys(errors).length) {
    return c.json({ ok: false, message: errors.message || errors.guest_name || 'Periksa kembali form ucapan.', errors }, 422);
  }

  const cooldown = await consumeIpRateLimit(c, {
    scope: `greeting-cd:${invitation.id}`,
    limit: 1,
    windowSec: 15,
  });
  if (cooldown.limited) {
    c.header('Retry-After', String(cooldown.retryAfterSec));
    return c.json({ ok: false, message: `Tunggu ${cooldown.retryAfterSec} detik sebelum mengirim ucapan lagi.` }, 429);
  }

  const shortWindow = await consumeIpRateLimit(c, {
    scope: `greeting-inv:${invitation.id}`,
    limit: 3,
    windowSec: 600,
  });
  if (shortWindow.limited) {
    c.header('Retry-After', String(shortWindow.retryAfterSec));
    return c.json({ ok: false, message: 'Batas pengiriman ucapan tercapai. Silakan coba beberapa menit lagi.' }, 429);
  }

  const hourlyWindow = await consumeIpRateLimit(c, {
    scope: 'greeting-global',
    limit: 6,
    windowSec: 3600,
  });
  if (hourlyWindow.limited) {
    c.header('Retry-After', String(hourlyWindow.retryAfterSec));
    return c.json({ ok: false, message: 'Terlalu banyak pengiriman ucapan dari perangkat ini. Coba lagi nanti.' }, 429);
  }

  const dbSpamCheck = await checkGreetingDbSpamGuard(c.env, invitation, { guestName, message });
  if (!dbSpamCheck.ok) {
    return c.json({ ok: false, code: dbSpamCheck.code, message: dbSpamCheck.message }, dbSpamCheck.status);
  }

  let greeting;
  if (hasRealSupabaseConfig(c.env)) {
    const { data, error } = await database(c.env)
      .from('guest_messages')
      .insert({
        invitation_id: invitation.id,
        guest_name: guestName,
        attendance_status: attendance,
        guest_count: guestCount,
        message,
      })
      .select('id,guest_name,attendance_status,guest_count,message,created_at')
      .single();
    if (error) throw error;
    greeting = data;
  } else {
    greeting = {
      id: `demo-greeting-${Date.now()}`,
      guest_name: guestName,
      attendance_status: attendance,
      guest_count: guestCount,
      message,
      created_at: new Date().toISOString(),
    };
  }

  await consumeFormTokenNonce(c, tokenCheck.payload);
  const nextFormToken = await issueFormToken(c, { action: 'greeting', slug: effectiveSlug });

  return c.json(
    {
      ok: true,
      message: 'Terima kasih, ucapan Anda sudah terkirim.',
      greeting: { ...greeting, created_at: 'Baru saja' },
      next_form_token: nextFormToken,
    },
    201,
  );
});

publicRoutes.post('/feedback', async (c) => {
  const browserCheck = verifyBrowserSubmission(c, { requireJsonContentType: true });
  if (!browserCheck.ok) {
    return c.json({ ok: false, code: browserCheck.code, message: browserCheck.message }, browserCheck.status);
  }

  let input;
  try {
    input = await c.req.json();
  } catch {
    return c.json({ ok: false, message: 'Data masukan tidak valid.' }, 400);
  }

  if (isHoneypotTripped(input)) {
    const nextToken = await issueFormToken(c, { action: 'feedback' });
    return c.json(
      {
        ok: true,
        message: 'Terima kasih atas saran dan masukan yang Anda berikan.',
        emailSent: true,
        next_form_token: nextToken,
      },
      201,
    );
  }

  const tokenCheck = await verifyFormToken(c, {
    token: input?._ft,
    powNonce: input?._fn,
    action: 'feedback',
    slug: 'home',
  });
  if (!tokenCheck.ok) {
    const body = { ok: false, code: tokenCheck.code, message: tokenCheck.message };
    if (tokenCheck.code === 'FORM_TOKEN_EXPIRED' || tokenCheck.code === 'FORM_TOKEN_USED') {
      body.next_form_token = await issueFormToken(c, { action: 'feedback' });
    }
    return c.json(body, tokenCheck.status);
  }

  const name = cleanText(input?.name, 120);
  const message = cleanText(input?.message, 1000);

  const errors = {};
  if (!name || name.length < 2) errors.name = 'Nama wajib diisi.';
  if (!message || message.length < 3) errors.message = 'Saran atau kritik minimal 3 karakter.';
  if (containsSpamLinks(name) || containsSpamLinks(message)) {
    errors.message = 'Masukan tidak boleh berisi tautan atau alamat situs web.';
  }
  if (Object.keys(errors).length) {
    return c.json({ ok: false, message: errors.name || errors.message, errors }, 422);
  }

  const cooldown = await consumeIpRateLimit(c, { scope: 'feedback-cd', limit: 1, windowSec: 20 });
  if (cooldown.limited) {
    c.header('Retry-After', String(cooldown.retryAfterSec));
    return c.json({ ok: false, message: `Tunggu ${cooldown.retryAfterSec} detik sebelum mengirim saran lagi.` }, 429);
  }

  const shortWindow = await consumeIpRateLimit(c, { scope: 'feedback-15m', limit: 3, windowSec: 900 });
  if (shortWindow.limited) {
    c.header('Retry-After', String(shortWindow.retryAfterSec));
    return c.json({ ok: false, message: 'Terlalu banyak masukan dalam waktu singkat. Coba lagi beberapa menit lagi.' }, 429);
  }

  const hourlyWindow = await consumeIpRateLimit(c, { scope: 'feedback-1h', limit: 5, windowSec: 3600 });
  if (hourlyWindow.limited) {
    c.header('Retry-After', String(hourlyWindow.retryAfterSec));
    return c.json({ ok: false, message: 'Batas pengiriman masukan tercapai. Silakan coba lagi nanti.' }, 429);
  }

  const dbSpamCheck = await checkFeedbackDbSpamGuard(c.env, { name, message });
  if (!dbSpamCheck.ok) {
    return c.json({ ok: false, code: dbSpamCheck.code, message: dbSpamCheck.message }, dbSpamCheck.status);
  }

  const ip = clientIp(c);
  try {
    if (hasRealSupabaseConfig(c.env)) {
      const db = database(c.env);
      const { error } = await db.from('feedback_messages').insert({
        name,
        message,
      });
      if (error && !['42P01', 'PGRST205'].includes(error.code)) {
        console.warn('Feedback save warning:', error.message);
      }
    }
  } catch (err) {
    console.warn('Feedback db error:', err.message);
  }

  if (!globalThis.__daymoment_demo_feedbacks__) {
    globalThis.__daymoment_demo_feedbacks__ = [];
  }
  globalThis.__daymoment_demo_feedbacks__.unshift({
    id: Date.now(),
    name,
    message,
    created_at: new Date().toISOString(),
  });

  let formSubmitResult = { ok: false, message: 'Belum diproses' };
  try {
    formSubmitResult = await sendFeedbackToFormSubmit(c.env, {
      name,
      message,
      ip,
      origin: c.req.header('Origin'),
      referer: c.req.header('Referer'),
    });
    console.log('[Feedback API] FormSubmit execution result:', JSON.stringify(formSubmitResult));
  } catch (submitErr) {
    console.error('[Feedback API] Exception while executing FormSubmit:', submitErr?.message || submitErr);
    formSubmitResult = { ok: false, error: submitErr?.message || String(submitErr) };
  }

  await consumeFormTokenNonce(c, tokenCheck.payload);
  const nextFormToken = await issueFormToken(c, { action: 'feedback' });

  return c.json({
    ok: true,
    message: 'Terima kasih atas saran dan masukan yang Anda berikan.',
    emailSent: Boolean(formSubmitResult.ok),
    formSubmitDetails: formSubmitResult,
    next_form_token: nextFormToken,
  }, 201);
});

export default publicRoutes;
