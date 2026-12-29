import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { RealFloralCluster } from './IslamicSwayingBotanicals.jsx';

/**
 * Interactive "Sungai Perjalanan & Jembatan Takdir" Story Section:
 * - Winding S-curve emerald-gold river flowing through lush watercolor flower banks
 * - Arched Islamic garden bridges spanning the river at each story chapter
 * - Wooden Perahu (boat) with glowing bow lantern & water wake that sails smoothly
 *   DOWN when scrolling down AND sails smoothly BACK UP when scrolling up!
 * - Zero React state updates per scroll frame (direct GPU transform on boat SVG group via rAF).
 */
export default function IslamicRiverStory({ stops = [] }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const containerRef = useRef(null);
  const pathRef = useRef(null);
  const boatRef = useRef(null);
  const trailProgressRef = useRef(null);
  const [activeStopIdx, setActiveStopIdx] = useState(0);
  const activeIdxRef = useRef(0);

  const safeStops = stops.length
    ? stops
    : [
        {
          year: '2023',
          title: 'Awal Ta’aruf',
          description: 'Pertemuan penuh adab menjadi awal kami saling mengenal dalam doa dan keyakinan.',
        },
        {
          year: '2025',
          title: 'Khitbah & Restu',
          description: 'Dengan restu kedua orang tua, kami mengikat niat tulus menuju rumah tangga Islami.',
        },
        {
          year: '2026',
          title: 'Menuju Akad Suci',
          description: 'Melangkah bersama dalam ikatan halal menuju keluarga sakinah, mawaddah, warahmah.',
        },
      ];

  const count = safeStops.length;
  // Dynamic SVG coordinate space so any number of story stops fits spaciously
  const segH = 260;
  const topPad = 90;
  const botPad = 110;
  const totalH = topPad + count * segH + botPad;
  const centerX = 280;
  const swingX = 88;

  // Build smooth winding S-curve river path & bridge positions
  const { riverPathD, bridges, stopFractions } = useMemo(() => {
    const pts = [{ x: centerX, y: 36 }];
    const bridgeList = [];
    const fracs = [];

    for (let i = 0; i < count; i++) {
      const yMid = topPad + i * segH + segH * 0.5;
      // River curves slightly away from the story card side so card has generous room
      const cardOnLeft = i % 2 === 0;
      const riverX = cardOnLeft ? centerX + swingX : centerX - swingX;
      pts.push({ x: riverX, y: yMid });
      const frac = (yMid - 36) / (totalH - 72);
      fracs.push(frac);
      bridgeList.push({
        idx: i,
        x: riverX,
        y: yMid,
        cardOnLeft,
        frac,
      });
    }
    pts.push({ x: centerX, y: totalH - 36 });

    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const midY = (p0.y + p1.y) * 0.5;
      d += ` C ${p0.x} ${midY}, ${p1.x} ${midY}, ${p1.x} ${p1.y}`;
    }

    return { riverPathD: d, bridges: bridgeList, stopFractions: fracs };
  }, [count, totalH]);

  // Bidirectional 60fps scroll-driven boat sailing engine (scroll down = sails down, scroll up = sails up!)
  useEffect(() => {
    const container = containerRef.current;
    const pathEl = pathRef.current;
    const boatEl = boatRef.current;
    if (!container || !pathEl || !boatEl) return undefined;

    let totalLen = 0;
    try {
      totalLen = pathEl.getTotalLength();
    } catch {
      return undefined;
    }
    if (!totalLen) return undefined;

    if (trailProgressRef.current) {
      trailProgressRef.current.style.strokeDasharray = `${totalLen}`;
      trailProgressRef.current.style.strokeDashoffset = `${totalLen}`;
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let targetP = 0.03;
    let currentP = 0.03;
    let measure = false;
    let lastFrame = 0;
    let facingUp = false;
    let rafId = 0;
    let inViewportZone = true;

    const placeBoat = (p, reverseFacing) => {
      const clamped = Math.max(0.015, Math.min(0.985, p));
      const dist = clamped * totalLen;
      const pt = pathEl.getPointAtLength(dist);
      const delta = reverseFacing ? -6 : 6;
      const aheadDist = Math.max(0, Math.min(totalLen, dist + delta));
      const pt2 = pathEl.getPointAtLength(aheadDist);
      let angleDeg = (Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180) / Math.PI - 90;
      if (Number.isNaN(angleDeg)) angleDeg = 0;

      boatEl.setAttribute('transform', `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`);

      if (trailProgressRef.current) {
        const offset = Math.max(0, totalLen * (1 - clamped));
        trailProgressRef.current.style.strokeDashoffset = `${offset.toFixed(1)}`;
      }

      // Highlight nearest reached bridge/chapter
      let bestIdx = 0;
      for (let i = 0; i < stopFractions.length; i++) {
        if (clamped >= stopFractions[i] - 0.12) bestIdx = i;
      }
      if (bestIdx !== activeIdxRef.current) {
        activeIdxRef.current = bestIdx;
        setActiveStopIdx(bestIdx);
      }
    };

    const computeScrollTarget = () => {
      const rect = container.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      // Anchor line at 56% of viewport height so user always sees the boat sailing in front of them
      const anchorY = vh * 0.56;
      const raw = (anchorY - rect.top) / Math.max(1, rect.height);
      targetP = Math.max(0.02, Math.min(0.98, raw));
    };

    const tick = (now) => {
      rafId = 0;
      if (measure) {
        measure = false;
        computeScrollTarget();
      }
      const diff = targetP - currentP;
      if (diff < -0.002) facingUp = true;
      else if (diff > 0.002) facingUp = false;
      if (reducedMotion || Math.abs(diff) < 0.0006) {
        lastFrame = 0;
        if (currentP !== targetP) {
          currentP = targetP;
          placeBoat(currentP, facingUp);
        }
        return;
      }

      // Match the original 60 Hz easing on both 30 Hz and 120 Hz displays.
      const frames = lastFrame ? Math.min(2, (now - lastFrame) * 60 / 1000) : 1;
      lastFrame = now;
      currentP += diff * (1 - Math.pow(0.84, frames));
      placeBoat(currentP, facingUp);
      rafId = window.requestAnimationFrame(tick);
    };

    const onScrollOrResize = () => {
      if (!inViewportZone) return;
      // Coalesce scroll and mobile browser chrome resize events into one read.
      measure = true;
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    // Gate scroll work strictly to when Story section is within 400px of viewport
    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          if (entries[0]) {
            inViewportZone = entries[0].isIntersecting;
            if (inViewportZone) {
              onScrollOrResize();
            } else {
              window.cancelAnimationFrame(rafId);
              rafId = lastFrame = 0;
            }
          }
        },
        { rootMargin: '400px 0px 400px 0px' },
      );
      io.observe(container);
    }

    computeScrollTarget();
    currentP = targetP;
    placeBoat(currentP, false);

    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      if (rafId) window.cancelAnimationFrame(rafId);
      io?.disconnect();
    };
  }, [riverPathD, stopFractions]);

  const waterGradId = `is-river-water-${uid}`;
  const bankGradId = `is-river-bank-${uid}`;
  const goldTrailId = `is-river-gold-${uid}`;

  return (
    <div ref={containerRef} className="is-river-journey">
      {/* Origin Harbor Crest */}
      <div className="is-river-harbor is-river-harbor-top">
        <span className="is-river-harbor-pill">Dermaga Awal Pertemuan</span>
      </div>

      <div className="is-river-stage" style={{ '--is-river-stops': count }}>
        {/* Original botanical clusters placed strictly on the OPPOSITE bank across from each story card */}
        {bridges.map((b) => (
          <div
            key={`bank-floral-${b.idx}`}
            className={`is-river-floral ${b.cardOnLeft ? 'is-river-bank-right' : 'is-river-bank-left'}`}
            style={{ '--is-bank-top': `${(((topPad + b.idx * segH + segH * 0.5) / totalH) * 100).toFixed(2)}%` }}
            aria-hidden="true"
          >
            <RealFloralCluster
              variant={b.idx % 2 === 0 ? 'river-bank' : 'river-bank-alt'}
              side={b.cardOnLeft ? 'right' : 'left'}
              sway={b.idx % 2 === 0 ? 'breeze' : 'breeze-alt'}
            />
          </div>
        ))}

        {/* Winding SVG River + Garden Bridges + Sailing Wooden Perahu */}
        <svg
          className="is-river-svg"
          viewBox={`0 0 560 ${totalH}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={bankGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#C9D8C5" stopOpacity="0.48" />
              <stop offset="50%" stopColor="#DFD2B5" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#C9D8C5" stopOpacity="0.48" />
            </linearGradient>
            <linearGradient id={waterGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4A8B7D" stopOpacity="0.82" />
              <stop offset="50%" stopColor="#2F6E62" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#1E5247" stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id={goldTrailId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F5DFA0" />
              <stop offset="100%" stopColor="#D4AF5A" />
            </linearGradient>
          </defs>

          {/* Soft stone & mossy riverbank */}
          <path
            d={riverPathD}
            fill="none"
            stroke={`url(#${bankGradId})`}
            strokeWidth="66"
            strokeLinecap="round"
          />

          {/* Shallow turquoise shoreline */}
          <path
            d={riverPathD}
            fill="none"
            stroke="#82B6A8"
            strokeOpacity="0.45"
            strokeWidth="50"
            strokeLinecap="round"
          />

          {/* Deep serene emerald river stream */}
          <path
            ref={pathRef}
            d={riverPathD}
            fill="none"
            stroke={`url(#${waterGradId})`}
            strokeWidth="36"
            strokeLinecap="round"
          />

          {/* Gentle shimmering water currents */}
          <path
            d={riverPathD}
            fill="none"
            stroke="rgba(255, 250, 235, 0.28)"
            strokeWidth="2"
            strokeDasharray="14 22"
            strokeLinecap="round"
          />

          {/* Illuminated golden wake trail behind the sailing boat */}
          <path
            ref={trailProgressRef}
            d={riverPathD}
            fill="none"
            stroke={`url(#${goldTrailId})`}
            strokeOpacity="0.72"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* THE SAILING PERAHU (renders BELOW the bridges so it literally passes UNDER each bridge!) */}
          <g ref={boatRef} className="is-sailing-boat">
            {/* Soft water shadow & V-ripples */}
            <path
              d="M-15 -14 Q0 -26 15 -14 M-21 -24 Q0 -38 21 -24"
              fill="none"
              stroke="rgba(255, 252, 240, 0.58)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <ellipse cx="0" cy="2" rx="13" ry="26" fill="rgba(8, 28, 22, 0.28)" />

            {/* Handcrafted wooden hull (pointed bow pointing down +Y by default) */}
            <path
              d="M0 28 C11 16 13 -10 0 -26 C-13 -10 -11 16 0 28 Z"
              fill="#7C4E29"
              stroke="#F3D894"
              strokeWidth="1.4"
            />
            {/* Inner teak planks */}
            <path
              d="M0 22 C8 12 9 -8 0 -20 C-9 -8 -8 12 0 22 Z"
              fill="#9C6639"
            />
            <line x1="-7" y1="-4" x2="7" y2="-4" stroke="#633B1C" strokeWidth="1.4" />
            <line x1="-7" y1="7" x2="7" y2="7" stroke="#633B1C" strokeWidth="1.4" />

            {/* Cream-gold silk canopy in middle of boat */}
            <rect
              x="-7.5"
              y="-6"
              width="15"
              height="14"
              rx="4"
              fill="#FBF5E6"
              stroke="#C99E46"
              strokeWidth="1.2"
            />
            <line x1="0" y1="-6" x2="0" y2="8" stroke="#D4AF5A" strokeWidth="1" />

            {/* Warm glowing golden lantern at the bow */}
            <circle cx="0" cy="22" r="7" fill="#F9DF8B" opacity="0.42" />
            <circle cx="0" cy="22" r="3.2" fill="#FFF6D1" stroke="#B88728" strokeWidth="0.9" />
          </g>

          {/* ARCHED GARDEN BRIDGES spanning across the river at every story milestone */}
          {bridges.map((b) => {
            const reached = activeStopIdx >= b.idx;
            return (
              <g
                key={`bridge-${b.idx}`}
                transform={`translate(${b.x} ${b.y})`}
                className={`is-river-bridge${reached ? ' is-reached' : ''}`}
              >
                {/* Bridge shadow on water */}
                <ellipse cx="0" cy="10" rx="36" ry="9" fill="rgba(10, 30, 24, 0.26)" />

                {/* Carved sandstone & teak arched bridge deck */}
                <path
                  d="M-40 6 Q0 -10 40 6 L40 -8 Q0 -24 -40 -8 Z"
                  fill="#EDE2CC"
                  stroke="#A8823E"
                  strokeWidth="1.5"
                />
                {/* Timber plank lines across bridge */}
                {[-26, -16, -6, 6, 16, 26].map((px) => (
                  <line
                    key={px}
                    x1={px}
                    y1={-12 + Math.abs(px) * 0.14}
                    x2={px}
                    y2={1 + Math.abs(px) * 0.14}
                    stroke="#B69356"
                    strokeWidth="1"
                    opacity="0.65"
                  />
                ))}
                {/* Ornate Islamic arch parapet railing */}
                <path
                  d="M-42 -8 Q0 -25 42 -8"
                  fill="none"
                  stroke="#8D692C"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M-40 6 Q0 -10 40 6"
                  fill="none"
                  stroke="#8D692C"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {/* Bridge stone pillars & warm glowing lanterns on left & right banks */}
                {[-40, 40].map((lx) => (
                  <g key={lx} transform={`translate(${lx} -4)`}>
                    <rect x="-4" y="-8" width="8" height="16" rx="2" fill="#DFCFA8" />
                    <circle
                      cx="0"
                      cy="-8"
                      r={reached ? '8' : '5'}
                      fill="#F7D87C"
                      opacity={reached ? '0.52' : '0.22'}
                    />
                    <circle cx="0" cy="-8" r="3.4" fill="#FFF6D6" stroke="#9B732B" strokeWidth="1.1" />
                  </g>
                ))}
              </g>
            );
          })}
        </svg>

        {/* Story Chapter Mihrab Cards positioned alongside each Bridge */}
        <div className="is-river-stops-layer">
          {safeStops.map((stop, idx) => {
            const cardOnLeft = idx % 2 === 0;
            const reached = activeStopIdx >= idx;
            const topPct = ((topPad + idx * segH + segH * 0.5) / totalH) * 100;
            return (
              <article
                key={`river-stop-${idx}`}
                className={`is-river-card ${cardOnLeft ? 'is-card-left' : 'is-card-right'}${reached ? ' is-card-active' : ''} is-bidir-item`}
                style={{ '--is-stop-top': `${topPct.toFixed(2)}%` }}
              >
                <div className="is-river-card-arch">
                  <div className="is-river-card-head">
                    <span className="is-river-bridge-tag">Jembatan {String(idx + 1).padStart(2, '0')}</span>
                    {stop.year && <span className="is-river-year">{stop.year}</span>}
                  </div>
                  {stop.title && <h3 className="is-river-title">{stop.title}</h3>}
                  {stop.description && <p className="is-river-desc">{stop.description}</p>}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Destination Harbor */}
      <div className="is-river-harbor is-river-harbor-bottom">
        <span className="is-river-harbor-pill is-harbor-gold">
          Pelabuhan Akad Suci
        </span>
      </div>
    </div>
  );
}
