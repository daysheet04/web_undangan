import React, { useCallback, useEffect, useRef, useState } from 'react';
import IslamicMannequin from './IslamicMannequin.jsx';
import { buildIslamicCssVars } from '../../lib/islamicThemeConfig.js';
import './noorIntro.css';

function Illustration({ data, variant }) {
  const c = data.config;
  return <IslamicMannequin variant={variant} attireStyle={c.attire_style}
    attireColor={c.attire_color} attireAccent={c.attire_accent} attireHijab={c.attire_hijab} />;
}

const variants = ['couple', 'groom', 'bride'];
const blockedTarget = target => target?.closest?.('button,a');

function themeStyle(c) {
  if (!c) return undefined;
  return {
    ...buildIslamicCssVars(c),
    '--ns-ivory': c.bg, '--ns-pearl': c.surface, '--ns-gold': c.accent,
    '--ns-emerald': c.btn_bg, '--ns-emerald-deep': c.body_title, '--ns-ink': c.body_text,
    '--ns-muted': c.body_subtitle, '--ns-sage': c.ornament, '--ns-mint': c.surface,
    '--ns-button-text': c.btn_text, '--ns-frame': c.photo_border,
  };
}

const ROOM_LABELS = [
  'Pintu Masjid',
  'Kedua Mempelai',
  'Mempelai Pria',
  'Mempelai Wanita',
  'Lokasi Acara',
];

const WHEEL_COOLDOWN_MS = 520;
const WHEEL_THRESHOLD = 28;
const SWIPE_THRESHOLD = 38;

function EnvelopeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.2" />
      <path d="m3.5 7 8.5 6 8.5-6" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s6.5-5.6 6.5-11.5a6.5 6.5 0 1 0-13 0C5.5 15.4 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.2" />
    </svg>
  );
}

function MusicIcon({ playing }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V6l10-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="16" r="2.5" />
      {!playing && <path d="M3 3 21 21" />}
    </svg>
  );
}

function ChevronIcon({ dir = 'down' }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {dir === 'up' ? <path d="m18 15-6-6-6 6" /> : <path d="m6 9 6 6 6-6" />}
    </svg>
  );
}

/**
 * Lightweight architectural CSS fallback rendered automatically when WebGL is unavailable.
 */
function FallbackBackdrop({ room, opening, data }) {
  const activePhoto =
    room === 1 ? data.couplePhoto :
    room === 2 ? data.groomPhoto :
    room === 3 ? data.bridePhoto : '';
  const activeMonogram =
    room === 1 ? `${data.brideInitial} & ${data.groomInitial}` :
    room === 2 ? data.groomInitial :
    room === 3 ? data.brideInitial : '';

  return (
    <div className={`ns3d-fallback ns3d-fallback-room-${room}${opening ? ' is-opening' : ''}`} aria-hidden="true">
      <div className="ns3d-fallback-arch-bg" />
      {room === 0 && (
        <div className="ns3d-fallback-doors">
          <span className="ns3d-fallback-door ns3d-fallback-door-l" />
          <span className="ns3d-fallback-door ns3d-fallback-door-r" />
        </div>
      )}
      {room >= 1 && room <= 3 && (
        <div className="ns3d-fallback-shrine">
          <div className="ns3d-fallback-arch-frame">
            {!data.photosEnabled ? (
              data.artwork[variants[room-1]] ? <img src={data.artwork[variants[room-1]]} alt="Ilustrasi mempelai" /> :
              <Illustration data={data} variant={variants[room-1]} />
            ) : activePhoto ? (
              <img src={activePhoto} alt="" className="ns3d-fallback-photo" />
            ) : (
              <div className="ns3d-fallback-monogram">
                <span>{activeMonogram}</span>
              </div>
            )}
          </div>
        </div>
      )}
      {room === 4 && (
        <div className="ns3d-fallback-courtyard">
          <div className="ns3d-fallback-dome" />
          <div className="ns3d-fallback-pool" />
        </div>
      )}
    </div>
  );
}

