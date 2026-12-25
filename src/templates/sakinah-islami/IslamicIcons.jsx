import React from 'react';

/**
 * Curated luxury Islamic wedding icons & architectural dividers inspired by
 * classic wedding icon sets (strictly Islamic: Mosque, Rings, Floral Arch,
 * Lantern, Guestbook, Gift Box, Walimah Plate, Dove, Bouquet — NO church/cross/alcohol).
 */

export function IsStarDivider({ variant = 'rub', className = '' }) {
  if (variant === 'crescent') {
    // Pure Botanical Twin Olive-Leaf & Pearl Flourish (ZERO stars!)
    return (
      <svg
        className={`is-svg-orn is-divider-crescent${className ? ` ${className}` : ''}`}
        viewBox="0 0 220 24"
        fill="none"
        aria-hidden="true"
      >
        <path d="M14 12H84M136 12H206" stroke="currentColor" strokeWidth="0.9" opacity="0.52" />
        <path
          d="M90 12C95 7 103 7 107 12C103 17 95 17 90 12Z"
          fill="currentColor"
          fillOpacity="0.18"
          stroke="currentColor"
          strokeWidth="0.9"
        />
        <path
          d="M130 12C125 7 117 7 113 12C117 17 125 17 130 12Z"
          fill="currentColor"
          fillOpacity="0.18"
          stroke="currentColor"
          strokeWidth="0.9"
        />
        <circle cx="110" cy="12" r="2.2" fill="currentColor" />
      </svg>
    );
  }
  // Clean Editorial Botanical Scroll Rule (ZERO rotated squares / ZERO stars!)
  return (
    <svg
      className={`is-svg-orn is-divider-rub${className ? ` ${className}` : ''}`}
      viewBox="0 0 220 22"
      fill="none"
      aria-hidden="true"
    >
      <path d="M16 11H88M132 11H204" stroke="currentColor" strokeWidth="0.85" opacity="0.5" />
      <path
        d="M92 11C97 6.5 104 6.5 110 11C116 6.5 123 6.5 128 11C123 15.5 116 15.5 110 11C104 15.5 97 15.5 92 11Z"
        stroke="currentColor"
        strokeWidth="0.95"
        opacity="0.8"
      />
      <circle cx="110" cy="11" r="1.9" fill="currentColor" />
    </svg>
  );
}

export function IsMihrabCrown({ className = '' }) {
  return (
    <svg
      className={`is-svg-orn is-mihrab-crown${className ? ` ${className}` : ''}`}
      viewBox="0 0 140 28"
      fill="none"
      aria-hidden="true"
    >
      <path d="M18 18H56M84 18H122" stroke="currentColor" strokeWidth="0.9" opacity="0.55" />
      <path d="M60 18C63 11 77 11 80 18" stroke="currentColor" strokeWidth="1" />
      <circle cx="70" cy="15" r="2" fill="currentColor" />
    </svg>
  );
}

export function IsCornerFiligree({ position = 'tl', className = '' }) {
  return (
    <svg
      className={`is-svg-orn is-corner-filigree is-${position}${className ? ` ${className}` : ''}`}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path d="M3 34V11C3 6.5 6.5 3 11 3H34" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
      <path d="M8 26V14C8 10.5 10.5 8 14 8H26" stroke="currentColor" strokeWidth="0.8" opacity="0.62" strokeLinecap="round" />
      <circle cx="8" cy="8" r="1.4" fill="currentColor" opacity="0.75" />
    </svg>
  );
}

export function IsRibbonBanner({ text, className = '' }) {
  return (
    <div className={`is-ribbon-banner${className ? ` ${className}` : ''}`}>
      <span className="is-ribbon-wing" aria-hidden="true" />
      <span className="is-ribbon-body">{text}</span>
      <span className="is-ribbon-wing" aria-hidden="true" />
    </div>
  );
}

/**
 * Rich Illustrated Emblems (48x48) inspired by the user's wedding icon sheets,
 * tailored 100% for Islamic weddings (Mosque, Rings, Floral Arch, Guestbook, Gift, Feast, Dove, Camera).
 */
