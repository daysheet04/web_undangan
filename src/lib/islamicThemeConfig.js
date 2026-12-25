import { hexToRgb, sanitizeHex, VINTAGE_COLOR_FIELDS } from './vintageThemeColors.js';

export const ISLAMIC_TEMPLATE_CODE = 'sakinah_islami';

export function isIslamicTemplateCode(code) {
  const clean = String(code || '').trim().toLowerCase();
  return [
    'sakinah_islami',
    'sakinah-islami',
    'noor_sakinah',
    'noor-sakinah',
    'islami',
    'islamic_royal',
    'islamic-royal',
    'islamic_heritage',
    'islamic-heritage',
  ].includes(clean);
}

export const ISLAMIC_COLOR_DEFAULTS = Object.freeze({
  bg: '#F3F6F1',
  surface: '#FCFDF9',
  ink: '#153226',
  accent: '#B38A3E',
  ornament: '#1D4D3A',
  photo_border: '#FDFBF5',
  btn_bg: '#174432',
  btn_text: '#FBF7EC',
  cover_title: '#153226',
  cover_subtitle: '#A87F36',
  cover_body: '#485E53',
  body_title: '#153226',
  body_subtitle: '#A87F36',
  body_text: '#465B50',
});

export const ISLAMIC_COLOR_PRESETS = Object.freeze([
  {
    id: 'zamrud_sakinah',
    name: 'Zamrud Sakinah',
    badge: 'Default',
    colors: {
      bg: '#F3F6F1',
      surface: '#FCFDF9',
      ink: '#153226',
      accent: '#B38A3E',
      ornament: '#1D4D3A',
      photo_border: '#FDFBF5',
      btn_bg: '#174432',
      btn_text: '#FBF7EC',
    },
  },
  {
    id: 'kiswah_midnight',
    name: 'Kiswah Emas',
    badge: 'Gelap Mewah',
    colors: {
      bg: '#0E1F1A',
      surface: '#152B24',
      ink: '#F4EAD3',
      accent: '#D4AF5A',
      ornament: '#DFBE6F',
      photo_border: '#1E3A30',
      btn_bg: '#C89F48',
      btn_text: '#10201A',
    },
  },
  {
    id: 'madinah_ivory',
    name: 'Madinah Ivory',
    badge: 'Klasik Emas',
    colors: {
      bg: '#F7F3EA',
      surface: '#FDFBF6',
      ink: '#2B2418',
      accent: '#A9833C',
      ornament: '#86652A',
      photo_border: '#FFFFFF',
      btn_bg: '#3B2F1D',
      btn_text: '#FBF7EE',
    },
  },
  {
    id: 'andalusia_teal',
    name: 'Andalusia Teal',
    badge: 'Maroko',
    colors: {
      bg: '#ECF3F2',
      surface: '#F7FBFA',
      ink: '#123136',
      accent: '#B58843',
      ornament: '#1B555E',
      photo_border: '#FFFFFF',
      btn_bg: '#164850',
      btn_text: '#F6FAF9',
    },
  },
  {
    id: 'raudhah_sage',
    name: 'Raudhah Sage',
    badge: 'Sejuk',
    colors: {
      bg: '#EEF2EB',
      surface: '#F8FAF6',
      ink: '#1F3122',
      accent: '#8D7445',
      ornament: '#3D5E42',
      photo_border: '#FFFFFF',
      btn_bg: '#2C4A31',
      btn_text: '#F9FBF7',
    },
  },
  {
    id: 'sultana_pearl',
    name: 'Sultana Pearl',
    badge: 'Anggun',
    colors: {
      bg: '#F6EFEF',
      surface: '#FDF9F9',
      ink: '#361C24',
      accent: '#A87E45',
      ornament: '#6E3342',
      photo_border: '#FFFFFF',
      btn_bg: '#582634',
      btn_text: '#FDF8F8',
    },
  },
]);