export default function NoorCinematicIntro({
  data, coverOnly, leaving, onContinue, musicPlaying, startMusic, toggleMusic,
}) {
  const [fallback, setFallback] = useState(coverOnly);
  const [sceneReady, setSceneReady] = useState(coverOnly);
  const illustrations = useRef(null);
  const latest = useRef(data);
  const lastWheel = useRef(0);
  const wheelDelta = useRef(0);
  const [room, setRoom] = useState(0); // 0=Cover, 1=Hall, 2=Groom, 3=Bride, 4=Courtyard
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [coverLeaving, setCoverLeaving] = useState(false);

  const canvasHostRef = useRef(null);
  const worldRef = useRef(null);
  const navLockUntilRef = useRef(0);
  const touchStartYRef = useRef(null);
  const touchStartXRef = useRef(null);
  const roomRef = useRef(0);
  const transitioningRef = useRef(false);
  const fallbackTimerRef = useRef(0);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    transitioningRef.current = isTransitioning;
  }, [isTransitioning]);

  // Serialize only generated SVGs. Never send uploaded illustration files to WebGL.
  useEffect(() => {
    const frameData = { ...data };
    if (!coverOnly && !data.photosEnabled && illustrations.current) {
      illustrations.current.querySelectorAll('svg').forEach((svg, i) => {
        const clone = svg.cloneNode(true);
        clone.setAttribute('width', '640');
        clone.setAttribute('height', '860');
        frameData[variants[i] + 'Photo'] = 'data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(new XMLSerializer().serializeToString(clone));
      });
    }
    latest.current = frameData;
    worldRef.current?.updateData(frameData);
  }, [data, coverOnly]);

  useEffect(() => {
    if (coverOnly) return;
    let cancelled = false;
    const host = canvasHostRef.current;
    function useFallback() {
      if (cancelled) return;
      worldRef.current?.dispose();
      worldRef.current = null;
      setSceneReady(true);
      setFallback(true);
      setCoverLeaving(false);
      setIsTransitioning(false);
      transitioningRef.current = false;
    }
    if (!host || !window.WebGL2RenderingContext) useFallback();
    else import('./noorScene.js').then(({ NoorSakinahWorld, isWebGLAvailable }) => {
      if (cancelled) return;
      if (!isWebGLAvailable()) return useFallback();
      worldRef.current = new NoorSakinahWorld(host, {
        initialData: latest.current,
        onReady: () => setSceneReady(true),
        onTransitionChange: moving => {
          transitioningRef.current = moving;
          setIsTransitioning(moving);
        },
      });
    }).catch(error => {
      console.warn('Noor Sakinah: menggunakan tampilan ringan.', error);
      useFallback();
    });
    host?.addEventListener('webglcontextlost', useFallback, true);
    return () => {
      cancelled = true;
      host?.removeEventListener('webglcontextlost', useFallback, true);
      window.clearTimeout(fallbackTimerRef.current);
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, [coverOnly]);

  useEffect(() => {
    if (leaving) worldRef.current?.setPaused(true);
  }, [leaving]);

  // Lock body scroll so viewport behaves as an immersive 100dvh 3D architectural walkthrough
  useEffect(() => {
    if (coverOnly) return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.documentElement.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.overscrollBehavior = prevOverscroll;
    };
  }, [coverOnly]);

  const travel = useCallback(direction => {
    const from = roomRef.current;
    const to = from + direction;
    if (!sceneReady || coverOnly || leaving || transitioningRef.current ||
        performance.now() < navLockUntilRef.current || to < 1) return;
    transitioningRef.current = true;
    setIsTransitioning(true);
    if (from === 4 && direction > 0) {
      onContinue();
      return;
    }
    const settle = () => {
      roomRef.current = to;
      setRoom(to);
      transitioningRef.current = false;
      setIsTransitioning(false);
      // Wheel momentum is filtered separately. Accept the first new gesture at the venue.
      navLockUntilRef.current = to === 4 ? 0 : performance.now() + WHEEL_COOLDOWN_MS;
    };
    if (!from) {
      setCoverLeaving(true);
      startMusic();
    }
    if (worldRef.current) {
      if (from) worldRef.current.transitionStep(direction, settle);
      else worldRef.current.openInvitationAndEnter(settle);
    } else {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      fallbackTimerRef.current = window.setTimeout(settle, reduced ? 0 : from ? 300 : 900);
    }
  }, [coverOnly, sceneReady, leaving, onContinue, startMusic]);
  const handleOpenInvitation = () => travel(1);
  const stepRoom = travel;

  useEffect(() => {
    if (leaving || coverOnly) return;
    const scrollPanel = target => target?.closest?.('.ns3d-hud-plaque,.ns3d-courtyard-panel');
    const canScroll = (panel, delta) => panel && (delta > 0
      ? panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1
      : panel.scrollTop > 1);
    let touchPanel = null;
    const onWheel = event => {
      if (!roomRef.current || event.ctrlKey) return;
      if (canScroll(scrollPanel(event.target), event.deltaY)) {
        lastWheel.current = performance.now();
        wheelDelta.current = Infinity;
        return;
      }
      event.preventDefault();
      const now = performance.now();
      if (now - lastWheel.current > 190) wheelDelta.current = 0;
      lastWheel.current = now;
      if (transitioningRef.current || now < navLockUntilRef.current) {
        wheelDelta.current = Infinity;
        return;
      }
      wheelDelta.current += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
      if (Number.isFinite(wheelDelta.current) && Math.abs(wheelDelta.current) >= WHEEL_THRESHOLD) {
        travel(Math.sign(wheelDelta.current));
        wheelDelta.current = Infinity;
      }
    };
    const reset = () => { touchStartYRef.current = null; };
    const onTouchStart = event => {
      reset();
      if (event.touches.length !== 1 || !roomRef.current || transitioningRef.current) return;
      const panel = scrollPanel(event.target);
      touchPanel = panel && { scrollTop: panel.scrollTop, clientHeight: panel.clientHeight, scrollHeight: panel.scrollHeight };
      touchStartYRef.current = event.touches[0].clientY;
      touchStartXRef.current = event.touches[0].clientX;
    };
    const onTouchEnd = event => {
      if (touchStartYRef.current === null) return;
      const dy = touchStartYRef.current - event.changedTouches[0].clientY;
      const dx = touchStartXRef.current - event.changedTouches[0].clientX;
      reset();
      if (!canScroll(touchPanel, dy) && Math.abs(dy) > Math.max(SWIPE_THRESHOLD, Math.abs(dx))) travel(Math.sign(dy));
    };
    const onKeyDown = event => {
      if (event.repeat || event.defaultPrevented) return;
      if (blockedTarget(event.target) && (event.key === ' ' || event.key === 'Enter')) return;
      const keys = roomRef.current ? ['ArrowDown','PageDown',' '] : ['Enter',' '];
      const dir = keys.includes(event.key) ? 1 : ['ArrowUp','PageUp'].includes(event.key) ? -1 : 0;
      if (dir) { event.preventDefault(); travel(dir); }
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', reset);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      reset();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', reset);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [travel, leaving, coverOnly]);

  const showRoomHud = room >= 1 && !isTransitioning;

  return (
    <div className="noor-sakinah-app" data-leaving={leaving} inert={leaving} style={themeStyle(data.colors)} data-room={room} data-transitioning={isTransitioning ? '1' : '0'}>
      {/* Portrait Centered Stage (480px on Desktop, 100% x 100dvh Fullscreen on Mobile) */}
      <main className="ns3d-viewport" aria-label="Undangan Pernikahan Digital Noor Sakinah">
        {/* 3D WebGL Canvas or Graceful Lightweight Fallback */}
        {!fallback ? (
          <div ref={canvasHostRef} className="ns3d-canvas-host" />
        ) : (
          <FallbackBackdrop room={room} opening={coverLeaving} data={data} />
        )}

        {/* Subtle Top/Bottom Architectural Vignette for Crisp Typography Contrast */}
        {!fallback && !data.photosEnabled && (
          <div hidden ref={illustrations}>{variants.map(v => <Illustration key={v} data={data} variant={v} />)}</div>
        )}
        {!fallback && showRoomHud && data.artwork[variants[room - 1]] && (
          <img className="ns3d-custom-art" src={data.artwork[variants[room - 1]]} alt="Ilustrasi mempelai" />
        )}
        <div className="ns3d-vignette" aria-hidden="true" />

        {/* Minimalist Top Bar: Room Caption + Music Control */}
        {room >= 1 && (
          <header className={`ns3d-topbar${isTransitioning ? ' is-faded' : ''}`}>
            <span className="ns3d-room-pill">
              <i className="ns3d-room-num">0{room}</i>
              <span>{ROOM_LABELS[room]}</span>
            </span>
            {data.musicSrc && (
              <button
                type="button"
                className={`ns3d-music-btn${musicPlaying ? ' is-playing' : ''}`}
                onClick={toggleMusic}
                aria-label={musicPlaying ? 'Jeda musik undangan' : 'Putar musik undangan'}
                title={data.musicTitle}
              >
                <MusicIcon playing={musicPlaying} />
              </button>
            )}
          </header>
        )}

        {/* COVER OVERLAY — Floating Directly Over the 3D Pastel-Sage Mosque Doors (No Giant White Box) */}
        {room === 0 && (
          <section
            className={`ns3d-cover-overlay${coverLeaving ? ' is-leaving' : ''}${sceneReady ? ' is-ready' : ''}`}
            aria-label="Sampul Undangan"
          >
            <div className="ns3d-cover-top">
              <p className="ns3d-bismillah" lang="ar" dir="rtl">
                بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
              </p>
              <span className="ns3d-eyebrow">WALIMATUL ’URSY</span>
              <h1 className={`ns3d-couple-title${data.longNames ? ' is-long' : ''}`}>
                <span>{data.brideNickname}</span>
                <em className="ns3d-amp">&amp;</em>
                <span>{data.groomNickname}</span>
              </h1>
              <time className="ns3d-cover-date">{data.primaryDateShort}</time>
            </div>

            <div className="ns3d-cover-bottom">
              <div className="ns3d-guest-box">
                <span className="ns3d-guest-salutation">{data.guestSalutation}</span>
                <strong className="ns3d-guest-name">{data.guestName}</strong>
              </div>
              <button
                type="button"
                className="ns3d-open-btn"
                onClick={handleOpenInvitation}
                disabled={coverLeaving || !sceneReady || coverOnly}
              >
                <EnvelopeIcon />
                <span>Buka Undangan</span>
              </button>
            </div>
          </section>
        )}

        {/* ROOM 1 HUD — GRAND MOSQUE HALL (Kedua Mempelai) */}
        <section
          className={`ns3d-room-hud ns3d-hud-room-1${showRoomHud && room === 1 ? ' is-visible' : ''}`}
          inert={!(showRoomHud && room === 1)} aria-hidden={!(showRoomHud && room === 1)}
        >
          <div className="ns3d-hud-plaque">
            <span className="ns3d-hud-kicker">THE WEDDING OF</span>
            <h2 className={`ns3d-hud-calligraphy${data.longNames ? ' is-long' : ''}`}>
              {data.brideNickname} <em>&amp;</em> {data.groomNickname}
            </h2>
            <p className="ns3d-hud-date">{data.primaryDateLabel}</p>
          </div>
          <button
            type="button"
            className="ns3d-scroll-cue"
            onClick={() => stepRoom(1)}
            aria-label="Lanjut ke ruangan Mempelai Pria"
          >
            <span>Geser ke atas</span>
            <ChevronIcon dir="down" />
          </button>
        </section>

        {/* ROOM 2 HUD — ISLAMIC SAGE GALLERY (Mempelai Pria) */}
        <section
          className={`ns3d-room-hud ns3d-hud-room-2${showRoomHud && room === 2 ? ' is-visible' : ''}`}
          inert={!(showRoomHud && room === 2)} aria-hidden={!(showRoomHud && room === 2)}
        >
          <div className="ns3d-hud-plaque ns3d-hud-plaque-sage">
            <span className="ns3d-hud-kicker">MEMPELAI PRIA</span>
            <h2 className="ns3d-hud-fullname">{data.groomFullName}</h2>
            {data.groomParents && (
              <p className="ns3d-hud-parents">
                <span>{data.groomRelation}</span>
                <strong>{data.groomParents}</strong>
              </p>
            )}
          </div>
        </section>

        {/* ROOM 3 HUD — ISLAMIC FLORAL GALLERY (Mempelai Wanita) */}
        <section
          className={`ns3d-room-hud ns3d-hud-room-3${showRoomHud && room === 3 ? ' is-visible' : ''}`}
          inert={!(showRoomHud && room === 3)} aria-hidden={!(showRoomHud && room === 3)}
        >
          <div className="ns3d-hud-plaque ns3d-hud-plaque-blush">
            <span className="ns3d-hud-kicker">MEMPELAI WANITA</span>
            <h2 className="ns3d-hud-fullname">{data.brideFullName}</h2>
            {data.brideParents && (
              <p className="ns3d-hud-parents">
                <span>{data.brideRelation}</span>
                <strong>{data.brideParents}</strong>
              </p>
            )}
          </div>
        </section>

        {/* ROOM 4 HUD — GRAND MOSQUE COURTYARD (Lokasi Acara — Ruangan Terakhir) */}
        <section
          className={`ns3d-room-hud ns3d-hud-room-4${showRoomHud && room === 4 ? ' is-visible' : ''}`}
          inert={!(showRoomHud && room === 4)} aria-hidden={!(showRoomHud && room === 4)}
        >
          <div className="ns3d-courtyard-panel">
            <span className="ns3d-hud-kicker">RANGKAIAN &amp; LOKASI ACARA</span>

            <div className={`ns3d-events-list${data.events.length === 1 ? ' is-single' : ''}`}>
              {data.events.map((ev) => (
                <article key={ev.id} className="ns3d-event-item">
                  <h3>{ev.label}</h3>
                  <p className="ns3d-event-date">{ev.dateLabel}</p>
                  <p className="ns3d-event-time">{ev.timeLabel}</p>
                </article>
              ))}
            </div>

              <div className="ns3d-shared-venue">
                <strong>{data.sharedVenueName}</strong>
                {data.sharedVenueAddress && <p>{data.sharedVenueAddress}</p>}
                {data.sharedMapsUrl && (
                  <a
                    href={data.sharedMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ns3d-maps-btn"
                  >
                    <PinIcon />
                    <span>Lihat Lokasi</span>
                  </a>
                )}
              </div>
          </div>
        </section>

        {/* Minimalist Vertical Progress Indicator & Single-Step Arrow Controls (Rooms 1..4) */}
        {room >= 1 && (
          <nav
            className={`ns3d-nav-rail${isTransitioning ? ' is-busy' : ''}`}
            aria-label="Navigasi ruangan undangan"
          >
            <button
              type="button"
              className="ns3d-step-arrow"
              onClick={() => stepRoom(-1)}
              disabled={room <= 1 || isTransitioning}
              aria-label="Ruangan sebelumnya"
            >
              <ChevronIcon dir="up" />
            </button>
            <div className="ns3d-dots" role="status" aria-label={`Ruangan ${room} dari 4`}>
              {[1, 2, 3, 4].map((idx) => (
                <span
                  key={idx}
                  className={`ns3d-dot${room === idx ? ' is-active' : ''}`}
                  title={ROOM_LABELS[idx]}
                />
              ))}
            </div>
            <button
              type="button"
              className="ns3d-step-arrow"
              onClick={() => stepRoom(1)}
              disabled={isTransitioning}
              aria-label={room === 4 ? 'Lanjut ke undangan' : 'Ruangan berikutnya'}
            >
              <ChevronIcon dir="down" />
            </button>
          </nav>
        )}
      </main>
    </div>
  );
}
