import { extractIslamicColorsFromPayload, extractIslamicConfigFromPayload, resolveIslamicSurah } from '../../lib/islamicThemeConfig.js';
import { mediaUrl } from '../../lib/api.js';

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function cleanString(value) {
  if (value === null || value === undefined) return '';
  const text = String(value).trim();
  if (!text || text.toLowerCase() === 'undefined' || text.toLowerCase() === 'null') return '';
  return text;
}

export function formatIndonesianDate(value, { withDay = true } = {}) {
  const raw = cleanString(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '';
  const parsed = new Date(`${raw}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return '';
  const dayPrefix = withDay ? `${DAYS_ID[parsed.getDay()]}, ` : '';
  return `${dayPrefix}${parsed.getDate()} ${MONTHS_ID[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

export function formatTimeRange(start, end) {
  const s = cleanString(start).slice(0, 5);
  if (!s) return '';
  const e = cleanString(end).slice(0, 5);
  const sFmt = s.replace(':', '.');
  if (!e) return `${sFmt} WIB – Selesai`;
  return `${sFmt} – ${e.replace(':', '.')} WIB`;
}

export function isValidMapsUrl(url) {
  const text = cleanString(url);
  if (!text || text === '#') return false;
  return /^https?:\/\//i.test(text);
}

function resolvePhotoCandidate(rawPath, { allowDemo = false } = {}) {
  const clean = cleanString(rawPath);
  if (!clean) return '';
  if (!allowDemo && clean.includes('/assets/images/templates/sakinah-islami/demo-')) {
    return '';
  }
  const resolved = mediaUrl(clean);
  if (!resolved || resolved.includes('placeholder-couple.svg')) return '';
  return resolved;
}

function buildParentLine(father, mother) {
  const f = cleanString(father);
  const m = cleanString(mother);
  if (f && m) return `${f} & ${m}`;
  return f || m || '';
}

function buildChildRelationLabel(role, orderRaw) {
  const base = role === 'groom' ? 'Putra' : 'Putri';
  const order = cleanString(orderRaw);
  if (!order) return `${base} dari`;
  if (/^(putra|putri)/i.test(order)) {
    return /dari$/i.test(order) ? order : `${order} dari`;
  }
  return `${base} ${order} dari`;
}

/**
 * Normalizes real Daymoment invitation payload + media array into safe, display-ready
 * structures with zero hardcoded customer data and graceful empty-field fallbacks.
 */
export function normalizeNoorInvitationData({
  invitation = {},
  media = [],
  guestName = '',
  guestSalutation = '',
  preview = false,
}) {
  const inv = invitation && typeof invitation === 'object' ? invitation : {};
  const mediaList = Array.isArray(media)
    ? media.filter((item) => item && cleanString(item.file_path) && !String(item.file_path).includes('custom-couple'))
    : [];

  const groomNickname = cleanString(inv.groom_nickname) || cleanString(inv.groom_full_name).split(/\s+/)[0] || 'Mempelai Pria';
  const brideNickname = cleanString(inv.bride_nickname) || cleanString(inv.bride_full_name).split(/\s+/)[0] || 'Mempelai Wanita';
  const groomFullName = cleanString(inv.groom_full_name) || groomNickname;
  const brideFullName = cleanString(inv.bride_full_name) || brideNickname;

  const groomParents = buildParentLine(inv.groom_father, inv.groom_mother);
  const brideParents = buildParentLine(inv.bride_father, inv.bride_mother);
  const groomRelation = buildChildRelationLabel('groom', inv.groom_child_order || inv.groom_order);
  const brideRelation = buildChildRelationLabel('bride', inv.bride_child_order || inv.bride_order);

  const config = extractIslamicConfigFromPayload(inv);
  const colors = extractIslamicColorsFromPayload(inv) || extractIslamicColorsFromPayload({ theme_colors: inv.theme_colors?.islamic });
  const photosEnabled = config.photo_mode === 'photo';
  const photo = path => photosEnabled ? resolvePhotoCandidate(path, { allowDemo: preview }) : '';
  const staged = media?.find?.(item => item?.file_path?.includes('custom-couple'));
  const couplePhoto = photo(inv.cover_image) || photo(inv.custom_couple_image) ||
    photo(staged?.file_path) || photo(inv.stage_photo) || photo(mediaList[0]?.file_path);
  const groomPhoto = photo(inv.groom_photo);
  const bridePhoto = photo(inv.bride_photo);

  // The editor uses the three upload slots for custom illustrations.
  const artwork = {};
  if (!photosEnabled && config.illustration_source === 'upload') {
    artwork.couple = resolvePhotoCandidate(inv.cover_image);
    artwork.groom = resolvePhotoCandidate(inv.groom_photo);
    artwork.bride = resolvePhotoCandidate(inv.bride_photo);
  }
  const gallery = photosEnabled
    ? mediaList.map(item => photo(item.file_path)).filter(Boolean).slice(0, Math.max(0, Number(inv.gallery_limit) || 0))
    : [];

  const primaryDateRaw = cleanString(inv.akad_date) || cleanString(inv.reception_date);
  const primaryDateLabel = formatIndonesianDate(primaryDateRaw, { withDay: true }) || 'Tanggal Menyusul';
  const primaryDateShort = formatIndonesianDate(primaryDateRaw, { withDay: false }) || primaryDateLabel;

  const sharedVenueName = cleanString(inv.venue_name);
  const sharedVenueAddress = cleanString(inv.venue_address);
  const sharedMapsUrl = isValidMapsUrl(inv.maps_url) ? cleanString(inv.maps_url) : '';

  const akadDate = cleanString(inv.akad_date) || cleanString(inv.reception_date);
  const receptionDate = cleanString(inv.reception_date) || cleanString(inv.akad_date);

  const hasAkad = Boolean(cleanString(inv.akad_date) || cleanString(inv.akad_start_time));
  const hasReception = Boolean(cleanString(inv.reception_date) || cleanString(inv.reception_start_time));

  const events = [];
  if (hasAkad || !hasReception) {
    events.push({
      id: 'akad',
      label: 'Akad Nikah',
      dateLabel: formatIndonesianDate(akadDate, { withDay: true }) || 'Akan diumumkan',
      timeLabel: formatTimeRange(inv.akad_start_time, inv.akad_end_time) || 'Waktu menyusul',
    });
  }
  if (hasReception) {
    events.push({
      id: 'reception',
      label: 'Resepsi',
      dateLabel: formatIndonesianDate(receptionDate, { withDay: true }) || 'Akan diumumkan',
      timeLabel: formatTimeRange(inv.reception_start_time, inv.reception_end_time) || 'Waktu menyusul',
    });
  }

  const resolvedGuestName = cleanString(guestName) || 'Bapak/Ibu/Saudara/i';
  const resolvedSalutation = cleanString(guestSalutation) || 'Kepada Yth.';

  const musicSrc = Boolean(inv.has_music) && cleanString(inv.music_file)
    ? mediaUrl(cleanString(inv.music_file))
    : '';

  const longNames = (brideNickname.length + groomNickname.length) > 17;

  return {
    brideNickname,
    groomNickname,
    brideFullName,
    groomFullName,
    brideParents,
    groomParents,
    brideRelation,
    groomRelation,
    couplePhoto,
    groomPhoto,
    bridePhoto,
    primaryDateLabel,
    primaryDateShort,
    guestName: resolvedGuestName,
    guestSalutation: resolvedSalutation,
    events,
    gallery, photosEnabled, artwork, config, colors,
    surah: resolveIslamicSurah(config),
    sharedVenueName: sharedVenueName || 'Lokasi Acara',
    sharedVenueAddress: sharedVenueAddress,
    sharedMapsUrl: sharedMapsUrl,
    musicSrc,
    musicTitle: cleanString(inv.music_title) || 'Musik Undangan',
    longNames,
    brideInitial: brideNickname.charAt(0).toUpperCase(),
    groomInitial: groomNickname.charAt(0).toUpperCase(),
  };
}

// Keep the iframe contract independent of editor, guest list and form payloads.
export function buildNoorIntroData(data, coverOnly) {
  const { artwork, photosEnabled } = data;
  return {
    bride: data.brideNickname,
    groom: data.groomNickname,
    // The individual V5 frames use short names. Full names stay in the invitation.
    brideFull: '',
    groomFull: '',
    guest: data.guestName,
    salutation: data.guestSalutation,
    date: data.primaryDateShort,
    eventLabel: data.events[0]?.id === 'reception' ? 'Lokasi resepsi' : 'Lokasi akad',
    venue: data.sharedVenueName,
    address: data.sharedVenueAddress,
    schedule: data.primaryDateLabel,
    mapsUrl: data.sharedMapsUrl,
    photos: photosEnabled ? [data.couplePhoto, data.groomPhoto, data.bridePhoto] : [],
    illustrations: [artwork.couple || '', artwork.groom || '', artwork.bride || ''],
    noPhoto: !photosEnabled,
    coverOnly,
  };
}
