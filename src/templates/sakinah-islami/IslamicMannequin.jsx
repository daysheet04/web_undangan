import React, { useId, useMemo } from 'react';
import { ISLAMIC_CONFIG_DEFAULTS, mixIslamicHex } from '../../lib/islamicThemeConfig.js';

function derivePalette(primaryHex, accentHex, hijabHex) {
  const primary = primaryHex || ISLAMIC_CONFIG_DEFAULTS.attire_color;
  const accent = accentHex || ISLAMIC_CONFIG_DEFAULTS.attire_accent;
  const hijab = hijabHex || ISLAMIC_CONFIG_DEFAULTS.attire_hijab;
  return {
    primary,
    primaryDark: mixIslamicHex(primary, '#0B0B0D', 0.28),
    primaryDeep: mixIslamicHex(primary, '#050608', 0.44),
    primaryLight: mixIslamicHex(primary, '#FFFFFF', 0.2),
    accent,
    accentLight: mixIslamicHex(accent, '#FFF8DC', 0.36),
    accentDark: mixIslamicHex(accent, '#4A3410', 0.32),
    hijab,
    hijabShade: mixIslamicHex(hijab, '#8C7B65', 0.16),
    hijabDeep: mixIslamicHex(hijab, '#5E4F3D', 0.28),
    skin: '#EBCAB1',
    skinShade: '#D7AE90',
    creamBgTop: 'var(--is-surface, #FCFDF9)',
    creamBgBottom: 'var(--is-surface-soft, #ECF1E8)',
  };
}

function Bouquet({ cx, cy, scale = 1, p }) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
      {/* Olive & eucalyptus leaves */}
      <g fill="#4E6D55" opacity="0.92">
        <ellipse cx="-22" cy="-2" rx="11" ry="4.5" transform="rotate(-32 -22 -2)" />
        <ellipse cx="22" cy="-2" rx="11" ry="4.5" transform="rotate(32 22 -2)" />
        <ellipse cx="-16" cy="11" rx="9" ry="4" transform="rotate(-55 -16 11)" />
        <ellipse cx="16" cy="11" rx="9" ry="4" transform="rotate(55 16 11)" />
        <ellipse cx="0" cy="-14" rx="5" ry="10" />
      </g>
      <g fill="#739278" opacity="0.85">
        <ellipse cx="-14" cy="-10" rx="8" ry="3.6" transform="rotate(-48 -14 -10)" />
        <ellipse cx="14" cy="-10" rx="8" ry="3.6" transform="rotate(48 14 -10)" />
      </g>
      {/* Bouquet wrap ribbon */}
      <path
        d="M-9 8 L0 26 L9 8 Z"
        fill={p.hijab}
        stroke={p.accent}
        strokeWidth="1.1"
      />
      <path d="M-7 13 Q0 16 7 13" fill="none" stroke={p.accent} strokeWidth="1.5" />
      {/* Cream & blush roses */}
      <circle cx="-11" cy="0" r="8" fill="#FAF4E8" stroke="#E2D3BC" strokeWidth="0.9" />
      <path d="M-14 -1 C-12 -5 -8 -4 -9 0 C-10 3 -14 2 -13 -1" fill="none" stroke="#CFAF82" strokeWidth="1" />
      <circle cx="11" cy="0" r="8" fill="#FAF4E8" stroke="#E2D3BC" strokeWidth="0.9" />
      <path d="M8 -1 C10 -5 14 -4 13 0 C12 3 8 2 9 -1" fill="none" stroke="#CFAF82" strokeWidth="1" />
      <circle cx="0" cy="-6" r="9.5" fill="#FFFDF8" stroke="#E4D4BA" strokeWidth="1" />
      <path d="M-4 -6 C-2 -11 4 -10 3 -5 C2 -1 -3 -2 -2 -6" fill="none" stroke={p.accent} strokeWidth="1.1" />
      <circle cx="-5" cy="7" r="6.5" fill="#F4E3D7" stroke="#DFC4B2" strokeWidth="0.8" />
      <circle cx="6" cy="7" r="6.5" fill="#F4E3D7" stroke="#DFC4B2" strokeWidth="0.8" />
      {/* Tiny gold baby's breath dots */}
      <circle cx="-18" cy="-8" r="1.8" fill={p.accentLight} />
      <circle cx="18" cy="-8" r="1.8" fill={p.accentLight} />
      <circle cx="0" cy="-18" r="1.8" fill={p.accentLight} />
    </g>
  );
}