export const ISLAMIC_SURAH_PRESETS = Object.freeze([
  {
    id: 'ar_rum_21',
    label: 'QS. Ar-Rum : 21',
    badge: 'Default',
    reference: 'QS. Ar-Rum · Ayat 21',
    arabic:
      'وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُمْ مِنْ أَنْفُسِكُمْ أَزْوَاجًا لِتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُمْ مَوَدَّةً وَرَحْمَةً ۚ إِنَّ فِي ذَٰلِكَ لَآيَاتٍ لِقَوْمٍ يَتَفَكَّرُونَ',
    translation:
      'Dan di antara tanda-tanda (kebesaran)-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang. Sungguh, pada yang demikian itu benar-benar terdapat tanda-tanda bagi kaum yang berpikir.',
  },
  {
    id: 'adz_dzariyat_49',
    label: 'QS. Adz-Dzariyat : 49',
    badge: 'Singkat',
    reference: 'QS. Adz-Dzariyat · Ayat 49',
    arabic: 'وَمِنْ كُلِّ شَيْءٍ خَلَقْنَا زَوْجَيْنِ لَعَلَّكُمْ تَذَكَّرُونَ',
    translation:
      'Dan segala sesuatu Kami ciptakan berpasang-pasangan agar kamu mengingat (kebesaran Allah).',
  },
  {
    id: 'al_furqan_74',
    label: 'QS. Al-Furqan : 74',
    badge: 'Doa Keluarga',
    reference: 'QS. Al-Furqan · Ayat 74',
    arabic:
      'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا',
    translation:
      'Ya Tuhan kami, anugerahkanlah kepada kami pasangan kami dan keturunan kami sebagai penyenang hati (kami), dan jadikanlah kami pemimpin bagi orang-orang yang bertakwa.',
  },
  {
    id: 'an_nur_32',
    label: 'QS. An-Nur : 32',
    badge: 'Keberkahan',
    reference: 'QS. An-Nur · Ayat 32',
    arabic:
      'وَأَنْكِحُوا الْأَيَامَىٰ مِنْكُمْ وَالصَّالِحِينَ مِنْ عِبَادِكُمْ وَإِمَائِكُمْ ۚ إِنْ يَكُونُوا فُقَرَاءَ يُغْنِهِمُ اللَّهُ مِنْ فَضْلِهِ',
    translation:
      'Dan nikahkanlah orang-orang yang masih membujang di antara kamu, dan juga orang-orang yang layak (menikah) dari hamba-hamba sahayamu. Jika mereka miskin, Allah akan memberi kemampuan kepada mereka dengan karunia-Nya.',
  },
  {
    id: 'yasin_36',
    label: 'QS. Yasin : 36',
    badge: 'Penciptaan',
    reference: 'QS. Yasin · Ayat 36',
    arabic:
      'سُبْحَانَ الَّذِي خَلَقَ الْأَزْوَاجَ كُلَّهَا مِمَّا تُنْبِتُ الْأَرْضُ وَمِنْ أَنْفُسِهِمْ وَمِمَّا لَا يَعْلَمُونَ',
    translation:
      'Maha Suci (Allah) yang telah menciptakan semuanya berpasang-pasangan, baik dari apa yang ditumbuhkan oleh bumi dan dari diri mereka sendiri, maupun dari apa yang tidak mereka ketahui.',
  },
  {
    id: 'an_naba_8',
    label: 'QS. An-Naba : 8',
    badge: 'Ringkas',
    reference: 'QS. An-Naba · Ayat 8',
    arabic: 'وَخَلَقْنَاكُمْ أَزْوَاجًا',
    translation: 'Dan Kami menciptakan kamu berpasang-pasangan.',
  },
  {
    id: 'doa_pengantin',
    label: 'Doa Pengantin (Sunnah)',
    badge: 'Hadits',
    reference: 'HR. Abu Dawud & Tirmidzi',
    arabic: 'بَارَكَ اللَّهُ لَكَ وَبَارَكَ عَلَيْكَ وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ',
    translation:
      'Semoga Allah memberkahimu di waktu bahagia dan memberkahimu di waktu susah, serta mengumpulkan kalian berdua dalam kebaikan.',
  },
]);

