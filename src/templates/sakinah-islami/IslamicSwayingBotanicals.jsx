import React, { useId } from 'react';

const ASSET_BASE = '/assets/images/templates/sakinah-islami/';

const VARIANT_TO_FILE = Object.freeze({
  'hero-corner': 'wc-blush-cabbage-corner.webp',
  'hero-top-arc': 'wc-coral-rose-arc.webp',
  'surah-peony': 'wc-apricot-peony-fern.webp',
  'couple-magnolia': 'wc-rose-magnolia-spray.webp',
  'couple-mini': 'wc-pink-peony-cluster.webp',
  'river-bank': 'wc-coral-rose-arc.webp',
  'river-bank-alt': 'wc-crimson-peony-arc.webp',
  'events-jasmine': 'wc-amber-jasmine-spray.webp',
  'gallery-corner': 'wc-crimson-peony-arc.webp',
  'rsvp-hydrangea': 'wc-austin-hydrangea-bouquet.webp',
  'gift-peony': 'wc-pink-peony-cluster.webp',
  'closing-bouquet': 'wc-austin-hydrangea-bouquet.webp',
});

// Reserve space for lazy decorations before the browser decodes them.
const FLORAL_SIZES = {
  'wc-blush-cabbage-corner.webp': [668, 700],
  'wc-coral-rose-arc.webp': [454, 566],
  'wc-apricot-peony-fern.webp': [720, 282],
  'wc-rose-magnolia-spray.webp': [720, 332],
  'wc-pink-peony-cluster.webp': [450, 500],
  'wc-crimson-peony-arc.webp': [408, 535],
  'wc-amber-jasmine-spray.webp': [700, 324],
  'wc-austin-hydrangea-bouquet.webp': [720, 377],
};

/**
 * Authentic Hand-Painted Watercolor Botanical Floral Arrangements
 */