function GroomHeadpiece({ style, p }) {
  if (style === 'jawa') {
    // Blangkon Jawa
    return (
      <g>
        <path
          d="M-21 -12 C-22 -30 -12 -39 0 -39 C12 -39 22 -30 21 -12 C14 -16 -14 -16 -21 -12 Z"
          fill={p.primaryDeep}
          stroke={p.accent}
          strokeWidth="1.2"
        />
        <path
          d="M-19 -17 C-8 -23 8 -23 19 -17"
          fill="none"
          stroke={p.accent}
          strokeWidth="1.6"
          strokeDasharray="3 2"
        />
        <path
          d="M-16 -25 C-6 -30 6 -30 16 -25"
          fill="none"
          stroke={p.accentLight}
          strokeWidth="1.1"
          opacity="0.7"
        />
        <circle cx="0" cy="-16" r="2.8" fill={p.accent} />
      </g>
    );
  }
  if (style === 'minang') {
    // Saluak / Deta Minang
    return (
      <g>
        <path
          d="M-23 -11 L-27 -33 C-16 -38 -6 -32 0 -41 C7 -33 17 -38 26 -31 L22 -11 C12 -15 -12 -15 -23 -11 Z"
          fill={p.primaryDark}
          stroke={p.accent}
          strokeWidth="1.4"
        />
        <path d="M-23 -19 C-10 -24 10 -24 23 -19" fill="none" stroke={p.accent} strokeWidth="2.2" />
        <path d="M-21 -27 C-8 -31 8 -31 21 -27" fill="none" stroke={p.accentLight} strokeWidth="1.3" />
        <polygon points="0,-24 4,-19 0,-14 -4,-19" fill={p.accentLight} />
      </g>
    );
  }
  if (style === 'melayu') {
    // Tanjak Melayu Songket
    return (
      <g>
        <path
          d="M-21 -11 L-23 -31 C-14 -37 3 -33 17 -45 L24 -25 L21 -11 C11 -15 -11 -15 -21 -11 Z"
          fill={p.primaryDark}
          stroke={p.accent}
          strokeWidth="1.3"
        />
        <path d="M-21 -18 C-6 -24 10 -22 22 -28" fill="none" stroke={p.accent} strokeWidth="2.2" />
        <path d="M-18 -25 C-5 -29 7 -28 18 -36" fill="none" stroke={p.accentLight} strokeWidth="1.1" />
        {/* Crescent pin */}
        <circle cx="-6" cy="-18" r="3" fill={p.accentLight} />
        <circle cx="-4.8" cy="-18.6" r="2.4" fill={p.primaryDark} />
      </g>
    );
  }
  // Peci Beludru (Sunda & Syar'i)
  return (
    <g>
      <path
        d="M-20 -11 L-18 -33 C-10 -37 10 -37 18 -33 L20 -11 C10 -14 -10 -14 -20 -11 Z"
        fill={style === 'sunda' ? p.primaryDeep : '#1C1E22'}
        stroke={p.accent}
        strokeWidth="1.2"
      />
      <path d="M-19 -15 C-8 -18 8 -18 19 -15" fill="none" stroke={p.accent} strokeWidth="1.8" />
      {style === 'sunda' && <polygon points="0,-26 4.5,-21 0,-16 -4.5,-21" fill={p.accentLight} />}
    </g>
  );
}

