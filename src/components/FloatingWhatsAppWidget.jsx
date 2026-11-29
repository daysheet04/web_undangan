import React, { memo, useEffect, useRef, useState } from 'react';

const WA_PHONE = '6285111451135';
const DEFAULT_WA_MESSAGE = 'Halo Admin Daymoment, saya ingin bertanya tentang undangan pernikahan digital Daymoment.';

const QUICK_CHIPS = [
  {
    label: 'Tanya harga',
    text: 'Halo Admin Daymoment, boleh minta info daftar harga paket undangan digitalnya?',
  },
  {
    label: 'Cara pesan',
    text: 'Halo Admin Daymoment, saya tertarik pesan undangan digital. Bagaimana cara pemesanannya?',
  },
  {
    label: 'Konsultasi tema',
    text: 'Halo Admin Daymoment, saya ingin konsultasi pilihan tema undangan yang cocok untuk acara saya.',
  },
];

function WhatsAppLogo({ size = 26 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.301-.15-1.78-.879-2.056-.98-.276-.1-.477-.15-.678.15-.2.301-.778.98-.954 1.18-.175.2-.351.226-.652.075-.301-.15-1.272-.469-2.423-1.496-.895-.798-1.5-1.783-1.676-2.084-.175-.301-.019-.464.132-.614.136-.135.301-.351.451-.527.151-.176.201-.301.302-.502.1-.2.05-.376-.026-.526-.075-.15-.677-1.633-.928-2.238-.244-.59-.493-.51-.677-.52l-.578-.01c-.2 0-.527.076-.803.377-.276.301-1.054 1.03-1.054 2.513s1.08 2.913 1.23 3.114c.15.2 2.125 3.245 5.148 4.552.719.31 1.28.496 1.718.636.722.23 1.378.198 1.898.12.579-.087 1.78-.727 2.03-1.43.251-.703.251-1.305.176-1.43-.075-.125-.276-.201-.577-.351zM12.042 21.67A9.63 9.63 0 0 1 7.12 20.33l-.352-.209-3.666.962.978-3.573-.23-.366a9.63 9.63 0 1 1 8.192 4.526zm0-17.67a8.03 8.03 0 0 0-6.953 12.067l.38.605-.584 2.132 2.18-.572.587.348a8.03 8.03 0 1 0 3.99-14.58z" />
    </svg>
  );
}

function FloatingWhatsAppWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(DEFAULT_WA_MESSAGE);
  const widgetRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handlePointerDownOutside = (e) => {
      if (widgetRef.current && !widgetRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDownOutside);
    const focusTimer = window.setTimeout(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    }, 60);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDownOutside);
      window.clearTimeout(focusTimer);
    };
  }, [isOpen]);

  const handleSend = (e) => {
    e?.preventDefault();
    const message = draft.trim() || DEFAULT_WA_MESSAGE;
    const url = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div ref={widgetRef} className="home-wa-widget" aria-live="polite">
      {isOpen ? (
        <div
          className="home-wa-popup"
          role="dialog"
          aria-label="Chat WhatsApp Daymoment"
        >
          <div className="home-wa-popup-header">
            <div className="home-wa-popup-brand">
              <span className="home-wa-popup-avatar" aria-hidden="true">
                <WhatsAppLogo size={20} />
              </span>
              <div>
                <strong>Admin Daymoment</strong>
                <small><i className="home-wa-online-dot" aria-hidden="true" />Online • Balas cepat</small>
              </div>
            </div>
            <button
              type="button"
              className="home-wa-close-btn"
              onClick={() => setIsOpen(false)}
              aria-label="Tutup kotak pesan WhatsApp"
            >
              ×
            </button>
          </div>

          <div className="home-wa-popup-body">
            <div className="home-wa-bubble">
              Halo! Tulis pesanmu di bawah atau pilih topik cepat, lalu klik <b>Kirim</b> untuk lanjut ke WhatsApp.
            </div>

            <div className="home-wa-chips" role="group" aria-label="Pilihan pesan cepat">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  className="home-wa-chip"
                  onClick={() => {
                    setDraft(chip.text);
                    textareaRef.current?.focus();
                  }}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <form className="home-wa-popup-form" onSubmit={handleSend}>
            <label htmlFor="home-wa-message" className="home-wa-sr-only">
              Tulis pesan WhatsApp
            </label>
            <textarea
              ref={textareaRef}
              id="home-wa-message"
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Tulis pesan untuk Admin Daymoment..."
            />
            <div className="home-wa-form-footer">
              <small>Lanjut langsung ke WhatsApp</small>
              <button type="submit" className="home-wa-send-btn">
                <span>Kirim</span>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                  <path d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z" />
                </svg>
              </button>
            </div>
          </form>
        </div>
      ) : (
        <button
          type="button"
          className="home-wa-float"
          onClick={() => setIsOpen(true)}
          aria-label="Chat WhatsApp Daymoment"
          aria-expanded="false"
        >
          <WhatsAppLogo size={28} />
        </button>
      )}
    </div>
  );
}

export default memo(FloatingWhatsAppWidget);