export function RealFloralCluster({
  src,
  variant = 'hero-corner',
  side = 'left',
  sway = 'breeze',
  eager = false,
  className = '',
}) {
  const file = src || VARIANT_TO_FILE[variant] || VARIANT_TO_FILE['hero-corner'];
  const [width, height] = FLORAL_SIZES[file] || [];
  return (
    <span
      className={`is-real-floral is-floral-${side} is-floral-sway-${sway}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      <img
        src={`${ASSET_BASE}${file}`}
        width={width}
        height={height}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'low'}
        decoding="async"
        draggable={false}
      />
    </span>
  );
}

/**
 * Soft Hand-Painted Watercolor Sky Cloud with Continuous Weightless Parallax Drift
 * Replaces top-left & top-right corner flowers in Section 1!
 */
export function DriftingSkyCloud({
  side = 'left', // 'left' | 'right'
  depth = 'near', // 'near' | 'far'
  className = '',
}) {
  return (
    <span
      className={`is-sky-cloud is-cloud-${side} is-cloud-${depth}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      <img
        src={`${ASSET_BASE}wc-sky-cloud.webp`}
        width={620}
        height={213}
        alt=""
        loading="eager"
        decoding="async"
        draggable={false}
      />
    </span>
  );
}

/**
 * Classical Moorish Courtyard Pedestal Water Fountain ("Air Mancur Buletan Pake Gagang")
 * Renders a 16-frame 24fps native Animated Transparent WebP (`fountain-moorish-animated.webp`)
 * so the top spout plume, arching water jets, 6 waterfall cascades, splash crowns, and pool ripples
 * gush continuously nonstop across all devices with zero DOM/JS overhead.
 */
export function AnimatedCourtyardFountain({
  side = 'left', // 'left' | 'right'
  eager = false,
  className = '',
}) {
  return (
    <span
      className={`is-courtyard-fountain is-fountain-${side}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      <span className="is-fountain-flip">
        <img
          src={`${ASSET_BASE}fountain-moorish-animated.webp`}
          alt=""
          width="310"
          height="329"
          className="is-fountain-img"
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : 'auto'}
          decoding="async"
          draggable={false}
        />
      </span>
    </span>
  );
}

/**
 * 100% Original Custom Open Guestbook & Golden Fountain Pen Emblem (for RSVP Section)
 */
export function IslamicGuestbookEmblem({ className = '' }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <span className={`is-guestbook-emblem${className ? ` ${className}` : ''}`} aria-hidden="true">
      <svg viewBox="0 0 180 104" fill="none">
        <defs>
          <linearGradient id={`igb-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F4DA92" />
            <stop offset="55%" stopColor="#C5963E" />
            <stop offset="100%" stopColor="#8A631D" />
          </linearGradient>
          <linearGradient id={`igb-page-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FAF5E8" />
            <stop offset="48%" stopColor="#EFE6D0" />
            <stop offset="52%" stopColor="#FAF5E8" />
            <stop offset="100%" stopColor="#F5EEDC" />
          </linearGradient>
        </defs>

        <g fill="#2D664E" stroke="#163F2E" strokeWidth="0.7">
          <path d="M36 74 C20 72 14 60 22 52 C30 56 36 64 36 74 Z" />
          <path d="M44 82 C26 84 18 76 24 68 C33 70 40 76 44 82 Z" />
          <path d="M144 74 C160 72 166 60 158 52 C150 56 144 64 144 74 Z" />
          <path d="M136 82 C154 84 162 76 156 68 C147 70 140 76 136 82 Z" />
        </g>

        <path
          d="M46 72 L90 86 L134 72 L126 92 L90 80 L54 92 Z"
          fill={`url(#igb-gold-${uid})`}
          stroke="#7A5518"
          strokeWidth="1.1"
        />
        <circle cx="90" cy="81" r="2.6" fill="#FFF3C4" />

        <path
          d="M36 66 L90 78 L144 66 L136 28 L90 38 L44 28 Z"
          fill="#184735"
          stroke={`url(#igb-gold-${uid})`}
          strokeWidth="1.6"
        />

        <path
          d="M41 62 C58 58 76 62 90 73 C104 62 122 58 139 62 L132 25 C116 22 101 26 90 35 C79 26 64 22 48 25 Z"
          fill={`url(#igb-page-${uid})`}
          stroke="#C8A257"
          strokeWidth="1.1"
        />
        <line x1="90" y1="35" x2="90" y2="73" stroke="#B99145" strokeWidth="1.2" />

        {[36, 44, 52].map((ly, i) => (
          <g key={ly} stroke="#C7A461" strokeWidth="1" strokeLinecap="round" opacity="0.75">
            <line x1={53 - i} y1={ly} x2={81} y2={ly + 5} />
            <line x1={99} y1={ly + 5} x2={127 + i} y2={ly} />
          </g>
        ))}

        <g transform="translate(118 42) rotate(-34)">
          <rect x="-2.4" y="-24" width="4.8" height="36" rx="2.2" fill="#174432" stroke={`url(#igb-gold-${uid})`} strokeWidth="1" />
          <rect x="-2.5" y="2" width="5" height="3.5" fill={`url(#igb-gold-${uid})`} />
          <path d="M-2.2 12 L0 21 L2.2 12 Z" fill={`url(#igb-gold-${uid})`} stroke="#7D5818" strokeWidth="0.7" />
        </g>
      </svg>
    </span>
  );
}

/**
 * Ornate Golden Moroccan Fanoos Hanging Lantern with warm candlelight glow halo
 */
export function HangingFanoosLantern({ side = 'left', className = '' }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <span
      className={`is-fanoos-lantern is-fanoos-${side}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 96 230" fill="none">
        <defs>
          <radialGradient id={`fanoos-glow-${uid}`} cx="50%" cy="56%" r="48%">
            <stop offset="0%" stopColor="#FFE89E" stopOpacity="0.68" />
            <stop offset="55%" stopColor="#E6B85C" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#E6B85C" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="48" cy="128" r="46" fill={`url(#fanoos-glow-${uid})`} />
        <line x1="48" y1="0" x2="48" y2="56" stroke="var(--is-accent)" strokeWidth="1.6" strokeDasharray="4 3" />
        <circle cx="48" cy="24" r="3" fill="var(--is-accent)" />
        <circle cx="48" cy="60" r="5" stroke="var(--is-accent)" strokeWidth="1.6" fill="var(--is-surface)" />
        <path
          d="M28 92 C28 74 37 66 48 63 C59 66 68 74 68 92 Z"
          fill="var(--is-accent)"
          fillOpacity="0.32"
          stroke="var(--is-accent)"
          strokeWidth="1.6"
        />
        <path d="M22 92 H74 L69 98 H27 Z" fill="var(--is-accent)" />
        <path
          d="M26 98 H70 L64 156 H32 Z"
          fill="#FFF7DC"
          fillOpacity="0.62"
          stroke="var(--is-accent)"
          strokeWidth="1.7"
        />
        <line x1="39" y1="98" x2="41" y2="156" stroke="var(--is-accent)" strokeWidth="1.1" opacity="0.75" />
        <line x1="57" y1="98" x2="55" y2="156" stroke="var(--is-accent)" strokeWidth="1.1" opacity="0.75" />
        <path
          d="M48 112 C54 122 54 134 48 140 C42 134 42 122 48 112 Z"
          fill="#FFE484"
          stroke="#D49B35"
          strokeWidth="1"
        />
        <path
          d="M32 156 L48 174 L64 156 Z"
          fill="var(--is-accent)"
          fillOpacity="0.38"
          stroke="var(--is-accent)"
          strokeWidth="1.5"
        />
        <line x1="48" y1="174" x2="48" y2="198" stroke="var(--is-accent)" strokeWidth="1.5" />
        <path d="M43 198 L48 216 L53 198 Z" fill="var(--is-accent)" />
      </svg>
    </span>
  );
}