export const ISLAMIC_ATTIRE_STYLES = Object.freeze([
  {
    id: 'melayu',
    name: 'Melayu Songket',
    subtitle: 'Baju Melayu Tanjak & Kebaya Songket Hijab',
  },
  {
    id: 'jawa',
    name: 'Jawa Muslim',
    subtitle: 'Beskap Blangkon & Kebaya Hijab Melati',
  },
  {
    id: 'sunda',
    name: 'Sunda Siger Hijab',
    subtitle: 'Beskap Sunda & Mahkota Siger Hijab',
  },
  {
    id: 'minang',
    name: 'Minang Nusantara',
    subtitle: 'Teluk Belanga Saluak & Suntiang Emas Hijab',
  },
  {
    id: 'syari',
    name: 'Modern Syar’i',
    subtitle: 'Jas Koko Peci & Gaun Syar’i Veil Panjang',
  },
]);

export const ISLAMIC_ATTIRE_COLOR_PRESETS = Object.freeze([
  {
    id: 'emerald_gold',
    name: 'Zamrud Emas',
    color: '#1B4D3E',
    accent: '#D4AF5A',
    hijab: '#F6F1E4',
  },
  {
    id: 'maroon_songket',
    name: 'Marun Songket',
    color: '#7A1F2B',
    accent: '#DAA94E',
    hijab: '#F8F0E8',
  },
  {
    id: 'ivory_pearl',
    name: 'Gading Mutiara',
    color: '#E9DFCA',
    accent: '#BC9340',
    hijab: '#FCF9F2',
  },
  {
    id: 'navy_sultan',
    name: 'Biru Sultan',
    color: '#1B314E',
    accent: '#D4AF5A',
    hijab: '#EEF3F8',
  },
  {
    id: 'dusty_rose',
    name: 'Mawar Pastel',
    color: '#9C626B',
    accent: '#DAB46E',
    hijab: '#FAF2F3',
  },
  {
    id: 'mocha_velvet',
    name: 'Moka Klasik',
    color: '#6C4E3A',
    accent: '#D5AE64',
    hijab: '#F7EFE6',
  },
  {
    id: 'obsidian_gold',
    name: 'Hitam Emas',
    color: '#222427',
    accent: '#D8B254',
    hijab: '#F4EDE0',
  },
]);

export const ISLAMIC_CONFIG_DEFAULTS = Object.freeze({
  photo_mode: 'illustration', // 'illustration' | 'photo'
  illustration_source: 'mannequin', // 'mannequin' | 'upload'
  attire_style: 'melayu',
  attire_color: '#1B4D3E',
  attire_accent: '#D4AF5A',
  attire_hijab: '#F6F1E4',
  surah_preset: 'ar_rum_21',
  custom_surah_name: '',
  custom_surah_arabic: '',
  custom_surah_text: '',
});

export const ISLAMIC_CONFIG_FORM_FIELDS = Object.freeze([
  { key: 'photo_mode', formName: 'islamic_photo_mode' },
  { key: 'illustration_source', formName: 'islamic_illustration_source' },
  { key: 'attire_style', formName: 'islamic_attire_style' },
  { key: 'attire_color', formName: 'islamic_attire_color' },
  { key: 'attire_accent', formName: 'islamic_attire_accent' },
  { key: 'attire_hijab', formName: 'islamic_attire_hijab' },
  { key: 'surah_preset', formName: 'islamic_surah_preset' },
  { key: 'custom_surah_name', formName: 'islamic_custom_surah_name' },
  { key: 'custom_surah_arabic', formName: 'islamic_custom_surah_arabic' },
  { key: 'custom_surah_text', formName: 'islamic_custom_surah_text' },
]);

const VALID_ATTIRE_IDS = new Set(ISLAMIC_ATTIRE_STYLES.map((item) => item.id));
const VALID_SURAH_IDS = new Set([...ISLAMIC_SURAH_PRESETS.map((item) => item.id), 'custom']);

function parseJsonObject(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw;
  return null;
}

