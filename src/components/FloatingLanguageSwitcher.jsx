import React, { memo } from 'react';

function FloatingLanguageSwitcher({ lang = 'id', onChange }) {
  return (
    <div
      className="home-lang-float"
      role="group"
      aria-label={lang === 'en' ? 'Switch language' : 'Pilih bahasa'}
    >
      <span className="home-lang-globe" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      </span>
      <button
        type="button"
        className={`home-lang-btn${lang === 'id' ? ' is-active' : ''}`}
        aria-pressed={lang === 'id'}
        aria-label="Bahasa Indonesia"
        onClick={() => onChange?.('id')}
      >
        ID
      </button>
      <button
        type="button"
        className={`home-lang-btn${lang === 'en' ? ' is-active' : ''}`}
        aria-pressed={lang === 'en'}
        aria-label="English"
        onClick={() => onChange?.('en')}
      >
        EN
      </button>
    </div>
  );
}

export default memo(FloatingLanguageSwitcher);
