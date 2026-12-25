import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mediaUrl } from '../lib/api.js';
import { buildGuardedPayload, fetchFormToken, HONEYPOT_FIELD, HONEYPOT_INPUT_STYLE } from '../lib/formGuard.js';
import {
  buildIslamicCssVars,
  extractIslamicColorsFromPayload,
  extractIslamicConfigFromPayload,
  resolveIslamicSurah,
} from '../lib/islamicThemeConfig.js';
import { parseVintageStory } from '../lib/vintageStory.js';
import TemplateFooter from '../components/TemplateFooter.jsx';
import IslamicMannequin from './sakinah-islami/IslamicMannequin.jsx';
import IslamicMosqueBackdrop from './sakinah-islami/IslamicMosqueBackdrop.jsx';
import IslamicRiverStory from './sakinah-islami/IslamicRiverStory.jsx';
import IslamicStackedGallery from './sakinah-islami/IslamicStackedGallery.jsx';
import {
  IsCornerFiligree,
  IsEmblem,
  IsRibbonBanner,
  IsStarDivider,
  IsUiIcon,
} from './sakinah-islami/IslamicIcons.jsx';
import {
  AnimatedCourtyardFountain,
  DriftingSkyCloud,
  HangingFanoosLantern,
  IslamicGuestbookEmblem,
  RealFloralCluster,
} from './sakinah-islami/IslamicSwayingBotanicals.jsx';

const ASSET_BASE = '/assets/images/templates/sakinah-islami/';

const MONTHS_UPPER = [
  'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI',
  'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER',
];
const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const DEFAULT_PHOTO_GALLERY = [
  { file_path: `${ASSET_BASE}demo-photo-couple.webp`, caption: 'Dalam Naungan Doa' },
  { file_path: `${ASSET_BASE}demo-photo-bride.webp`, caption: 'Keanggunan Hari Bahagia' },
  { file_path: `${ASSET_BASE}demo-photo-groom.webp`, caption: 'Langkah Menuju Halal' },
  { file_path: `${ASSET_BASE}demo-cover.webp`, caption: 'Pelataran Masjid Suci' },
  { file_path: `${ASSET_BASE}demo-photo-couple.webp`, caption: 'Sakinah Bersama' },
];

const photoSrc = (rawPath, fallback) => (rawPath ? mediaUrl(rawPath) : fallback);

function detectMotionTier() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'full';
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'lite';
  const memory = Number(navigator.deviceMemory || 0);
  const cores = Number(navigator.hardwareConcurrency || 0);
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType || '')) return 'lite';
  if ((memory && memory <= 2) || (cores && cores <= 2)) return 'lite';
  return 'full';
}

function getDateParts(value) {
  const raw = String(value || '').slice(0, 10);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date();
  if (Number.isNaN(parsed.getTime())) {
    return { day: '20', monthUpper: 'DESEMBER', year: '2026', weekday: 'Minggu' };
  }
  return {
    day: String(parsed.getDate()).padStart(2, '0'),
    monthUpper: MONTHS_UPPER[parsed.getMonth()],
    year: String(parsed.getFullYear()),
    weekday: DAYS_ID[parsed.getDay()],
  };
}

function formatEditorialDate(value, withDay = false) {
  const p = getDateParts(value);
  return `${withDay ? `${p.weekday}, ` : ''}${Number(p.day)} ${p.monthUpper} ${p.year}`;
}

function formatTimeRange(start, end) {
  const s = String(start || '').slice(0, 5).replace(':', '.');
  if (!s) return '08.00 - Selesai';
  const e = String(end || '').slice(0, 5).replace(':', '.');
  return e ? `${s} - ${e} WIB` : `${s} - Selesai`;
}

function buildCalendarUrl(live, eventDate, eventTime) {
  const cleanDate = String(eventDate || '').slice(0, 10).replaceAll('-', '') || '20261220';
  const cleanTime = String(eventTime || '09:00').slice(0, 5).replace(':', '') || '0900';
  const title = `Walimatul 'Ursy ${live.bride_nickname || 'Aisyah'} & ${live.groom_nickname || 'Yusuf'}`;
  const location = [live.venue_name, live.venue_address].filter(Boolean).join(', ');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${cleanDate}T${cleanTime}00/${cleanDate}T${cleanTime}00&location=${encodeURIComponent(location)}`;
}

/**
 * SVG Outer Royal Velvet Drapery Curtain (Ordeng Kedua — Ketutup Sebagian Aja, diikat tali tassel emas!)
 */
function OuterPartialDrape({ side = 'left' }) {
  const isRight = side === 'right';
  return (
    <div className={`is-drape-outer is-drape-outer-${side}`} aria-hidden="true">
      <svg
        viewBox="0 0 260 900"
        preserveAspectRatio="none"
        className="is-drape-outer-svg"
        style={isRight ? { transform: 'scaleX(-1)' } : undefined}
      >
        <defs>
          <linearGradient id={`velvet-${side}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--is-curtain-deep)" />
            <stop offset="22%" stopColor="var(--is-curtain-main)" />
            <stop offset="44%" stopColor="var(--is-curtain-deep)" />
            <stop offset="68%" stopColor="var(--is-curtain-main)" />
            <stop offset="88%" stopColor="var(--is-curtain-deep)" />
            <stop offset="100%" stopColor="#091D15" />
          </linearGradient>
          <linearGradient id={`gold-trim-${side}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F5DC93" />
            <stop offset="50%" stopColor="#C89B42" />
            <stop offset="100%" stopColor="#9A7125" />
          </linearGradient>
        </defs>

        {/* Sculpted velvet drape gathered inward at waist (y=520) then flaring softly to floor */}
        <path
          d="M0 0 H245 C235 170 198 355 128 515 C168 655 196 785 212 900 H0 Z"
          fill={`url(#velvet-${side})`}
        />
        {/* Realistic cylindrical velvet cloth fold highlights & shadow pleats */}
        <path d="M36 0 C34 200 28 380 24 515 C30 660 36 790 42 900" stroke="rgba(255,255,255,0.09)" strokeWidth="14" fill="none" />
        <path d="M88 0 C82 190 66 365 54 515 C68 660 80 785 92 900" stroke="rgba(0,0,0,0.24)" strokeWidth="16" fill="none" />
        <path d="M142 0 C134 185 106 365 86 515 C106 660 126 785 144 900" stroke="rgba(255,255,255,0.08)" strokeWidth="12" fill="none" />
        <path d="M196 0 C182 180 148 360 110 515 C138 660 166 785 184 900" stroke="rgba(0,0,0,0.22)" strokeWidth="12" fill="none" />

        {/* Embroidered Golden Trim along inner curved curtain edge */}
        <path
          d="M245 0 C235 170 198 355 128 515 C168 655 196 785 212 900"
          fill="none"
          stroke={`url(#gold-trim-${side})`}
          strokeWidth="6"
        />
        <path
          d="M235 0 C225 170 188 355 119 515 C158 655 186 785 202 900"
          fill="none"
          stroke="#F7E2A4"
          strokeOpacity="0.55"
          strokeWidth="1.6"
          strokeDasharray="6 5"
        />

        {/* Braided Golden Rope Tieback & Hanging Silk Tassel at waist cinch (y=515) */}
        <path
          d="M0 492 Q68 532 134 514"
          fill="none"
          stroke={`url(#gold-trim-${side})`}
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M0 500 Q68 540 132 522"
          fill="none"
          stroke="#FFF1BE"
          strokeOpacity="0.65"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        {/* Golden Tieback Rosette & Tassel */}
        <g transform="translate(114 522)">
          <circle cx="0" cy="0" r="10" fill="#E6BE68" stroke="#8C641E" strokeWidth="2" />
          <line x1="0" y1="10" x2="0" y2="38" stroke="#E6BE68" strokeWidth="3" />
          <ellipse cx="0" cy="43" rx="7" ry="6" fill="#D4A64A" stroke="#8C641E" strokeWidth="1.5" />
          <path d="M-7 46 L-12 88 H12 L7 46 Z" fill={`url(#gold-trim-${side})`} />
          <line x1="-4" y1="48" x2="-6" y2="86" stroke="#8C641E" strokeWidth="1.1" opacity="0.6" />
          <line x1="0" y1="48" x2="0" y2="86" stroke="#8C641E" strokeWidth="1.1" opacity="0.6" />
          <line x1="4" y1="48" x2="6" y2="86" stroke="#8C641E" strokeWidth="1.1" opacity="0.6" />
        </g>
      </svg>
    </div>
  );
}