function GroomFigure({ x, y, scale = 1, style, p, patternId }) {
  const showSash = style === 'melayu' || style === 'minang' || style === 'sunda';
  const showSampin = style === 'melayu' || style === 'minang';
  const showJarik = style === 'jawa' || style === 'sunda';
  const isSyari = style === 'syari';

  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {/* Soft ground shadow */}
      <ellipse cx="0" cy="236" rx="54" ry="8" fill={p.primaryDeep} opacity="0.12" />

      {/* Trousers / Lower garment */}
      <path
        d="M-28 118 L-26 232 L-5 232 L-1 154 L3 154 L7 232 L28 232 L30 118 Z"
        fill={p.primaryDeep}
      />
      {/* Shoes */}
      <ellipse cx="-16" cy="234" rx="14" ry="5" fill="#1E1B18" />
      <ellipse cx="18" cy="234" rx="14" ry="5" fill="#1E1B18" />

      {/* Neck & Faceless Head */}
      <rect x="-8" y="-3" width="16" height="22" rx="7" fill={p.skinShade} />
      <path d="M-8 14 Q0 21 8 14 L8 6 L-8 6 Z" fill={p.skin} />
      {/* Ears */}
      <ellipse cx="-17" cy="-10" rx="3.2" ry="5.5" fill={p.skinShade} />
      <ellipse cx="17" cy="-10" rx="3.2" ry="5.5" fill={p.skinShade} />
      {/* Faceless head silhouette */}
      <path
        d="M-17 -18 C-17 -31 -10 -37 0 -37 C10 -37 17 -31 17 -18 C17 -4 11 8 0 10 C-11 8 -17 -4 -17 -18 Z"
        fill={p.skin}
      />
      <GroomHeadpiece style={style} p={p} />

      {/* Torso / Coat / Beskap / Baju Melayu */}
      <path
        d="M-12 16 L-44 27 C-51 30 -54 38 -53 48 L-47 124 L-33 124 L-33 64 L-31 128 L31 128 L33 64 L33 124 L47 124 L53 48 C54 38 51 30 44 27 L12 16 Z"
        fill={p.primary}
        stroke={p.primaryDark}
        strokeWidth="1.2"
      />

      {/* Shoulder highlights & tailoring crease */}
      <path d="M-40 31 L-31 124" stroke={p.primaryDark} strokeWidth="1.4" opacity="0.5" fill="none" />
      <path d="M40 31 L31 124" stroke={p.primaryDark} strokeWidth="1.4" opacity="0.5" fill="none" />

      {/* Mandarin collar / lapel */}
      {isSyari ? (
        <>
          <path d="M-12 16 L0 54 L12 16 Z" fill={p.hijab} />
          <path d="M-12 16 L-21 36 L-3 56 L0 54 Z" fill={p.primaryDark} stroke={p.accent} strokeWidth="0.9" />
          <path d="M12 16 L21 36 L3 56 L0 54 Z" fill={p.primaryDark} stroke={p.accent} strokeWidth="0.9" />
          {/* Pocket square */}
          <polygon points="14,52 25,52 22,45 16,47" fill={p.accentLight} />
        </>
      ) : (
        <>
          <path
            d="M-13 14 C-6 21 6 21 13 14 L15 24 C6 30 -6 30 -15 24 Z"
            fill={p.primaryDark}
            stroke={p.accent}
            strokeWidth="1.2"
          />
          <line x1="0" y1="26" x2="0" y2="112" stroke={p.accent} strokeWidth="1.3" opacity="0.82" />
          {[36, 48, 60, 72, 84].map((by) => (
            <circle key={by} cx="0" cy={by} r="2.1" fill={p.accentLight} />
          ))}
        </>
      )}

      {/* Gold cuff embroidery */}
      <rect x="-47" y="114" width="14" height="6" rx="1.5" fill={p.accent} opacity="0.88" />
      <rect x="33" y="114" width="14" height="6" rx="1.5" fill={p.accent} opacity="0.88" />

      {/* Jawa beskap gold chain & keris accent */}
      {style === 'jawa' && (
        <g>
          <path d="M-2 52 Q12 68 23 58" fill="none" stroke={p.accentLight} strokeWidth="1.5" />
          <circle cx="23" cy="58" r="2.6" fill={p.accent} />
          {/* Keris hilt at waist */}
          <path d="M-22 104 L-8 118 L-12 123 L-26 109 Z" fill={p.accent} stroke={p.accentDark} strokeWidth="0.8" />
        </g>
      )}

      {/* Diagonal Songket Sash (Melayu, Minang, Sunda) */}
      {showSash && (
        <g>
          <path
            d="M-32 23 L-14 19 L30 112 L10 118 Z"
            fill={`url(#${patternId})`}
            stroke={p.accent}
            strokeWidth="1.3"
          />
          <line x1="-26" y1="22" x2="18" y2="115" stroke={p.accentLight} strokeWidth="1" opacity="0.7" />
        </g>
      )}

      {/* Sampin Songket (Melayu & Minang) */}
      {showSampin && (
        <g>
          <path
            d="M-33 108 L33 108 L36 168 L-36 168 Z"
            fill={`url(#${patternId})`}
            stroke={p.accent}
            strokeWidth="1.5"
          />
          <line x1="-34" y1="114" x2="34" y2="114" stroke={p.accentLight} strokeWidth="1.6" />
          <line x1="-35" y1="162" x2="35" y2="162" stroke={p.accentLight} strokeWidth="1.6" />
        </g>
      )}

      {/* Jarik Batik Wrap (Jawa & Sunda) */}
      {showJarik && (
        <g>
          <path
            d="M-32 114 L32 114 L34 226 L-34 226 Z"
            fill={p.primaryDark}
            stroke={p.accent}
            strokeWidth="1.3"
          />
          <path
            d="M-32 114 L32 114 L34 226 L-34 226 Z"
            fill={`url(#${patternId})`}
            opacity="0.78"
          />
          <path d="M-32 114 L32 114 L32 124 L-32 124 Z" fill={p.accent} opacity="0.86" />
        </g>
      )}

      {/* Hands folded politely in front */}
      <ellipse cx="-8" cy="126" rx="7.5" ry="5.5" fill={p.skin} />
      <ellipse cx="7" cy="126" rx="7.5" ry="5.5" fill={p.skinShade} />
    </g>
  );
}

