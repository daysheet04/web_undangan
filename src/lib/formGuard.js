export const HONEYPOT_FIELD = 'website_ref';

export const HONEYPOT_INPUT_STYLE = Object.freeze({
  position: 'absolute',
  left: '-9999px',
  top: 'auto',
  width: '1px',
  height: '1px',
  opacity: 0,
  pointerEvents: 'none',
  overflow: 'hidden',
});

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const W = new Uint32Array(64);

function encodeUtf8(str) {
  if (textEncoder) return textEncoder.encode(str);
  const out = [];
  for (let i = 0; i < str.length; i += 1) {
    let code = str.charCodeAt(i);
    if (code < 0x80) out.push(code);
    else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
  }
  return new Uint8Array(out);
}

function sha256FirstWord(bytes) {
  const len = bytes.length;
  const totalLen = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(totalLen);
  buf.set(bytes, 0);
  buf[len] = 0x80;

  const bitLenHi = Math.floor(len / 0x20000000);
  const bitLenLo = (len << 3) >>> 0;
  buf[totalLen - 8] = (bitLenHi >>> 24) & 0xff;
  buf[totalLen - 7] = (bitLenHi >>> 16) & 0xff;
  buf[totalLen - 6] = (bitLenHi >>> 8) & 0xff;
  buf[totalLen - 5] = bitLenHi & 0xff;
  buf[totalLen - 4] = (bitLenLo >>> 24) & 0xff;
  buf[totalLen - 3] = (bitLenLo >>> 16) & 0xff;
  buf[totalLen - 2] = (bitLenLo >>> 8) & 0xff;
  buf[totalLen - 1] = bitLenLo & 0xff;

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      const j = offset + i * 4;
      W[i] = ((buf[j] << 24) | (buf[j + 1] << 16) | (buf[j + 2] << 8) | buf[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = ((W[i - 15] >>> 7) | (W[i - 15] << 25)) ^ ((W[i - 15] >>> 18) | (W[i - 15] << 14)) ^ (W[i - 15] >>> 3);
      const s1 = ((W[i - 2] >>> 17) | (W[i - 2] << 15)) ^ ((W[i - 2] >>> 19) | (W[i - 2] << 13)) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return h0;
}

function readPowBitsFromToken(token) {
  try {
    const part = String(token || '').split('.')[0];
    if (!part) return 12;
    const normalized = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const parsed = JSON.parse(atob(padded));
    const bits = Number(parsed?.pb);
    if (Number.isFinite(bits) && bits >= 8 && bits <= 20) return bits;
  } catch {
    // Fallback to default difficulty.
  }
  return 12;
}

/**
 * Solves the invisible lightweight SHA-256 micro-proof bound to the server-issued
 * form token. Runs in ~5-30ms on submit with zero visible UI or CAPTCHA loading.
 */
export function solveFormProof(token) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return '';

  const bits = readPowBitsFromToken(cleanToken);
  const shift = 32 - bits;
  const maxAttempts = Math.min(250000, Math.max(65536, 1 << (bits + 5)));
  const prefix = `${cleanToken}:`;

  for (let nonce = 0; nonce < maxAttempts; nonce += 1) {
    const firstWord = sha256FirstWord(encodeUtf8(`${prefix}${nonce}`));
    if ((firstWord >>> shift) === 0) {
      return String(nonce);
    }
  }
  return '0';
}

export async function fetchFormToken(action = 'feedback', slug = '') {
  const params = new URLSearchParams({ action: action === 'greeting' ? 'greeting' : 'feedback' });
  if (action === 'greeting' && slug) params.set('slug', slug);
  const res = await fetch(`/api/form-token?${params.toString()}`, {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok || !data?.form_token) {
    throw new Error(data?.message || 'Gagal menyiapkan sesi keamanan form.');
  }
  return data.form_token;
}

export function buildGuardedPayload(basePayload, { formToken, honeypotValue = '' } = {}) {
  const token = String(formToken || '').trim();
  return {
    ...basePayload,
    _ft: token,
    _fn: token ? solveFormProof(token) : '',
    [HONEYPOT_FIELD]: String(honeypotValue ?? ''),
  };
}

export function syncFormTokenAcrossPage(nextToken) {
  const clean = String(nextToken || '').trim();
  if (!clean || typeof document === 'undefined') return;
  document.querySelectorAll('form[data-greeting-form] input[name="_ft"]').forEach((el) => {
    el.value = clean;
  });
  window.dispatchEvent(new CustomEvent('daymoment:form-token-updated', { detail: { token: clean } }));
}