const IsCountdownLedger = React.memo(function IsCountdownLedger({ eventDate, eventTime, active }) {
  const ledgerRef = useRef(null);
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');
  const [docHidden, setDocHidden] = useState(() => (typeof document !== 'undefined' ? document.hidden : false));
  const [clock, setClock] = useState(() => Date.now());

  useEffect(() => {
    const node = ledgerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: '200px 0px' },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      const hidden = document.hidden;
      setDocHidden(hidden);
      if (!hidden) setClock(Date.now());
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (!active || !inView || docHidden) return undefined;
    setClock(Date.now());
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active, inView, docHidden]);

  const countdown = useMemo(() => {
    const target = new Date(`${String(eventDate).slice(0, 10)}T${eventTime}:00+07:00`).getTime();
    const diff = Number.isNaN(target) ? 0 : Math.max(0, target - clock);
    return [
      { value: Math.floor(diff / 86400000), label: 'Hari' },
      { value: Math.floor((diff / 3600000) % 24), label: 'Jam' },
      { value: Math.floor((diff / 60000) % 60), label: 'Menit' },
      { value: Math.floor((diff / 1000) % 60), label: 'Detik' },
    ];
  }, [eventDate, eventTime, clock]);

  return (
    <div ref={ledgerRef} className="is-countdown-ledger is-bidir-item" aria-label="Hitung mundur acara">
      {countdown.map((item) => (
        <div className="is-countdown-cell" key={item.label}>
          <strong>{String(item.value).padStart(2, '0')}</strong>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
});

const IsRsvpForm = React.memo(function IsRsvpForm({ slug, initialGuestName, preview, formToken, onFormTokenChange }) {
  const [guestNameInput, setGuestNameInput] = useState(
    initialGuestName && initialGuestName !== 'Bapak/Ibu/Saudara/i' ? initialGuestName : '',
  );
  const [attendanceStatus, setAttendanceStatus] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submittingRsvp, setSubmittingRsvp] = useState(false);
  const [rsvpFeedback, setRsvpFeedback] = useState({ text: '', isError: false });

  const handleRsvpSubmit = async (e) => {
    e.preventDefault();
    if (preview) {
      setRsvpFeedback({ text: 'Mode preview — form tidak mengirim data.', isError: false });
      return;
    }
    const cleanGuest = guestNameInput.trim();
    const cleanMsg = messageInput.trim();
    if (!cleanGuest || !attendanceStatus || !cleanMsg) {
      setRsvpFeedback({ text: 'Lengkapi nama, konfirmasi kehadiran, dan doa restu Anda.', isError: true });
      return;
    }
    setSubmittingRsvp(true);
    setRsvpFeedback({ text: '', isError: false });
    try {
      let activeToken = String(formToken || '').trim();
      if (!activeToken && slug) {
        activeToken = await fetchFormToken('greeting', slug);
        onFormTokenChange?.(activeToken);
      }
      const payload = buildGuardedPayload(
        {
          slug,
          guest_name: cleanGuest,
          attendance_status: attendanceStatus,
          message: cleanMsg,
        },
        { formToken: activeToken, honeypotValue: honeypot },
      );
      const response = await fetch('/api/greetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (result?.next_form_token) {
        onFormTokenChange?.(result.next_form_token);
      }
      if (!response.ok || !result.ok) {
        throw new Error(result.message || 'Ucapan gagal dikirim.');
      }
      setMessageInput('');
      setHoneypot('');
      setRsvpFeedback({
        text: result.message || 'Jazakumullahu khairan, doa & konfirmasi Anda telah tersimpan.',
        isError: false,
      });
      if (result.greeting) {
        window.dispatchEvent(new CustomEvent('daymoment:greeting-sent', { detail: { greeting: result.greeting } }));
      }
    } catch (error) {
      setRsvpFeedback({ text: error.message || 'Terjadi kesalahan saat mengirim ucapan.', isError: true });
    } finally {
      setSubmittingRsvp(false);
    }
  };

  return (
    <>
      {preview && <p className="preview-form-badge">Mode preview — form tidak mengirim data</p>}
      <form className="is-rsvp-form" onSubmit={handleRsvpSubmit}>
        <input
          type="text"
          name={HONEYPOT_FIELD}
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          style={HONEYPOT_INPUT_STYLE}
        />
        <label className="is-underlined-field">
          <span className="is-field-label">Nama Tamu</span>
          <input
            name="guest_name"
            maxLength={120}
            required
            value={guestNameInput}
            onChange={(e) => setGuestNameInput(e.target.value)}
            placeholder="Tuliskan nama Anda"
          />
        </label>

        <div>
          <span className="is-field-label">Konfirmasi Kehadiran</span>
          <div className="is-rsvp-pills">
            {[
              ['attending', 'InsyaAllah Hadir'],
              ['not_attending', 'Berhalangan'],
              ['unsure', 'Masih Ragu'],
            ].map(([value, label]) => {
              const active = attendanceStatus === value;
              return (
                <button
                  key={value}
                  type="button"
                  className={`is-rsvp-choice${active ? ' is-selected' : ''}`}
                  onClick={() => setAttendanceStatus(value)}
                  aria-pressed={active}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="is-wish-message" className="is-field-label">
            Ucapan &amp; Doa Restu
          </label>
          <textarea
            id="is-wish-message"
            name="message"
            className="is-textarea"
            maxLength={500}
            required
            value={messageInput}
            onChange={(e) => setMessageInput(e.target.value)}
            placeholder="Tuliskan doa sakinah, mawaddah, warahmah untuk kedua mempelai..."
          />
          <div className="is-char-counter">{messageInput.length}/500</div>
        </div>

        <button
          type="submit"
          className="is-btn-pill"
          style={{ alignSelf: 'center', marginTop: '4px' }}
          disabled={submittingRsvp}
        >
          {submittingRsvp ? 'Mengirim...' : 'Kirim Doa & Ucapan'}
        </button>

        {rsvpFeedback.text && (
          <p className={`is-form-feedback${rsvpFeedback.isError ? ' is-error' : ''}`} role="status">
            {rsvpFeedback.text}
          </p>
        )}
      </form>
    </>
  );
});

export default function SakinahIslamiTemplate({
  invitation: initialInvitation = {},
  media = [],
  giftAccounts = [],
  greetings = [],
  guestName = 'Bapak/Ibu/Saudara/i',
  guestSalutation = 'Kepada Yth.',
  preview = false,
  formToken = '',
  onFormTokenChange,
}) {
  const [live, setLive] = useState(initialInvitation);
  useEffect(() => {
    setLive(initialInvitation);
  }, [initialInvitation]);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'invitation:update' && event.data?.data) {
        setLive((prev) => ({ ...prev, ...event.data.data }));
      }
    };
    window.addEventListener('message', onMessage);
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'invitation:ready' }, window.location.origin);
    }
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const [motionTier] = useState(detectMotionTier);
  const [coverEntered, setCoverEntered] = useState(() =>
    typeof document !== 'undefined' && document.body.classList.contains('is-cover-only'),
  );
  // 'closed' -> 'opening' (Ordeng 2 opens first, then Ordeng 1 parts) -> 'open'
  const [openingPhase, setOpeningPhase] = useState('closed');
  // Sequential Section 1 choreography: 0=hidden, 1=mosque builds bottom-up, 2=4-corner flowers bloom, 3=frame appears, 4=names appear & scroll unlocks
  const [heroStep, setHeroStep] = useState(0);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const [shareCopied, setShareCopied] = useState(false);

  const audioRef = useRef(null);
  const rootRef = useRef(null);
  const timersRef = useRef([]);
  const touchStartX = useRef(0);

  const isOpened = openingPhase !== 'closed';
  const isSettledOpen = openingPhase === 'open';
  const scrollUnlocked = heroStep >= 4 || isSettledOpen;

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  useEffect(() => {
    if (document.body.classList.contains('is-cover-only')) {
      setCoverEntered(true);
      return undefined;
    }
    let active = true;
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (active) setCoverEntered(true);
      });
    });

    // Pre-decode Hero assets while user admires Cover so opening has ZERO decode hitch
    const warm = window.setTimeout(() => {
      if (typeof Image === 'undefined') return;
      [
        'mosque-palace-painted.webp',
        'wc-sky-cloud.webp',
        'fountain-moorish-animated.webp',
        'wc-blush-cabbage-corner.webp',
        'demo-photo-couple.webp',
      ].forEach((file) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = `${ASSET_BASE}${file}`;
        img.decode?.().catch(() => {});
      });
    }, 220);

    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(warm);
    };
  }, []);

  // Lock body scroll until cover curtains open & hero sequence finishes
  useEffect(() => {
    const isCoverOnly = document.body.classList.contains('is-cover-only');
    if (isCoverOnly || scrollUnlocked) {
      document.body.style.overflow = '';
      return undefined;
    }
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [scrollUnlocked]);

  useEffect(
    () => () => {
      clearTimers();
      document.body.style.overflow = '';
    },
    [],
  );

  // Extract Islamic config & dynamic colors
  const islamicConfig = useMemo(() => extractIslamicConfigFromPayload(live), [live]);
  const activeSurah = useMemo(() => resolveIslamicSurah(islamicConfig), [islamicConfig]);
  const themeVars = useMemo(
    () => buildIslamicCssVars(extractIslamicColorsFromPayload(live)),
    [live],
  );

  const isNoPhotoMode = islamicConfig.photo_mode === 'illustration';
  const useCustomUploadInNoPhoto = isNoPhotoMode && islamicConfig.illustration_source === 'upload';

  const bride = live.bride_nickname || 'Aisyah';
  const groom = live.groom_nickname || 'Yusuf';
  const brideFull = live.bride_full_name || 'Aisyah Zahra, S.Ars.';
  const groomFull = live.groom_full_name || 'Muhammad Yusuf Al-Fatih, S.T.';
  const eventDate = live.reception_date || live.akad_date || '2026-12-20';
  const akadDate = live.akad_date || eventDate;
  const eventTime = String(live.akad_start_time || live.reception_start_time || '09:00').slice(0, 5);
  const dateParts = useMemo(() => getDateParts(eventDate), [eventDate]);

  const limit = Math.max(1, Number(live.gallery_limit) || 5);
  const customMedia = useMemo(
    () => media.filter((item) => !item?.file_path?.includes('custom-couple')).slice(0, limit),
    [media, limit],
  );

  const galleryPhotos = useMemo(() => {
    if (customMedia.length) {
      return customMedia.map((item, idx) => ({
        src: mediaUrl(item.file_path),
        title: `Foto · ${String(idx + 1).padStart(2, '0')}`,
        caption: `${bride} & ${groom} — Momen Penuh Berkah`,
      }));
    }
    return DEFAULT_PHOTO_GALLERY.slice(0, limit).map((item, idx) => ({
      src: item.file_path,
      title: `Foto · ${String(idx + 1).padStart(2, '0')}`,
      caption: item.caption,
    }));
  }, [customMedia, limit, bride, groom]);

  const hasUploadedCover = Boolean(live.cover_image && !String(live.cover_image).includes('/sakinah-islami/demo-'));
  const hasUploadedBride = Boolean(live.bride_photo && !String(live.bride_photo).includes('/sakinah-islami/demo-'));
  const hasUploadedGroom = Boolean(live.groom_photo && !String(live.groom_photo).includes('/sakinah-islami/demo-'));

  const coverPhotoUrl = photoSrc(live.cover_image, `${ASSET_BASE}demo-photo-couple.webp`);
  const bridePhotoUrl = photoSrc(live.bride_photo, `${ASSET_BASE}demo-photo-bride.webp`);
  const groomPhotoUrl = photoSrc(live.groom_photo, `${ASSET_BASE}demo-photo-groom.webp`);

  const showMannequinForCover = isNoPhotoMode && (!useCustomUploadInNoPhoto || !hasUploadedCover);
  const showMannequinForBride = isNoPhotoMode && (!useCustomUploadInNoPhoto || !hasUploadedBride);
  const showMannequinForGroom = isNoPhotoMode && (!useCustomUploadInNoPhoto || !hasUploadedGroom);

  const storyStops = useMemo(
    () => parseVintageStory(live.love_story, { fallbackToDefaults: true, enforceWordCap: true }),
    [live.love_story],
  );
  const calendarUrl = useMemo(() => buildCalendarUrl(live, eventDate, eventTime), [live, eventDate, eventTime]);
  const cleanInstagram = String(live.instagram || '').replace(/^@/, '').trim();
  const activeAccountList = giftAccounts || [];

  // Viewport-gated swaying observer (pauses off-screen swaying florals for 0% wasted GPU!)
  useEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl) return undefined;
    const zones = Array.from(rootEl.querySelectorAll('.is-sway-zone'));
    if (!zones.length) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      zones.forEach((z) => z.classList.add('is-inview'));
      return undefined;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle('is-inview', entry.isIntersecting);
        });
      },
      { rootMargin: '140px 0px 140px 0px', threshold: 0.01 },
    );
    zones.forEach((z) => obs.observe(z));
    return () => obs.disconnect();
  }, [isOpened, live.has_gift, live.has_wishes]);

  /**
   * BIDIRECTIONAL SCROLL ENTER & EXIT ANIMATION ENGINE (Section 2 -> Closing)
   * Animates elements IN when entering viewport (whether scrolling DOWN or UP!)
   * and animates them OUT cleanly (`is-above` / `is-below`) when leaving viewport!
   */
  useEffect(() => {
    if (!isOpened) return undefined;
    const rootEl = rootRef.current;
    if (!rootEl) return undefined;
    const items = Array.from(rootEl.querySelectorAll('.is-bidir-section, .is-bidir-item'));
    if (!items.length) return undefined;

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || typeof IntersectionObserver === 'undefined') {
      items.forEach((el) => el.classList.add('is-active'));
      return undefined;
    }

    // Assign silky staggered cascade delays per section so elements glide in like fluid cinema
    const sections = Array.from(rootEl.querySelectorAll('.is-bidir-section'));
    sections.forEach((sec) => {
      const children = Array.from(sec.querySelectorAll('.is-bidir-item'));
      children.forEach((child, idx) => {
        if (!child.classList.contains('is-river-card')) {
          child.style.setProperty('--is-stagger', `${Math.min(idx, 4) * 85}ms`);
        }
      });
    });

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target;
          if (entry.isIntersecting) {
            el.classList.add('is-active');
            el.classList.remove('is-above', 'is-below');
          } else {
            el.classList.remove('is-active');
            if (entry.boundingClientRect.top < 0) {
              el.classList.add('is-above');
              el.classList.remove('is-below');
            } else {
              el.classList.add('is-below');
              el.classList.remove('is-above');
            }
          }
        });
      },
      {
        threshold: 0.06,
        rootMargin: '-4% 0px -6% 0px',
      },
    );

    items.forEach((el) => {
      el.classList.add('is-below');
      obs.observe(el);
    });

    return () => obs.disconnect();
  }, [isOpened, storyStops.length, galleryPhotos.length, live.has_gift, live.has_wishes]);

  useEffect(() => {
    if (!lightbox) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightbox(null);
      else if (e.key === 'ArrowRight' && lightbox.items.length > 1) {
        setLightbox((prev) => (prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null));
      } else if (e.key === 'ArrowLeft' && lightbox.items.length > 1) {
        setLightbox((prev) => (prev ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length } : null));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightbox]);

  const startMusicPlayback = () => {
    const audio = audioRef.current;
    if (!audio || !live.has_music || !live.music_file) return;
    if (audio.error || audio.networkState === 0) {
      try { audio.load(); } catch {}
    }
    audio.play().then(() => setMusicPlaying(true)).catch(() => {});
  };

  /**
   * EXACT OPENING CHOREOGRAPHY REQUESTED BY USER:
   * 1. Ordeng Kedua (partial outer emerald drapes) opens wide FIRST (80ms)
   * 2. Ordeng Pertama (full-closed inner silk damask curtains) opens wide SECOND (400ms)
   * 3. Section 1 Step 1 (960ms): Mosque builds from bottom to top!
   * 4. Section 1 Step 2 (1650ms): Real lush flowers bloom from all 4 corners/angles!
   * 5. Section 1 Step 3 (2180ms): Ornate Mihrab Arch Frame appears!
   * 6. Section 1 Step 4 (2680ms): Couple Names & Salam appear, unlocking scroll!
   */
  const handleOpenInvitation = () => {
    if (openingPhase !== 'closed') return;
    window.scrollTo(0, 0);
    setOpeningPhase('opening');
    startMusicPlayback();

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setHeroStep(4);
      setOpeningPhase('open');
      return;
    }

    const schedule = (fn, ms) => {
      const id = window.setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    // Silky overlapping cinema choreography:
    // Curtains glide apart -> Sky Clouds & Mosque build bottom-to-top -> Twin Fountains & Garden Roses bloom -> Frame & Cascading Names glide in!
    schedule(() => setHeroStep(1), 1120);  // 1. Awan melayang masuk & Masjid membangun bertahap dari bawah ke atas
    schedule(() => setOpeningPhase('open'), 1560); // Curtains completely off-stage & hidden
    schedule(() => setHeroStep(2), 3080);  // 2. Air mancur kiri-kanan & bunga taman bawah bermekaran halus
    schedule(() => setHeroStep(3), 3620);  // 3. Bingkai persegi panjang mempelai melayang masuk
    schedule(() => setHeroStep(4), 4120);  // 4. Salam, nama mempelai & tanggal muncul bertingkat, scroll terbuka
  };

  const toggleMusic = () => {
    if (!audioRef.current) return;
    if (musicPlaying) {
      audioRef.current.pause();
      setMusicPlaying(false);
    } else {
      startMusicPlayback();
    }
  };

  const openSinglePhoto = (src, title, caption) => {
    setLightbox({ items: [{ src, title, caption }], index: 0 });
  };

  const openGalleryLightbox = useCallback(
    (index) => {
      if (!galleryPhotos.length) return;
      setLightbox({
        items: galleryPhotos,
        index: Math.max(0, Math.min(index, galleryPhotos.length - 1)),
      });
    },
    [galleryPhotos],
  );

  const handleCopyAccount = (key, accNumber) => {
    const clean = String(accNumber || '').replace(/\s+/g, '');
    if (!clean) return;
    const markCopied = () => {
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(clean).then(markCopied).catch(() => window.prompt('Salin nomor rekening:', clean));
    } else {
      window.prompt('Salin nomor rekening:', clean);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/${live.slug || ''}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Undangan Pernikahan ${bride} & ${groom}`,
          text: `Assalamu'alaikum Wr. Wb. Dengan memohon rahmat dan ridho Allah SWT, kami mengundang Anda pada hari bahagia ${bride} & ${groom}.`,
          url,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2000);
      }
    } catch (error) {
      if (error?.name !== 'AbortError') window.prompt('Salin tautan undangan:', url);
    }
  };

  const renderFramedVisual = (slot, fallbackSrc, title, caption, eager = false) => {
    const useMannequin =
      slot === 'bride'
        ? showMannequinForBride
        : slot === 'groom'
        ? showMannequinForGroom
        : showMannequinForCover;

    if (useMannequin) {
      return (
        <IslamicMannequin
          variant={slot === 'bride' ? 'bride' : slot === 'groom' ? 'groom' : 'couple'}
          attireStyle={islamicConfig.attire_style}
          attireColor={islamicConfig.attire_color}
          attireAccent={islamicConfig.attire_accent}
          attireHijab={islamicConfig.attire_hijab}
        />
      );
    }

    return (
      <img
        src={fallbackSrc}
        alt={title}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'auto'}
        decoding="async"
        onClick={() => openSinglePhoto(fallbackSrc, title, caption)}
      />
    );
  };

  const rootClasses = [
    'invitation-page sakinah-islami',
    openingPhase === 'opening' ? 'is-opening' : '',
    isSettledOpen ? 'invitation-open' : '',
    `is-hero-step-${heroStep}`,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={rootRef}
      className={rootClasses}
      style={themeVars}
      data-template-root
      data-is-motion={motionTier}
      data-is-photo-mode={islamicConfig.photo_mode}
      data-slug={live.slug || ''}
    >
      {/* ==================================================================== */}
      {/* 2-LAYER ROYAL CURTAIN COVER                                          */}
      {/* - Ordeng Pertama (Inner): KETUTUP SEMUA menutup penuh layar          */}
      {/* - Ordeng Kedua (Outer): KETUTUP SEBAGIAN diikat tali emas kiri-kanan */}
      {/* ==================================================================== */}
      <section
        className={`opening-cover is-opening-cover is-sway-zone is-inview${coverEntered ? ' is-cover-entered' : ''}`}
        aria-label="Cover undangan"
      >
        {/* LAYER 1: ORDENG PERTAMA (KETUTUP SEMUA — 2 panel rapat menutup penuh) */}
        <div className="is-curtain-inner-wrap" aria-hidden="true">
          <div className="is-curtain-inner is-curtain-inner-left">
            <div className="is-curtain-damask" />
            <div className="is-curtain-pleats" />
            <div className="is-curtain-center-brocade" />
          </div>
          <div className="is-curtain-inner is-curtain-inner-right">
            <div className="is-curtain-damask" />
            <div className="is-curtain-pleats" />
            <div className="is-curtain-center-brocade" />
          </div>
        </div>

        {/* LAYER 2: ORDENG KEDUA (KETUTUP SEBAGIAN AJA di sisi kiri & kanan + Lentera & Bunga Sudut Halus) */}
        <div className="is-curtain-outer-wrap" aria-hidden="true">
          <div className="is-curtain-pelmet">
            <HangingFanoosLantern side="left" className="is-cover-fanoos-l" />
            <HangingFanoosLantern side="right" className="is-cover-fanoos-r" />
          </div>

          <OuterPartialDrape side="left" />
          <OuterPartialDrape side="right" />

          {/* Original custom-crafted English Cabbage Roses at bottom outer corners */}
          <RealFloralCluster
            variant="hero-corner"
            side="left"
            sway="breeze"
            className="is-cover-corner-floral-bl"
          />
          <RealFloralCluster
            variant="hero-corner"
            side="right"
            sway="breeze-alt"
            className="is-cover-corner-floral-br"
          />
        </div>

        {/* CENTER RECTANGULAR COVER PLAQUE WITH CLEAN BORDER-RADIUS */}
        <div className="is-cover-center-stage" data-cover-content>
          <div className="is-cover-mihrab-plaque">
            <IsCornerFiligree position="tl" />
            <IsCornerFiligree position="tr" />
            <IsCornerFiligree position="bl" />
            <IsCornerFiligree position="br" />

            <p className="is-cover-bismillah is-enter" dir="rtl" lang="ar" style={{ '--is-d': '80ms' }}>
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </p>

            <span className="is-cover-kicker is-enter" style={{ '--is-d': '140ms' }}>
              Walimatul &lsquo;Ursy
            </span>

            {/* Clean Rectangular Portrait Frame with Rounded Border-Radius */}
            <div className="is-cover-portrait-wrap is-enter" style={{ '--is-d': '200ms' }}>
              <div className="is-cover-portrait-arch">
                {renderFramedVisual('couple', coverPhotoUrl, `${bride} & ${groom}`, formatEditorialDate(eventDate), true)}
              </div>
            </div>

            <h1 className="is-cover-names is-enter" style={{ '--is-d': '290ms' }}>
              <span data-live="bride_nickname">{bride}</span>
              <i>&amp;</i>
              <span data-live="groom_nickname">{groom}</span>
            </h1>

            <time className="is-cover-date is-enter" style={{ '--is-d': '360ms' }} data-date-field="reception_date">
              {formatEditorialDate(eventDate)}
            </time>

            <div className="is-cover-guest-box is-enter" style={{ '--is-d': '430ms' }}>
              <small>{guestSalutation || 'Kepada Yth.'}</small>
              <strong>{guestName || 'Bapak/Ibu/Saudara/i'}</strong>
            </div>

            <div className="is-enter" style={{ '--is-d': '500ms' }}>
              <button
                type="button"
                className="open-invitation is-open-btn"
                data-open-invitation
                onClick={handleOpenInvitation}
              >
                <IsUiIcon name="envelope" size={16} />
                <span>Buka Undangan</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* MAIN ISLAMIC PALACE SANCTUARY BODY                                   */}
      {/* ==================================================================== */}
      <main className="invitation-content is-content" aria-hidden={!isOpened}>
        {/* Rich Ornate Islamic Arabesque & Moroccan Zellige Background Layer */}
        <div className="is-islamic-wallpaper" aria-hidden="true" />
        <div className="is-islamic-arch-halo" aria-hidden="true" />

        {/* ================================================================== */}
        {/* SECTION 1: FULL-STAGE MOSQUE BACKGROUND + RECTANGULAR HERO CARD    */}
        {/* Step 1: Latar Belakang Masjid Agung membangun dari bawah ke atas   */}
        {/* Step 2: Bunga custom mekar di 4 sudut luar layar                   */}
        {/* Step 3: Bingkai persegi panjang (border-radius) muncul di depan    */}
        {/* Step 4: Salam, Nama Mempelai & Tanggal muncul rapi                 */}
        {/* ================================================================== */}
        <section className="is-hero-stage is-sway-zone is-inview" aria-label="Pembuka undangan">
          {/* STEP 1: Full-Bleed Scenic Mosque Architectural Background! */}
          <IslamicMosqueBackdrop />

          {/* STEP 1B: Drifting Painterly Watercolor Sky Clouds at Top-Left & Top-Right (replaces top corner flowers!) */}
          <div className="is-hero-sky-clouds" aria-hidden="true">
            <DriftingSkyCloud side="left" depth="far" className="is-hero-cloud-tl-far" />
            <DriftingSkyCloud side="right" depth="far" className="is-hero-cloud-tr-far" />
            <DriftingSkyCloud side="left" depth="near" className="is-hero-cloud-tl" />
            <DriftingSkyCloud side="right" depth="near" className="is-hero-cloud-tr" />
          </div>

          {/* STEP 2: Left & Right Courtyard Pedestal Fountains ("Air Mancur Buletan Pake Gagang") + Bottom Garden Florals */}
          <div className="is-hero-florals-4corners" aria-hidden="true">
            <AnimatedCourtyardFountain side="left" eager className="is-hero-fountain-l" />
            <AnimatedCourtyardFountain side="right" eager className="is-hero-fountain-r" />
            <RealFloralCluster
              variant="hero-corner"
              side="left"
              sway="breeze-alt"
              eager
              className="is-hero-floral-bl"
            />
            <RealFloralCluster
              variant="hero-corner"
              side="right"
              sway="breeze"
              eager
              className="is-hero-floral-br"
            />
          </div>

          <div className="is-hero-inner">
            {/* STEP 3: Clean Rectangular Card with Border-Radius sitting over the Mosque Background */}
            <div className="is-hero-frame-reveal">
              <div className="is-hero-mihrab-frame">
                <IsCornerFiligree position="tl" />
                <IsCornerFiligree position="tr" />
                <IsCornerFiligree position="bl" />
                <IsCornerFiligree position="br" />

                <div className="is-hero-mihrab-window">
                  {renderFramedVisual('couple', coverPhotoUrl, `${bride} & ${groom}`, formatEditorialDate(eventDate, true), true)}
                </div>

                {/* STEP 4: Couple Names, Salam & Date cascading upward line-by-line */}
                <div className="is-hero-names-reveal">
                  <p className="is-arabic-salam is-hero-cascade" dir="rtl" lang="ar" style={{ '--is-hd': '0ms' }}>
                    السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
                  </p>
                  <span className="is-hero-eyebrow is-hero-cascade" style={{ '--is-hd': '90ms' }}>
                    The Wedding Of
                  </span>
                  <h2 className="is-hero-couple-names is-hero-cascade" style={{ '--is-hd': '180ms' }}>
                    <span data-live="bride_nickname">{bride}</span>
                    <i>&amp;</i>
                    <span data-live="groom_nickname">{groom}</span>
                  </h2>
                  <div className="is-hero-cascade" style={{ '--is-hd': '265ms' }}>
                    <IsStarDivider variant="crescent" className="is-hero-divider" />
                  </div>
                  <time className="is-hero-date is-hero-cascade" data-date-field="reception_date" style={{ '--is-hd': '340ms' }}>
                    {formatEditorialDate(eventDate, true)}
                  </time>
                </div>
              </div>
            </div>

            <div className="is-hero-scroll-cue" aria-hidden="true">
              <span>Gulir ke Bawah</span>
              <i>↓</i>
            </div>
          </div>
        </section>

        <div className="is-column">
          {/* ================================================================ */}
          {/* SECTION 2: KALAM ILAHI (SURAH & AYAT AL-QUR'AN)                  */}
          {/* Distinct Custom Floral: Imperial Peonies & Olive Branches        */}
          {/* ================================================================ */}
          <section className="is-section-block is-bidir-section is-sway-zone">
            <div className="is-floral-crest-band is-bidir-item" aria-hidden="true">
              <RealFloralCluster
                variant="surah-peony"
                side="center"
                sway="breeze"
                className="is-crest-spray"
              />
            </div>

            <div className="is-mihrab-dome-card is-surah-card is-bidir-item">
              <IsCornerFiligree position="tl" />
              <IsCornerFiligree position="tr" />
              <IsCornerFiligree position="bl" />
              <IsCornerFiligree position="br" />
              <span className="is-surah-badge">Kalam Ilahi</span>
              {activeSurah.arabic && (
                <p className="is-surah-arabic" dir="rtl" lang="ar">
                  {activeSurah.arabic}
                </p>
              )}
              <IsStarDivider variant="crescent" className="is-surah-divider" />
              <blockquote className="is-surah-translation">
                &ldquo;{activeSurah.translation}&rdquo;
              </blockquote>
              <cite className="is-surah-ref">{activeSurah.reference}</cite>
            </div>
          </section>

          {/* ================================================================ */}
          {/* SECTION 3: MEMPELAI (BRIDE & GROOM)                              */}
          {/* Distinct Custom Floral: Velvet Magnolias & Ottoman Camellias     */}
          {/* ================================================================ */}
          <section className="is-section-block is-couple is-bidir-section is-sway-zone">
            <div className="is-floral-crest-band is-bidir-item" aria-hidden="true">
              <RealFloralCluster
                variant="couple-magnolia"
                side="center"
                sway="breeze"
                className="is-crest-spray"
              />
            </div>

            <div className="is-section-header is-bidir-item">
              <IsStarDivider variant="crescent" />
              <span className="is-section-eyebrow">Dengan Memohon Ridho Allah SWT</span>
              <h2 className="is-section-title">Kedua Mempelai</h2>
              <p className="is-section-lead">
                Maha Suci Allah yang telah menciptakan makhluk-Nya berpasang-pasangan. Ya Allah, perkenankanlah kami merangkai kasih sayang dalam ikatan suci pernikahan:
              </p>
            </div>

            <div className="is-couple-showcase">
              <article className="is-person-mihrab-card is-bidir-item is-from-left">
                <div className="is-person-arch-wrap">
                  <div className="is-arch-portrait">
                    <div className="is-arch-photo-clip">
                      {renderFramedVisual(
                        'bride',
                        bridePhotoUrl,
                        brideFull,
                        `Putri dari ${live.bride_father || 'Bpk. H. Abdullah'} & ${live.bride_mother || 'Ibu Hj. Siti Aminah'}`,
                      )}
                    </div>
                  </div>
                  <RealFloralCluster
                    variant="couple-mini"
                    side="center"
                    sway="bloom"
                    className="is-person-floral-pedestal"
                  />
                </div>
                <span className="is-person-role">Mempelai Wanita</span>
                <h3 className="is-person-name" data-live="bride_full_name">
                  {brideFull}
                </h3>
                <p className="is-person-parents">
                  Putri tercinta dari <span data-live="bride_father">{live.bride_father || 'Bpk. H. Abdullah'}</span>
                  <br />
                  &amp; <span data-live="bride_mother">{live.bride_mother || 'Ibu Hj. Siti Aminah'}</span>
                </p>
              </article>

              <div className="is-couple-connector is-bidir-item">
                <span className="is-connector-line" aria-hidden="true" />
                <div className="is-connector-badge">
                  <IsEmblem name="rings" className="is-connector-rings" />
                </div>
                <span className="is-connector-line" aria-hidden="true" />
              </div>

              <article className="is-person-mihrab-card is-bidir-item is-from-right">
                <div className="is-person-arch-wrap">
                  <div className="is-arch-portrait">
                    <div className="is-arch-photo-clip">
                      {renderFramedVisual(
                        'groom',
                        groomPhotoUrl,
                        groomFull,
                        `Putra dari ${live.groom_father || 'Bpk. H. Ibrahim'} & ${live.groom_mother || 'Ibu Hj. Khadijah'}`,
                      )}
                    </div>
                  </div>
                  <RealFloralCluster
                    variant="couple-mini"
                    side="center"
                    sway="bloom"
                    className="is-person-floral-pedestal"
                  />
                </div>
                <span className="is-person-role">Mempelai Pria</span>
                <h3 className="is-person-name" data-live="groom_full_name">
                  {groomFull}
                </h3>
                <p className="is-person-parents">
                  Putra tercinta dari <span data-live="groom_father">{live.groom_father || 'Bpk. H. Ibrahim'}</span>
                  <br />
                  &amp; <span data-live="groom_mother">{live.groom_mother || 'Ibu Hj. Khadijah'}</span>
                </p>
              </article>
            </div>
          </section>

          {/* ================================================================ */}
          {/* SECTION 4: KISAH PERJALANAN KAMI                                 */}
          {/* Winding River + Garden Bridges + Bidirectional Sailing Boat!     */}
          {/* ================================================================ */}
          <section className="is-section-block is-story is-bidir-section is-sway-zone">
            <div className="is-section-header is-bidir-item">
              <IsEmblem name="dove" className="is-section-emblem" />
              <span className="is-section-eyebrow">Bahtera Takdir Pertemuan</span>
              <h2 className="is-section-title">Kisah Perjalanan Kami</h2>
              <p className="is-section-lead">
                Menyusuri aliran waktu dan jembatan doa hingga berlabuh di pelabuhan akad yang suci.
              </p>
            </div>

            <IslamicRiverStory stops={storyStops} />
          </section>

          {/* ================================================================ */}
          {/* SECTION 5: WAKTU, LOKASI & RANGKAIAN ACARA                       */}
          {/* Distinct Custom Floral: Honey-Champagne Roses & Arabian Jasmine  */}
          {/* ================================================================ */}
          <section className="is-section-block is-details is-bidir-section is-sway-zone">
            <div className="is-floral-crest-band is-bidir-item" aria-hidden="true">
              <RealFloralCluster
                variant="events-jasmine"
                side="center"
                sway="breeze-alt"
                className="is-crest-spray"
              />
            </div>

            <div className="is-section-header is-bidir-item">
              <IsEmblem name="lantern" className="is-section-emblem" />
              <IsRibbonBanner text="InsyaAllah Diselenggarakan" />
              <h2 className="is-section-title" style={{ marginTop: '6px' }}>
                Waktu &amp; Lokasi
              </h2>
            </div>

            <IsCountdownLedger eventDate={eventDate} eventTime={eventTime} active={isOpened} />

            {/* Islamic Wedding Rundown Strip (100% Islamic icons — Mosque, Sungkem, Photo, Walimah) */}
            <div className="is-rundown-strip is-bidir-item" aria-label="Rangkaian acara">
              {[
                { icon: 'mosque', label: 'Akad Nikah', time: String(live.akad_start_time || '08:00').slice(0, 5).replace(':', '.') },
                { icon: 'handshakeFloral', label: 'Doa & Sungkem', time: String(live.akad_end_time || '10:00').slice(0, 5).replace(':', '.') },
                { icon: 'camera', label: 'Sesi Foto', time: String(live.reception_start_time || '11:00').slice(0, 5).replace(':', '.') },
                { icon: 'walimahFeast', label: 'Walimatul ’Ursy', time: String(live.reception_end_time || '14:00').slice(0, 5).replace(':', '.') },
              ].map((step) => (
                <div className="is-rundown-item" key={step.label}>
                  <div className="is-rundown-icon-badge">
                    <IsEmblem name={step.icon} />
                  </div>
                  <strong>{step.label}</strong>
                  <small>{step.time} WIB</small>
                </div>
              ))}
            </div>

            <div className="is-events-stack">
              <article className="is-mihrab-dome-card is-event-sheet is-bidir-item is-from-left">
                <IsEmblem name="mosque" className="is-event-emblem" />
                <h3 className="is-event-title">Akad Nikah</h3>
                <div className="is-event-date" data-date-field="akad_date">
                  {formatEditorialDate(akadDate, true)}
                </div>
                <div className="is-event-time" data-time-range="akad">
                  {formatTimeRange(live.akad_start_time, live.akad_end_time)}
                </div>
                <p className="is-event-venue" data-live="venue_name">
                  {live.venue_name || 'Masjid Agung Al-Ikhlas'}
                </p>
                <address className="is-event-address" data-live="venue_address">
                  {live.venue_address || 'Jl. Diponegoro No. 28, Kota Bandung, Jawa Barat'}
                </address>
                {live.nearest_landmark && <p className="is-event-landmark">Patokan: {live.nearest_landmark}</p>}
                <a
                  className="is-btn-pill"
                  data-live-href="maps_url"
                  href={live.maps_url || 'https://maps.google.com/'}
                  target="_blank"
                  rel="noreferrer"
                >
                  <IsUiIcon name="map" size={15} />
                  <span>Buka Google Maps</span>
                </a>
              </article>

              <article className="is-mihrab-dome-card is-event-sheet is-bidir-item is-from-right">
                <IsEmblem name="arch" className="is-event-emblem" />
                <h3 className="is-event-title">Walimatul &lsquo;Ursy / Resepsi</h3>
                <div className="is-event-date" data-date-field="reception_date">
                  {formatEditorialDate(eventDate, true)}
                </div>
                <div className="is-event-time" data-time-range="reception">
                  {formatTimeRange(live.reception_start_time, live.reception_end_time)}
                </div>
                <p className="is-event-venue" data-live="venue_name">
                  {live.venue_name || 'Masjid Agung Al-Ikhlas'}
                </p>
                <address className="is-event-address" data-live="venue_address">
                  {live.venue_address || 'Jl. Diponegoro No. 28, Kota Bandung, Jawa Barat'}
                </address>
                <a
                  className="is-btn-pill"
                  data-live-href="maps_url"
                  href={live.maps_url || 'https://maps.google.com/'}
                  target="_blank"
                  rel="noreferrer"
                >
                  <IsUiIcon name="map" size={15} />
                  <span>Buka Google Maps</span>
                </a>
              </article>
            </div>

            <a className="is-calendar-action is-bidir-item" href={calendarUrl} target="_blank" rel="noreferrer">
              <IsUiIcon name="calendar" size={15} />
              <span>Simpan ke Google Calendar</span>
            </a>
          </section>

          {/* ================================================================ */}
          {/* SECTION 6: GALERI FOTO BERTUMPUK (SWIPE-UP STACKED PHOTO DECK!)  */}
          {/* Distinct Floral: Champagne Cabbage Rose Corners behind Deck      */}
          {/* ================================================================ */}
          <section className="is-section-block is-gallery-ledger is-bidir-section is-sway-zone">
            <div className="is-section-header is-bidir-item">
              <IsStarDivider variant="arch" />
              <span className="is-section-eyebrow">
                {isNoPhotoMode && !useCustomUploadInNoPhoto
                  ? 'Tumpukan Kartu Doa & Harapan'
                  : `Tumpukan Potret Bahagia · ${dateParts.year}`}
              </span>
              <h2 className="is-section-title">
                {isNoPhotoMode && !useCustomUploadInNoPhoto ? 'Lembar Doa Sakinah' : 'Galeri Kenangan'}
              </h2>
            </div>

            <div className="is-stack-reveal-wrap is-bidir-item">
              <IslamicStackedGallery
                photos={galleryPhotos}
                coupleLabel={`${bride} & ${groom}`}
                isNoPhotoMode={isNoPhotoMode}
                useCustomUploadInNoPhoto={useCustomUploadInNoPhoto && customMedia.length > 0}
                attireStyle={islamicConfig.attire_style}
                attireColor={islamicConfig.attire_color}
                attireAccent={islamicConfig.attire_accent}
                attireHijab={islamicConfig.attire_hijab}
                onOpenLightbox={openGalleryLightbox}
              />
            </div>
          </section>

          {/* ================================================================ */}
          {/* SECTION 7: RSVP & BUKU TAMU                                      */}
          {/* Custom Original Islamic Guestbook Emblem + Hydrangea & Rose      */}
          {/* ================================================================ */}
          {Boolean(live.has_wishes) && (
            <section className="is-section-block is-rsvp-wrapper is-bidir-section is-sway-zone" id="rsvp">
              <div className="is-floral-crest-band is-bidir-item" aria-hidden="true">
                <RealFloralCluster
                  variant="rsvp-hydrangea"
                  side="center"
                  sway="breeze"
                  className="is-crest-spray is-crest-bouquet"
                />
              </div>

              <div className="is-mihrab-dome-card is-rsvp-sheet is-bidir-item">
                <IsCornerFiligree position="tl" />
                <IsCornerFiligree position="tr" />
                <div className="is-section-header" style={{ marginBottom: '20px' }}>
                  <IslamicGuestbookEmblem className="is-custom-guestbook-emblem" />
                  <span className="is-section-eyebrow">Konfirmasi Kehadiran</span>
                  <h2 className="is-section-title">RSVP &amp; Doa Restu</h2>
                </div>
                <IsRsvpForm
                  slug={live.slug}
                  initialGuestName={guestName}
                  preview={preview}
                  formToken={formToken}
                  onFormTokenChange={onFormTokenChange}
                />
              </div>

              <div className="is-guestbook-ledger is-bidir-item">
                <IsCornerFiligree position="tl" />
                <IsCornerFiligree position="tr" />
                <h3 className="is-guestbook-title">Untaian Doa Tamu</h3>
                <div className="is-wishes-scroll">
                  {greetings.length ? (
                    greetings.map((item) => (
                      <article className="is-wish-entry" key={item.id}>
                        <div className="is-wish-head">
                          <strong>{item.guest_name}</strong>
                          <small>
                            {item.attendance_status === 'attending'
                              ? 'Hadir'
                              : item.attendance_status === 'not_attending'
                              ? 'Berhalangan'
                              : 'Masih Ragu'}
                          </small>
                        </div>
                        <p>{item.message}</p>
                      </article>
                    ))
                  ) : (
                    <div className="is-wishes-empty">Belum ada ucapan. Jadilah yang pertama mengirimkan doa terbaik.</div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* ================================================================ */}
          {/* SECTION 8: TANDA KASIH / AMPLOP DIGITAL                          */}
          {/* Distinct Custom Floral: Coral-Apricot Peonies & Magnolia         */}
          {/* ================================================================ */}
          {Boolean(live.has_gift) && (
            <section className="is-section-block is-gift-sanctuary is-bidir-section is-sway-zone">
              <div className="is-floral-crest-band is-bidir-item" aria-hidden="true">
                <RealFloralCluster
                  variant="gift-peony"
                  side="center"
                  sway="breeze-alt"
                  className="is-crest-spray"
                />
              </div>

              <div className="is-section-header is-bidir-item">
                <IsEmblem name="giftBox" className="is-section-emblem" />
                <span className="is-section-eyebrow">Amplop Digital</span>
                <h2 className="is-section-title">Tanda Kasih</h2>
              </div>
              <p className="is-gift-intro is-bidir-item">
                Doa restu Bapak/Ibu/Saudara/i merupakan karunia terindah bagi kami. Namun apabila berkenan menyampaikan tanda kasih, dapat melalui rekening berikut:
              </p>

              <div className="is-gift-cards">
                {activeAccountList.length ? (
                  activeAccountList.map((acc, idx) => {
                    const rowKey = acc.id || `gift-${idx}`;
                    const copied = copiedId === rowKey;
                    return (
                      <article className="is-gift-card is-bidir-item" key={rowKey}>
                        <IsCornerFiligree position="tl" />
                        <IsCornerFiligree position="br" />
                        <div className="is-gift-top">
                          <span className="is-gift-provider">{acc.provider}</span>
                          {acc.label && <span className="is-gift-label">{acc.label}</span>}
                        </div>
                        <span className="is-gift-holder">a.n. {acc.account_name}</span>
                        <div className="is-gift-number-bar">
                          <span>{acc.account_number}</span>
                          <button
                            type="button"
                            className="is-copy-btn"
                            onClick={() => handleCopyAccount(rowKey, acc.account_number)}
                            aria-label={`Salin nomor rekening ${acc.provider}`}
                          >
                            <IsUiIcon name={copied ? 'check' : 'copy'} size={14} />
                            <span>{copied ? 'Tersalin' : 'Salin'}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <p className="is-wishes-empty">Informasi rekening amplop digital belum ditambahkan.</p>
                )}
              </div>
            </section>
          )}

          {/* ================================================================ */}
          {/* SECTION 9: PENUTUP (PAVILIUN TAMAN ANDALUSIA + AIR MANCUR KIRI-KANAN) */}
          {/* ================================================================ */}
          <section className="is-section-block is-closing is-bidir-section is-sway-zone">
            <div className="is-mihrab-dome-card is-closing-card is-bidir-item">
              <div className="is-closing-sanctuary-stage" aria-hidden="true">
                <AnimatedCourtyardFountain side="left" className="is-closing-fountain is-closing-fountain-l" />
                <img
                  src={`${ASSET_BASE}andalusian-pavilion-painted.webp`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="is-closing-mosque-img"
                />
                <AnimatedCourtyardFountain side="right" className="is-closing-fountain is-closing-fountain-r" />
              </div>

              <p className="is-doa-barakallah-arabic" dir="rtl" lang="ar">
                بَارَكَ اللَّهُ لَكَ وَبَارَكَ عَلَيْكَ وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ
              </p>

              <p className="is-closing-text">
                Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir serta memberikan doa restu bagi langkah awal keluarga kecil kami.
              </p>

              <p className="is-arabic-salam" dir="rtl" lang="ar">
                وَالسَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
              </p>

              <h2 className="is-closing-signoff">
                <span data-live="bride_nickname">{bride}</span> <i>&amp;</i>{' '}
                <span data-live="groom_nickname">{groom}</span>
              </h2>

              {cleanInstagram && (
                <a
                  className="is-instagram-pill"
                  data-instagram
                  href={`https://instagram.com/${encodeURIComponent(cleanInstagram)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  @{cleanInstagram}
                </a>
              )}

              {!preview && live.slug && (
                <button type="button" className="is-btn-pill is-btn-pill-soft" onClick={handleShare}>
                  <IsUiIcon name="share" size={15} />
                  <span>{shareCopied ? 'Tautan Tersalin ✓' : 'Bagikan Undangan'}</span>
                </button>
              )}

              <RealFloralCluster
                variant="closing-bouquet"
                side="center"
                sway="breeze"
                className="is-closing-bouquet-floral"
              />
            </div>
          </section>
        </div>

        <TemplateFooter className="is-template-footer" />
      </main>

      {/* FLOATING MUSIC CONTROLLER */}
      {Boolean(live.has_music && live.music_file) && (
        <>
          <audio
            ref={audioRef}
            data-wedding-audio
            loop
            preload="auto"
            src={mediaUrl(live.music_file)}
            onPlay={() => setMusicPlaying(true)}
            onPause={() => setMusicPlaying(false)}
          />
          <button
            type="button"
            className={`is-music-btn${musicPlaying ? ' is-playing' : ''}`}
            onClick={toggleMusic}
            aria-label={musicPlaying ? 'Hentikan musik' : 'Putar musik'}
            aria-pressed={musicPlaying}
            title={live.music_title || 'Musik undangan'}
          >
            <IsUiIcon name="music" size={18} />
          </button>
        </>
      )}

      {/* LIGHTBOX */}
      {lightbox && lightbox.items[lightbox.index] && (
        <div
          className="is-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Tampilan foto penuh"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="is-lightbox-close"
            onClick={() => setLightbox(null)}
            aria-label="Tutup tampilan foto"
          >
            <IsUiIcon name="close" size={18} />
          </button>

          {lightbox.items.length > 1 && (
            <>
              <button
                type="button"
                className="is-lightbox-nav is-prev"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length } : null,
                  );
                }}
                aria-label="Foto sebelumnya"
              >
                <IsUiIcon name="prev" size={18} />
              </button>
              <button
                type="button"
                className="is-lightbox-nav is-next"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) => (prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null));
                }}
                aria-label="Foto berikutnya"
              >
                <IsUiIcon name="next" size={18} />
              </button>
            </>
          )}

          <div
            className="is-lightbox-dialog"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              touchStartX.current = e.touches?.[0]?.clientX || 0;
            }}
            onTouchEnd={(e) => {
              if (lightbox.items.length <= 1) return;
              const diff = (e.changedTouches?.[0]?.clientX || 0) - touchStartX.current;
              if (Math.abs(diff) > 42) {
                setLightbox((prev) =>
                  prev
                    ? {
                        ...prev,
                        index:
                          diff < 0
                            ? (prev.index + 1) % prev.items.length
                            : (prev.index - 1 + prev.items.length) % prev.items.length,
                      }
                    : null,
                );
              }
            }}
          >
            <img
              className="is-lightbox-img"
              src={lightbox.items[lightbox.index].src}
              alt={lightbox.items[lightbox.index].title || 'Foto ukuran penuh'}
            />
            <div className="is-lightbox-caption">
              <strong>{lightbox.items[lightbox.index].title}</strong>
              {lightbox.items[lightbox.index].caption && <p>{lightbox.items[lightbox.index].caption}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