export function IsEmblem({ name, className = '' }) {
  const cls = `is-emblem-svg${className ? ` ${className}` : ''}`;
  switch (name) {
    case 'mosque':
      return (
        <svg className={cls} viewBox="0 0 64 56" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {/* Crescent finial */}
          <path d="M33.2 4.5A3 3 0 1 0 33.2 10A2.3 2.3 0 1 1 33.2 4.5Z" fill="currentColor" stroke="none" />
          <line x1="32" y1="10" x2="32" y2="14" />
          {/* Grand central dome */}
          <path d="M19 30C19 20 25 14 32 14C39 14 45 20 45 30" />
          <path d="M23 30C23 22.5 27 17.5 32 17.5C37 17.5 41 22.5 41 30" opacity="0.45" strokeWidth="1" />
          {/* Side minarets */}
          <path d="M10 48V23L13 18L16 23V48" />
          <line x1="13" y1="14.5" x2="13" y2="18" />
          <path d="M48 48V23L51 18L54 23V48" />
          <line x1="51" y1="14.5" x2="51" y2="18" />
          <line x1="9" y1="26" x2="17" y2="26" />
          <line x1="47" y1="26" x2="55" y2="26" />
          {/* Main sanctuary base & Mihrab portal */}
          <path d="M16 30H48V48H16V30Z" />
          <path d="M27 48V38C27 34.8 29.4 33 32 31.6C34.6 33 37 34.8 37 38V48" />
          <path d="M20 48V41C20 39 21.5 38 23 38V48" opacity="0.7" />
          <path d="M41 48V38C42.5 38 44 39 44 41V48" opacity="0.7" />
          <line x1="6" y1="48" x2="58" y2="48" strokeWidth="1.9" />
        </svg>
      );
    case 'rings':
      return (
        <svg className={cls} viewBox="0 0 64 52" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="24" cy="30" r="13.5" />
          <circle cx="40" cy="30" r="13.5" />
          <circle cx="24" cy="30" r="10.2" opacity="0.35" strokeWidth="1" />
          <circle cx="40" cy="30" r="10.2" opacity="0.35" strokeWidth="1" />
          {/* Diamond crown */}
          <polygon points="24,8 29,12.5 24,17 19,12.5" fill="currentColor" fillOpacity="0.16" />
          <line x1="19" y1="12.5" x2="29" y2="12.5" />
        </svg>
      );
    case 'arch':
      return (
        <svg className={cls} viewBox="0 0 64 56" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {/* Floral pelaminan wedding arch */}
          <path d="M12 49V26C12 14.5 21 7 32 7C43 7 52 14.5 52 26V49" />
          <path d="M18 49V27C18 18.5 24 12.5 32 12.5C40 12.5 46 18.5 46 27V49" opacity="0.55" />
          {/* Draped silk curtains inside arch */}
          <path d="M18 24C22 30 22 38 18 48" strokeWidth="1.2" opacity="0.75" />
          <path d="M46 24C42 30 42 38 46 48" strokeWidth="1.2" opacity="0.75" />
          {/* Floral blooms crowning the arch */}
          <circle cx="32" cy="9.5" r="4" fill="currentColor" fillOpacity="0.18" />
          <circle cx="23.5" cy="12" r="3" fill="currentColor" fillOpacity="0.14" />
          <circle cx="40.5" cy="12" r="3" fill="currentColor" fillOpacity="0.14" />
          <circle cx="15" cy="22" r="2.6" fill="currentColor" fillOpacity="0.14" />
          <circle cx="49" cy="22" r="2.6" fill="currentColor" fillOpacity="0.14" />
          <line x1="7" y1="49" x2="57" y2="49" strokeWidth="1.8" />
        </svg>
      );
    case 'guestbook':
      return (
        <svg className={cls} viewBox="0 0 64 52" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {/* Open guestbook with quill pen */}
          <path d="M8 14C16 12 24 14 31 19V43C24 38 16 36 8 38V14Z" />
          <path d="M54 14C46 12 38 14 31 19V43C38 38 46 36 54 38V14Z" />
          <line x1="14" y1="22" x2="25" y2="24" opacity="0.55" />
          <line x1="14" y1="28" x2="25" y2="30" opacity="0.55" />
          <line x1="37" y1="24" x2="46" y2="22" opacity="0.55" />
          {/* Feather quill */}
          <path d="M42 30L56 10C58 7 54 4 51 8L40 28L39 33L42 30Z" fill="currentColor" fillOpacity="0.16" />
          <circle cx="13" cy="12" r="3.2" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case 'giftBox':
      return (
        <svg className={cls} viewBox="0 0 60 56" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="11" y="20" width="38" height="9" rx="2" />
          <rect x="14" y="29" width="32" height="20" rx="2" />
          <line x1="30" y1="20" x2="30" y2="49" />
          <path d="M30 20C23 20 18 14 21 10C24 7 29 12 30 20Z" fill="currentColor" fillOpacity="0.15" />
          <path d="M30 20C37 20 42 14 39 10C36 7 31 12 30 20Z" fill="currentColor" fillOpacity="0.15" />
        </svg>
      );
    case 'walimahFeast':
      return (
        <svg className={cls} viewBox="0 0 60 52" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {/* Fork left */}
          <path d="M12 13V22C12 24.2 13.6 26 15.5 26V41" />
          <line x1="15.5" y1="13" x2="15.5" y2="21" />
          <line x1="19" y1="13" x2="19" y2="22" />
          <path d="M19 22C19 24.2 17.4 26 15.5 26" />
          {/* Plate center with crescent heart */}
          <circle cx="31" cy="27" r="11.5" />
          <circle cx="31" cy="27" r="7.5" opacity="0.45" />
          <path d="M31 30.8C27.5 28.4 27 25.3 29 24.2C30.2 23.5 31 24.5 31 25.2C31 24.5 31.8 23.5 33 24.2C35 25.3 34.5 28.4 31 30.8Z" fill="currentColor" fillOpacity="0.22" />
          {/* Spoon right */}
          <path d="M48 25C45.5 25 44.5 22 44.5 18.5C44.5 15 46 13 48 13C50 13 51.5 15 51.5 18.5C51.5 22 50.5 25 48 25ZM48 25V41" />
        </svg>
      );
    case 'camera':
      return (
        <svg className={cls} viewBox="0 0 60 52" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M11 19H18L21 14H39L42 19H49C51.2 19 53 20.8 53 23V39C53 41.2 51.2 43 49 43H11C8.8 43 7 41.2 7 39V23C7 20.8 8.8 19 11 19Z" />
          <circle cx="30" cy="31" r="7.5" />
          <circle cx="30" cy="31" r="3.5" fill="currentColor" fillOpacity="0.2" />
          <circle cx="45" cy="24" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'dove':
      return (
        <svg className={cls} viewBox="0 0 64 52" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 34C22 33 28 29 33 21C35 17 40 14 45 15C44 18 46 21 50 22C46 25 44 31 38 35C31 40 21 41 12 38L18 33" />
          <path d="M29 24C23 18 16 14 10 15C14 21 18 26 24 29" fill="currentColor" fillOpacity="0.12" />
          <path d="M49 18L56 16M52 17C53 14 56 14 57 16" strokeWidth="1.2" opacity="0.75" />
          <circle cx="42" cy="18.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'lantern':
      return (
        <svg className={cls} viewBox="0 0 52 60" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="26" y1="4" x2="26" y2="11" />
          <circle cx="26" cy="13" r="2.2" />
          <path d="M18 21C18 17 22 15 26 15C30 15 34 17 34 21H18Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M16 21H36L34 43H18L16 21Z" />
          <path d="M22 43V29C22 26.2 24 24.5 26 23.5C28 24.5 30 26.2 30 29V43" opacity="0.65" />
          <path d="M18 43L26 51L34 43" fill="currentColor" fillOpacity="0.14" />
          <line x1="26" y1="51" x2="26" y2="56" />
        </svg>
      );
    case 'handshakeFloral':
    default:
      return (
        <svg className={cls} viewBox="0 0 64 52" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 28L21 20C23 18 26 18 28 20L35 26C37 28 36 31 33 32L25 36L16 32" />
          <path d="M52 28L43 20C40 18 36 18 33 21" />
          <path d="M35 26L45 33C47 35 45 38 42 37L34 32" />
          <path d="M24 12C27 7 37 7 40 12" opacity="0.65" />
          <circle cx="32" cy="8" r="2" fill="currentColor" stroke="none" />
          <path d="M22 42C26 45 38 45 42 42" opacity="0.55" />
        </svg>
      );
  }
}

export function IsMapCompass({ className = '' }) {
  return (
    <svg className={`is-svg-orn${className ? ` ${className}` : ''}`} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="22" stroke="currentColor" strokeWidth="0.9" opacity="0.55" />
      <circle cx="32" cy="32" r="14" stroke="currentColor" strokeWidth="0.85" opacity="0.4" />
      <circle cx="32" cy="32" r="3" fill="currentColor" />
    </svg>
  );
}

export function IsMapTrailCurve({ direction = 'ltr', className = '' }) {
  const path = direction === 'ltr'
    ? 'M 42 6 C 42 36, 278 24, 278 58'
    : 'M 278 6 C 278 36, 42 24, 42 58';
  return (
    <svg className={`is-map-trail-svg${className ? ` ${className}` : ''}`} viewBox="0 0 320 64" fill="none" aria-hidden="true">
      <path d={path} stroke="currentColor" strokeWidth="1.3" strokeDasharray="4 6" strokeLinecap="round" opacity="0.68" />
      <circle cx="160" cy="32" r="2.8" fill="currentColor" opacity="0.72" />
    </svg>
  );
}

export function IsUiIcon({ name, size = 16, className = '' }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.7',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    className,
  };
  switch (name) {
    case 'envelope':
      return (
        <svg {...props}>
          <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
          <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
        </svg>
      );
    case 'map':
      return (
        <svg {...props}>
          <path d="M12 21s6.5-5.8 6.5-11.5a6.5 6.5 0 1 0-13 0C5.5 15.2 12 21 12 21Z" />
          <path d="M12 11.4c-1.4-1-1.9-2.2-1-3 .7-.6 1.5-.1 1 .5.5-.6 1.3-1.1 2-.5.9.8.4 2-1 3Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'calendar':
      return (
        <svg {...props}>
          <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" />
          <path d="M8 2.5v4M16 2.5v4M3 9.5h18" />
          <path d="M12 17.5c-2.2-1.4-2.8-3.1-1.6-4.1.8-.6 1.6 0 1.6.6 0-.6.8-1.2 1.6-.6 1.2 1 .6 2.7-1.6 4.1Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'copy':
      return (
        <svg {...props}>
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M15 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4" />
        </svg>
      );
    case 'check':
      return (
        <svg {...props}>
          <path d="M4.5 12.5l5 5 10-11" />
        </svg>
      );
    case 'music':
      return (
        <svg {...props}>
          <path d="M9 18V5.5l11-2V16" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="17.5" cy="16" r="2.5" />
        </svg>
      );
    case 'share':
      return (
        <svg {...props}>
          <circle cx="18" cy="5" r="2.5" />
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="19" r="2.5" />
          <path d="M8.3 10.7l7.4-4.4M8.3 13.3l7.4 4.4" />
        </svg>
      );
    case 'close':
      return (
        <svg {...props}>
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      );
    case 'prev':
      return (
        <svg {...props}>
          <path d="M15 18l-6-6 6-6" />
        </svg>
      );
    case 'next':
      return (
        <svg {...props}>
          <path d="M9 18l6-6-6-6" />
        </svg>
      );
    default:
      return null;
  }
}