function BrideHeadpiece({ style, p }) {
  if (style === 'sunda') {
    // Mahkota Siger Sunda + Ronce Melati
    return (
      <g>
        <path
          d="M-24 -22 C-22 -34 -12 -39 0 -49 C12 -39 22 -34 24 -22 C16 -27 8 -28 0 -25 C-8 -28 -16 -27 -24 -22 Z"
          fill={p.accent}
          stroke={p.accentDark}
          strokeWidth="1"
        />
        <path
          d="M-16 -28 C-9 -34 -4 -37 0 -43 C4 -37 9 -34 16 -28"
          fill="none"
          stroke={p.accentLight}
          strokeWidth="1.3"
        />
        <circle cx="0" cy="-35" r="2.6" fill="#FFFDF5" />
        <circle cx="-11" cy="-29" r="1.9" fill="#FFFDF5" />
        <circle cx="11" cy="-29" r="1.9" fill="#FFFDF5" />
        {/* Ronce Melati cascading right */}
        <g fill="#FFFDF7" stroke="#E0D6C4" strokeWidth="0.6">
          {[0, 9, 18, 27, 36, 45, 54].map((dy, idx) => (
            <ellipse key={dy} cx={22 + (idx % 2) * 2} cy={-16 + dy} rx="3.2" ry="4.4" />
          ))}
        </g>
      </g>
    );
  }
  if (style === 'minang') {
    // Suntiang Emas Minang
    return (
      <g>
        <path
          d="M-36 -18 C-34 -44 -19 -58 0 -61 C19 -58 34 -44 36 -18 C24 -26 12 -29 0 -29 C-12 -29 -24 -26 -36 -18 Z"
          fill={p.accent}
          stroke={p.accentDark}
          strokeWidth="1.1"
        />
        {/* Radial floral tiers of Suntiang */}
        {[-26, -18, -10, 0, 10, 18, 26].map((dx) => (
          <circle
            key={dx}
            cx={dx}
            cy={-35 - (28 - Math.abs(dx)) * 0.55}
            r="4.2"
            fill={p.accentLight}
            stroke={p.accentDark}
            strokeWidth="0.7"
          />
        ))}
        {[-18, -9, 0, 9, 18].map((dx) => (
          <circle key={`in-${dx}`} cx={dx} cy={-31 - (18 - Math.abs(dx)) * 0.3} r="3" fill="#FFF7DF" />
        ))}
      </g>
    );
  }
  if (style === 'jawa') {
    // Cunduk Mentul + Ronce Melati over Hijab
    return (
      <g>
        {[-14, -7, 0, 7, 14].map((dx, i) => (
          <g key={dx}>
            <line
              x1={dx * 0.65}
              y1="-33"
              x2={dx * 1.15}
              y2={-46 - (i === 2 ? 4 : i === 1 || i === 3 ? 2 : 0)}
              stroke={p.accent}
              strokeWidth="1.1"
            />
            <circle
              cx={dx * 1.15}
              cy={-46 - (i === 2 ? 4 : i === 1 || i === 3 ? 2 : 0)}
              r="3"
              fill={p.accentLight}
              stroke={p.accentDark}
              strokeWidth="0.6"
            />
          </g>
        ))}
        <path d="M-17 -26 Q0 -34 17 -26" fill="none" stroke={p.accent} strokeWidth="2.4" />
        <g fill="#FFFDF7" stroke="#DFD5C3" strokeWidth="0.6">
          {[0, 9, 18, 27, 36].map((dy) => (
            <ellipse key={dy} cx="21" cy={-16 + dy} rx="3.1" ry="4.2" />
          ))}
        </g>
      </g>
    );
  }
  // Melayu & Modern Syar'i Pearl Tiara
  return (
    <g>
      <path
        d="M-16 -27 C-10 -36 -4 -40 0 -42 C4 -40 10 -36 16 -27 C8 -30 -8 -30 -16 -27 Z"
        fill={p.accentLight}
        stroke={p.accent}
        strokeWidth="1.1"
      />
      <circle cx="0" cy="-37" r="2.4" fill="#FFFFFF" />
      <circle cx="-8" cy="-32" r="1.7" fill="#FFFFFF" />
      <circle cx="8" cy="-32" r="1.7" fill="#FFFFFF" />
    </g>
  );
}

