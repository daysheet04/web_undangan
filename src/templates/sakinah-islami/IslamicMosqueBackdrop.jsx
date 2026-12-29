import React from 'react';

const ASSET_BASE = '/assets/images/templates/sakinah-islami/';
const MOSQUE_SRC = `${ASSET_BASE}mosque-palace-painted.webp`;

const TIERS = [
  'is-tier-foundation',
  'is-tier-side-domes-l',
  'is-tier-side-domes-r',
  'is-tier-grand-dome',
  'is-tier-minaret-l',
  'is-tier-minaret-r',
  'is-tier-unified',
];

/**
 * Multi-Tier Bottom-to-Top Architectural Mosque Formation Backdrop (Section 1):
 * - Starts ONLY after the 2-layer curtains part open onto a clear horizon (never pops in already built!).
 * - Progressively constructs the Mosque tier-by-tier from bottom to top:
 *   1. Ground steps, main portal & arched colonnade gallery (y: 100% -> 65%)
 *   2. Left & right secondary domes & rooftop pavilions (y: 65% -> 40%)
 *   3. Grand central arabesque ribbed dome & golden crescent spire (y: 65% -> 9%)
 *   4. Twin soaring left & right royal minarets (y: 65% -> 0%)
 *   5. Seamless unified layer crossfade once construction completes.
 */
export default function IslamicMosqueBackdrop() {
  return (
    <div className="is-hero-mosque-backdrop" aria-hidden="true">
      <div className="is-mosque-dawn-glow" />
      <div className="is-mosque-scenic-wrap">
        {/* Intrinsic sizer preserves exact 760:461 aspect ratio for all stacked construction tiers */}
        <img
          src={MOSQUE_SRC}
          alt=""
          width={760}
          height={461}
          className="is-mosque-scenic-sizer"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          draggable={false}
        />
        {TIERS.map((tierClass) => (
          <img
            key={tierClass}
            src={MOSQUE_SRC}
            alt=""
            className={`is-mosque-tier ${tierClass}`}
            loading="eager"
            decoding="async"
            draggable={false}
          />
        ))}
      </div>
      <div className="is-mosque-horizon-fade" />
    </div>
  );
}