function cleanStr(value, maxLen = 500) {
  return String(value ?? '').replace(/<[^>]*>/g, '').trim().slice(0, maxLen);
}

function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex, ISLAMIC_COLOR_DEFAULTS.ink);
  const channels = [r, g, b].map((v) => {
    const srgb = v / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function mixIslamicHex(hexA, hexB, weightB = 0.5) {
  const w = Math.max(0, Math.min(1, weightB));
  const a = hexToRgb(hexA, ISLAMIC_COLOR_DEFAULTS.ink);
  const b = hexToRgb(hexB, ISLAMIC_COLOR_DEFAULTS.bg);
  const r = Math.round(a.r * (1 - w) + b.r * w);
  const g = Math.round(a.g * (1 - w) + b.g * w);
  const bl = Math.round(a.b * (1 - w) + b.b * w);
  return `#${[r, g, bl].map((n) => n.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function resolveIslamicColorDefaults(partial) {
  const bg = partial.bg || ISLAMIC_COLOR_DEFAULTS.bg;
  const surface = partial.surface || ISLAMIC_COLOR_DEFAULTS.surface;
  const accent = partial.accent || ISLAMIC_COLOR_DEFAULTS.accent;
  const ornament = partial.ornament || ISLAMIC_COLOR_DEFAULTS.ornament;
  const photo_border = partial.photo_border || ISLAMIC_COLOR_DEFAULTS.photo_border;
  const baseInk = partial.body_title || partial.ink || ISLAMIC_COLOR_DEFAULTS.ink;
  const softInk = mixIslamicHex(baseInk, bg, 0.26);
  const btn_bg = partial.btn_bg || ornament || baseInk;
  const btnBgLum = relativeLuminance(btn_bg);
  const btn_text = partial.btn_text || (btnBgLum > 0.45 ? '#14261E' : '#FBF7EC');

  return {
    bg,
    surface,
    ink: baseInk,
    accent,
    ornament,
    photo_border,
    btn_bg,
    btn_text,
    cover_title: partial.cover_title || baseInk,
    cover_subtitle: partial.cover_subtitle || accent,
    cover_body: partial.cover_body || softInk,
    body_title: partial.body_title || baseInk,
    body_subtitle: partial.body_subtitle || accent,
    body_text: partial.body_text || softInk,
  };
}

export function normalizeIslamicColors(raw, { fallbackToDefaults = true } = {}) {
  const source = parseJsonObject(raw);
  const explicit = {};
  let foundAny = false;

  const legacyInk = source ? sanitizeHex(source.ink, null) : null;
  if (legacyInk) {
    explicit.ink = legacyInk;
    foundAny = true;
  }

  for (const field of VINTAGE_COLOR_FIELDS) {
    const valid = source ? sanitizeHex(source[field.key], null) : null;
    if (valid) {
      explicit[field.key] = valid;
      foundAny = true;
    }
  }

  if (!fallbackToDefaults && !foundAny) return null;
  return resolveIslamicColorDefaults(explicit);
}

export function areIslamicColorsEqual(a, b) {
  const normA = normalizeIslamicColors(a);
  const normB = normalizeIslamicColors(b);
  return VINTAGE_COLOR_FIELDS.every((field) => normA[field.key] === normB[field.key]);
}

export function normalizeIslamicConfig(raw) {
  const source = parseJsonObject(raw) || {};
  const photoMode = source.photo_mode === 'photo' ? 'photo' : 'illustration';
  const illustrationSource = source.illustration_source === 'upload' ? 'upload' : 'mannequin';
  const rawAttire = String(source.attire_style || '').trim().toLowerCase();
  const attireStyle = VALID_ATTIRE_IDS.has(rawAttire) ? rawAttire : ISLAMIC_CONFIG_DEFAULTS.attire_style;
  const attireColor = sanitizeHex(source.attire_color, ISLAMIC_CONFIG_DEFAULTS.attire_color);
  const attireAccent = sanitizeHex(source.attire_accent, ISLAMIC_CONFIG_DEFAULTS.attire_accent);
  const attireHijab = sanitizeHex(source.attire_hijab, ISLAMIC_CONFIG_DEFAULTS.attire_hijab);
  const rawSurah = String(source.surah_preset || '').trim().toLowerCase();
  const surahPreset = VALID_SURAH_IDS.has(rawSurah) ? rawSurah : ISLAMIC_CONFIG_DEFAULTS.surah_preset;

  return {
    photo_mode: photoMode,
    illustration_source: illustrationSource,
    attire_style: attireStyle,
    attire_color: attireColor,
    attire_accent: attireAccent,
    attire_hijab: attireHijab,
    surah_preset: surahPreset,
    custom_surah_name: cleanStr(source.custom_surah_name, 140),
    custom_surah_arabic: cleanStr(source.custom_surah_arabic, 800),
    custom_surah_text: cleanStr(source.custom_surah_text, 1000),
  };
}

export function extractIslamicConfigFromPayload(payload, { fallbackToDefaults = true } = {}) {
  if (!payload || typeof payload !== 'object') {
    return fallbackToDefaults ? { ...ISLAMIC_CONFIG_DEFAULTS } : null;
  }

  const themeObj = parseJsonObject(payload.theme_colors) || {};
  const nestedObj = parseJsonObject(payload.islamic_config) || parseJsonObject(themeObj.islamic) || {};
  const merged = { ...nestedObj };
  let foundAny = Object.keys(nestedObj).length > 0;

  for (const field of ISLAMIC_CONFIG_FORM_FIELDS) {
    if (Object.hasOwn(payload, field.formName) && payload[field.formName] !== undefined) {
      merged[field.key] = payload[field.formName];
      foundAny = true;
    }
  }

  if (!fallbackToDefaults && !foundAny) return null;
  return normalizeIslamicConfig(merged);
}

export function extractIslamicColorsFromPayload(payload, { fallbackToDefaults = false } = {}) {
  if (!payload || typeof payload !== 'object') {
    return fallbackToDefaults ? { ...ISLAMIC_COLOR_DEFAULTS } : null;
  }
  const baseObj = parseJsonObject(payload.theme_colors) || {};
  const merged = {};
  let hasExplicit = false;

  const legacyInk = sanitizeHex(payload.theme_color_ink, null) || sanitizeHex(baseObj.ink, null);
  if (legacyInk) {
    merged.ink = legacyInk;
    hasExplicit = true;
  }

  for (const field of VINTAGE_COLOR_FIELDS) {
    const valid = sanitizeHex(payload[field.formName], null) || sanitizeHex(baseObj[field.key], null);
    if (valid) {
      merged[field.key] = valid;
      hasExplicit = true;
    }
  }

  if (!hasExplicit) {
    return fallbackToDefaults ? { ...ISLAMIC_COLOR_DEFAULTS } : null;
  }
  return resolveIslamicColorDefaults(merged);
}

/**
 * Extracts complete theme_colors JSONB payload for saving in DB/demo store,
 * preserving both Vintage Classic color fields and Sakinah Islami color + islamic settings.
 */
export function extractThemeColorsForPersistence(payload, templateCode = '') {
  if (!payload || typeof payload !== 'object') return null;
  const isIslamic = isIslamicTemplateCode(templateCode);
  const islamicConfig = extractIslamicConfigFromPayload(payload, { fallbackToDefaults: false });

  if (isIslamic || islamicConfig) {
    const colors = extractIslamicColorsFromPayload(payload, { fallbackToDefaults: Boolean(islamicConfig) });
    if (!colors && !islamicConfig) return null;
    return {
      ...(colors || ISLAMIC_COLOR_DEFAULTS),
      ...(islamicConfig ? { islamic: islamicConfig } : {}),
    };
  }

  return null;
}

export function resolveIslamicSurah(rawConfig) {
  const config = normalizeIslamicConfig(rawConfig);
  if (config.surah_preset === 'custom') {
    const fallback = ISLAMIC_SURAH_PRESETS[0];
    return {
      id: 'custom',
      reference: config.custom_surah_name || 'Ayat & Doa Pilihan',
      arabic: config.custom_surah_arabic || '',
      translation: config.custom_surah_text || fallback.translation,
    };
  }
  return ISLAMIC_SURAH_PRESETS.find((item) => item.id === config.surah_preset) || ISLAMIC_SURAH_PRESETS[0];
}

export function buildIslamicCssVars(rawColors) {
  const colors = normalizeIslamicColors(rawColors);
  const bgLum = relativeLuminance(colors.bg);
  const btnBgLum = relativeLuminance(colors.btn_bg);
  const photoBorderLum = relativeLuminance(colors.photo_border);
  const isDarkBg = bgLum < 0.35;

  const accentRgb = hexToRgb(colors.accent, ISLAMIC_COLOR_DEFAULTS.accent);
  const ornamentRgb = hexToRgb(colors.ornament, ISLAMIC_COLOR_DEFAULTS.ornament);
  const inkRgb = hexToRgb(colors.body_title, ISLAMIC_COLOR_DEFAULTS.body_title);
  const surfaceRgb = hexToRgb(colors.surface, ISLAMIC_COLOR_DEFAULTS.surface);
  const bgRgb = hexToRgb(colors.bg, ISLAMIC_COLOR_DEFAULTS.bg);

  const btnHover =
    btnBgLum > 0.45
      ? mixIslamicHex(colors.btn_bg, '#000000', 0.14)
      : mixIslamicHex(colors.btn_bg, '#FFFFFF', 0.14);

  return {
    '--is-bg': colors.bg,
    '--is-bg-rgb': `${bgRgb.r}, ${bgRgb.g}, ${bgRgb.b}`,
    '--is-surface': colors.surface,
    '--is-surface-rgb': `${surfaceRgb.r}, ${surfaceRgb.g}, ${surfaceRgb.b}`,
    '--is-surface-soft': mixIslamicHex(colors.bg, colors.surface, 0.48),
    '--is-ink': colors.body_title,
    '--is-ink-rgb': `${inkRgb.r}, ${inkRgb.g}, ${inkRgb.b}`,
    '--is-ink-soft': colors.body_text,
    '--is-ink-muted': mixIslamicHex(colors.body_text, colors.bg, 0.35),
    '--is-btn-bg': colors.btn_bg,
    '--is-btn-hover': btnHover,
    '--is-btn-text': colors.btn_text,
    '--is-cover-title': colors.cover_title,
    '--is-cover-subtitle': colors.cover_subtitle,
    '--is-cover-body': colors.cover_body,
    '--is-body-title': colors.body_title,
    '--is-body-subtitle': colors.body_subtitle,
    '--is-body-text': colors.body_text,
    '--is-accent': colors.accent,
    '--is-accent-rgb': `${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}`,
    '--is-ornament': colors.ornament,
    '--is-ornament-rgb': `${ornamentRgb.r}, ${ornamentRgb.g}, ${ornamentRgb.b}`,
    '--is-curtain-main': isDarkBg
      ? mixIslamicHex(colors.ornament, '#06120E', 0.55)
      : mixIslamicHex(colors.ornament, '#0B241A', 0.25),
    '--is-curtain-deep': isDarkBg
      ? '#06100C'
      : mixIslamicHex(colors.ornament, '#04120D', 0.58),
    '--is-photo-border': colors.photo_border,
    '--is-photo-outline': photoBorderLum > 0.48 ? 'rgba(21, 50, 38, 0.16)' : 'rgba(255, 255, 255, 0.22)',
    '--is-line': `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, ${isDarkBg ? 0.36 : 0.3})`,
    '--is-line-strong': `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, ${isDarkBg ? 0.58 : 0.5})`,
    '--is-shadow-rgb': isDarkBg ? '0, 0, 0' : '16, 40, 30',
    '--is-input-bg': isDarkBg ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.72)',
    '--is-placeholder-bg': mixIslamicHex(colors.surface, colors.accent, 0.14),
    '--is-footer-logo-filter': isDarkBg ? 'brightness(0) invert(1) opacity(0.84)' : 'none',
  };
}