function BrideFigure({ x, y, scale = 1, style, p, patternId }) {
  const showSelendang = style === 'melayu' || style === 'minang';
  const showBatikSkirt = style === 'jawa' || style === 'sunda';
  const isSyari = style === 'syari';

  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {/* Ground shadow */}
      <ellipse cx="0" cy="236" rx="58" ry="8" fill={p.primaryDeep} opacity="0.12" />

      {/* Flowing Bridal Veil behind silhouette */}
      <path
        d="M-23 -18 C-40 18 -49 95 -58 228 C-24 238 24 238 58 228 C49 95 40 18 23 -18 Z"
        fill={p.hijab}
        opacity={isSyari ? '0.82' : '0.62'}
        stroke={p.accent}
        strokeWidth="0.8"
      />

      {/* Skirt / Dress lower silhouette */}
      {isSyari ? (
        <path
          d="M-26 96 C-36 138 -48 188 -54 234 C-20 241 20 241 54 234 C48 188 36 138 26 96 Z"
          fill={p.primary}
          stroke={p.primaryDark}
          strokeWidth="1.2"
        />
      ) : (
        <path
          d="M-26 102 L-38 232 C-16 237 16 237 38 232 L26 102 Z"
          fill={showBatikSkirt ? p.primaryDark : p.primary}
          stroke={p.accent}
          strokeWidth="1.2"
        />
      )}

      {/* Songket / Batik skirt pattern */}
      {!isSyari && (
        <path
          d="M-26 104 L-37 230 C-15 235 15 235 37 230 L26 104 Z"
          fill={`url(#${patternId})`}
          opacity={showBatikSkirt ? '0.78' : '0.45'}
        />
      )}

      {/* Decorative bottom dress gold embroidery border */}
      <path
        d={isSyari ? 'M-52 224 C-18 231 18 231 52 224' : 'M-36 222 C-14 227 14 227 36 222'}
        fill="none"
        stroke={p.accent}
        strokeWidth="2.4"
      />

      {/* Bodice / Kebaya / Baju Kurung */}
      <path
        d="M-14 14 L-36 28 C-42 33 -44 43 -41 62 L-33 114 L-23 114 L-22 68 L-26 116 C-12 124 12 124 26 116 L22 68 L23 114 L33 114 L41 62 C44 43 42 33 36 28 L14 14 Z"
        fill={p.primary}
        stroke={p.primaryDark}
        strokeWidth="1.1"
      />

      {/* Kebaya vertical embroidery & gold necklace */}
      <path d="M-12 22 Q0 36 12 22" fill="none" stroke={p.accentLight} strokeWidth="2.2" />
      <path d="M-8 26 Q0 38 8 26" fill="none" stroke={p.accent} strokeWidth="1.4" />
      <line x1="0" y1="36" x2="0" y2="112" stroke={p.accent} strokeWidth="1.2" opacity="0.72" />

      {/* Diagonal Songket Selendang for Melayu & Minang */}
      {showSelendang && (
        <path
          d="M-31 24 L-16 20 L31 132 L14 138 Z"
          fill={`url(#${patternId})`}
          stroke={p.accent}
          strokeWidth="1.2"
          opacity="0.92"
        />
      )}

      {/* Hijab drape over shoulders (modest syar'i coverage) */}
      <path
        d="M-21 -14 C-22 -30 -12 -39 0 -39 C12 -39 22 -30 21 -14 C23 2 29 22 33 44 C15 58 -15 58 -33 44 C-29 22 -23 2 -21 -14 Z"
        fill={p.hijab}
        stroke={p.hijabShade}
        strokeWidth="1.1"
      />
      {/* Hijab fold shading */}
      <path d="M-24 24 Q0 38 24 24" fill="none" stroke={p.hijabShade} strokeWidth="1.3" opacity="0.65" />
      <path d="M-29 39 Q0 52 29 39" fill="none" stroke={p.accent} strokeWidth="1" opacity="0.5" />

      {/* Faceless oval face framed gracefully by hijab */}
      <path
        d="M-13 -16 C-13 -26 -7 -31 0 -31 C7 -31 13 -26 13 -16 C13 -4 8 6 0 7 C-8 6 -13 -4 -13 -16 Z"
        fill={p.skin}
      />

      {/* Adat Headpiece / Crown */}
      <BrideHeadpiece style={style} p={p} />

      {/* Hands holding bouquet */}
      <ellipse cx="-12" cy="99" rx="6.5" ry="4.5" fill={p.skin} />
      <ellipse cx="12" cy="99" rx="6.5" ry="4.5" fill={p.skinShade} />
      <Bouquet cx={0} cy={96} scale={1.06} p={p} />
    </g>
  );
}

export default function IslamicMannequin({
  variant = 'couple', // 'couple' | 'bride' | 'groom'
  attireStyle = ISLAMIC_CONFIG_DEFAULTS.attire_style,
  attireColor = ISLAMIC_CONFIG_DEFAULTS.attire_color,
  attireAccent = ISLAMIC_CONFIG_DEFAULTS.attire_accent,
  attireHijab = ISLAMIC_CONFIG_DEFAULTS.attire_hijab,
  className = '',
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const p = useMemo(
    () => derivePalette(attireColor, attireAccent, attireHijab),
    [attireColor, attireAccent, attireHijab],
  );
  const bgGradId = `im-bg-${uid}`;
  const songketId = `im-songket-${uid}`;
  const archGlowId = `im-glow-${uid}`;

  const viewBox = variant === 'couple' ? '0 0 360 440' : '0 0 300 400';

  return (
    <svg
      viewBox={viewBox}
      className={`is-mannequin-svg${className ? ` ${className}` : ''}`}
      role="img"
      aria-label={
        variant === 'bride'
          ? 'Ilustrasi pengantin wanita busana adat Islami'
          : variant === 'groom'
          ? 'Ilustrasi pengantin pria busana adat Islami'
          : 'Ilustrasi kedua mempelai busana adat Islami'
      }
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={bgGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.creamBgTop} />
          <stop offset="100%" stopColor={p.creamBgBottom} />
        </linearGradient>
        <radialGradient id={archGlowId} cx="50%" cy="38%" r="55%">
          <stop offset="0%" stopColor={p.accentLight} stopOpacity="0.28" />
          <stop offset="70%" stopColor={p.accent} stopOpacity="0.06" />
          <stop offset="100%" stopColor={p.accent} stopOpacity="0" />
        </radialGradient>
        <pattern id={songketId} width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill={p.primaryDark} />
          <polygon points="8,1 15,8 8,15 1,8" fill="none" stroke={p.accent} strokeWidth="1" opacity="0.78" />
          <polygon points="8,4.5 11.5,8 8,11.5 4.5,8" fill={p.accentLight} opacity="0.65" />
          <circle cx="0" cy="0" r="1.1" fill={p.accent} opacity="0.65" />
          <circle cx="16" cy="16" r="1.1" fill={p.accent} opacity="0.65" />
        </pattern>
      </defs>

      {/* Warm archival background */}
      <rect width="100%" height="100%" fill={`url(#${bgGradId})`} />
      <rect width="100%" height="100%" fill={`url(#${archGlowId})`} />

      {/* Clean Rectangular Rounded Double-Line Mushaf Backdrop (no curved dome lines!) */}
      {variant === 'couple' ? (
        <g>
          <rect
            x="22"
            y="22"
            width="316"
            height="396"
            rx="16"
            fill={p.accentLight}
            fillOpacity="0.1"
            stroke={p.accent}
            strokeOpacity="0.36"
            strokeWidth="1.4"
          />
          <rect
            x="31"
            y="31"
            width="298"
            height="378"
            rx="12"
            fill="none"
            stroke={p.accent}
            strokeOpacity="0.22"
            strokeWidth="0.9"
          />
        </g>
      ) : (
        <g>
          <rect
            x="20"
            y="20"
            width="260"
            height="360"
            rx="15"
            fill={p.accentLight}
            fillOpacity="0.1"
            stroke={p.accent}
            strokeOpacity="0.36"
            strokeWidth="1.4"
          />
          <rect
            x="28"
            y="28"
            width="244"
            height="344"
            rx="11"
            fill="none"
            stroke={p.accent}
            strokeOpacity="0.22"
            strokeWidth="0.9"
          />
        </g>
      )}

      {/* Subtle botanical floor sprigs */}
      <g opacity="0.34" fill={p.accent}>
        <circle cx={variant === 'couple' ? 78 : 54} cy={variant === 'couple' ? 396 : 366} r="2.2" />
        <circle cx={variant === 'couple' ? 282 : 246} cy={variant === 'couple' ? 396 : 366} r="2.2" />
      </g>

      {/* Render Mannequin(s) */}
      {variant === 'couple' && (
        <>
          <GroomFigure x={126} y={142} scale={1.06} style={attireStyle} p={p} patternId={songketId} />
          <BrideFigure x={232} y={154} scale={1.01} style={attireStyle} p={p} patternId={songketId} />
        </>
      )}
      {variant === 'groom' && (
        <GroomFigure x={150} y={120} scale={1.12} style={attireStyle} p={p} patternId={songketId} />
      )}
      {variant === 'bride' && (
        <BrideFigure x={150} y={124} scale={1.1} style={attireStyle} p={p} patternId={songketId} />
      )}
    </svg>
  );
}
