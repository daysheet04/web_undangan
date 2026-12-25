import React, { useId, useState } from 'react';
import IslamicMannequin from '../templates/sakinah-islami/IslamicMannequin.jsx';
import {
  ISLAMIC_ATTIRE_COLOR_PRESETS,
  ISLAMIC_ATTIRE_STYLES,
  ISLAMIC_CONFIG_DEFAULTS,
  ISLAMIC_SURAH_PRESETS,
  normalizeIslamicConfig,
  resolveIslamicSurah,
} from '../lib/islamicThemeConfig.js';

export default function IslamicCustomizer({
  value,
  onChange,
  open,
  onToggleOpen,
  defaultOpen = true,
  compact = false,
  id = 'islamicCustomizer',
}) {
  const config = normalizeIslamicConfig(value);
  const headingId = useId();
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isControlled = typeof onToggleOpen === 'function';
  const isOpen = isControlled ? Boolean(open) : internalOpen;

  const togglePanel = () => {
    if (isControlled) onToggleOpen(!isOpen);
    else setInternalOpen((prev) => !prev);
  };

  const patch = (updates) => {
    onChange(normalizeIslamicConfig({ ...config, ...updates }));
  };

  const handleReset = () => {
    onChange({ ...ISLAMIC_CONFIG_DEFAULTS });
  };

  const activeSurah = resolveIslamicSurah(config);
  const isNoPhoto = config.photo_mode === 'illustration';
  const isCustomSurah = config.surah_preset === 'custom';

  return (
    <section
      id={id}
      className={`vc-color-card is-customizer-card${compact ? ' is-compact' : ''}${isOpen ? ' is-open' : ' is-collapsed'}`}
      aria-labelledby={headingId}
      data-islamic-customizer
    >
      <div className="vc-color-header">
        <div className="vc-color-header-copy">
          <span className="vc-color-pill-tag is-pill-emerald">Khusus Tema Islami · Noor Sakinah</span>
          <h3 id={headingId} className="vc-color-title">
            Surah Al-Qur&rsquo;an, Mode Foto &amp; Busana Adat
          </h3>
          <p className="vc-color-subtitle">
            Pilih ayat Al-Qur&rsquo;an bawaan atau tulis sendiri, serta pilih tampilan Pakai Foto atau Tanpa Foto dengan ilustrasi busana adat.
          </p>
        </div>

        <div className="vc-color-header-actions">
          <button
            type="button"
            className="vc-color-btn-ghost"
            onClick={handleReset}
            title="Kembalikan pengaturan Islami ke bawaan"
          >
            Reset
          </button>
          <button
            type="button"
            className="vc-color-btn-toggle"
            onClick={togglePanel}
            aria-expanded={isOpen}
          >
            {isOpen ? 'Sembunyikan' : 'Atur Fitur Islami'}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="vc-color-body is-customizer-body">
          {/* ============================================================== */}
          {/* 1. MODE FOTO vs TANPA FOTO (ILUSTRASI ADAT / MANNEQUIN)        */}
          {/* ============================================================== */}
          <div className="vc-color-block">
            <div className="vc-color-block-head">
              <strong>1. Tampilan Bingkai Mempelai (Foto / Tanpa Foto)</strong>
              <span>Pilih apakah bingkai undangan menampilkan foto asli atau ilustrasi syar&rsquo;i tanpa foto</span>
            </div>

            <div className="is-mode-grid" role="radiogroup" aria-label="Mode foto undangan">
              <button
                type="button"
                role="radio"
                aria-checked={isNoPhoto}
                className={`is-mode-option${isNoPhoto ? ' is-active' : ''}`}
                onClick={() => patch({ photo_mode: 'illustration' })}
                data-is-photo-mode-btn="illustration"
              >
                <span className="is-mode-icon" aria-hidden="true">🕌</span>
                <span className="is-mode-copy">
                  <strong>Tanpa Foto (Ilustrasi Adat)</strong>
                  <small>Semua bingkai menggunakan mannequin busana adat Islami atau ilustrasi pilihan Anda.</small>
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={!isNoPhoto}
                className={`is-mode-option${!isNoPhoto ? ' is-active' : ''}`}
                onClick={() => patch({ photo_mode: 'photo' })}
                data-is-photo-mode-btn="photo"
              >
                <span className="is-mode-icon" aria-hidden="true">📷</span>
                <span className="is-mode-copy">
                  <strong>Pakai Foto Asli</strong>
                  <small>Menampilkan foto cover, foto mempelai pria/wanita, dan galeri foto asli di bingkai Islami.</small>
                </span>
              </button>
            </div>

            {isNoPhoto && (
              <div className="is-nophoto-studio">
                <div className="is-source-tabs">
                  <button
                    type="button"
                    className={`is-source-tab${config.illustration_source === 'mannequin' ? ' is-active' : ''}`}
                    onClick={() => patch({ illustration_source: 'mannequin' })}
                  >
                    Mannequin Adat Bawaan
                  </button>
                  <button
                    type="button"
                    className={`is-source-tab${config.illustration_source === 'upload' ? ' is-active' : ''}`}
                    onClick={() => patch({ illustration_source: 'upload' })}
                  >
                    ⬆️ Upload Ilustrasi Sendiri
                  </button>
                </div>

                {config.illustration_source === 'upload' ? (
                  <div className="is-upload-hint-box">
                    <strong>Mode Upload Ilustrasi / Mannequin Sendiri Aktif</strong>
                    <p>
                      Unggah gambar ilustrasi/mannequin Anda pada bagian <b>Foto Cover</b>, <b>Foto Wanita</b>, dan <b>Foto Pria</b> di langkah <b>Cerita &amp; Foto</b>. Jika salah satu belum diunggah, sistem otomatis memakai mannequin adat bawaan.
                    </p>
                  </div>
                ) : (
                  <div className="is-mannequin-editor">
                    <div className="is-mannequin-preview-card">
                      <div className="is-mannequin-preview-frame">
                        <IslamicMannequin
                          variant="couple"
                          attireStyle={config.attire_style}
                          attireColor={config.attire_color}
                          attireAccent={config.attire_accent}
                          attireHijab={config.attire_hijab}
                        />
                      </div>
                      <small>Pratinjau Busana Adat</small>
                    </div>

                    <div className="is-mannequin-controls">
                      <div className="is-sub-label">Pilih Adat Pakaian Pengantin</div>
                      <div className="is-attire-grid">
                        {ISLAMIC_ATTIRE_STYLES.map((item) => {
                          const active = config.attire_style === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              className={`is-attire-btn${active ? ' is-active' : ''}`}
                              onClick={() => patch({ attire_style: item.id })}
                              aria-pressed={active}
                            >
                              <strong>{item.name}</strong>
                              <small>{item.subtitle}</small>
                            </button>
                          );
                        })}
                      </div>

                      <div className="is-sub-label" style={{ marginTop: '12px' }}>
                        Pilih Warna Busana Adat
                      </div>
                      <div className="is-attire-swatches">
                        {ISLAMIC_ATTIRE_COLOR_PRESETS.map((preset) => {
                          const active =
                            config.attire_color.toUpperCase() === preset.color.toUpperCase() &&
                            config.attire_accent.toUpperCase() === preset.accent.toUpperCase();
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              className={`is-attire-swatch-btn${active ? ' is-active' : ''}`}
                              onClick={() =>
                                patch({
                                  attire_color: preset.color,
                                  attire_accent: preset.accent,
                                  attire_hijab: preset.hijab,
                                })
                              }
                              aria-pressed={active}
                            >
                              <span className="is-attire-dots" aria-hidden="true">
                                <i style={{ backgroundColor: preset.color }} />
                                <i style={{ backgroundColor: preset.accent }} />
                                <i style={{ backgroundColor: preset.hijab }} />
                              </span>
                              <span>{preset.name}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="is-attire-custom-pickers">
                        <label className="is-mini-color-picker">
                          <span>Baju Utama</span>
                          <input
                            type="color"
                            value={config.attire_color}
                            onChange={(e) => patch({ attire_color: e.target.value.toUpperCase() })}
                          />
                        </label>
                        <label className="is-mini-color-picker">
                          <span>Aksen / Emas</span>
                          <input
                            type="color"
                            value={config.attire_accent}
                            onChange={(e) => patch({ attire_accent: e.target.value.toUpperCase() })}
                          />
                        </label>
                        <label className="is-mini-color-picker">
                          <span>Hijab / Veil</span>
                          <input
                            type="color"
                            value={config.attire_hijab}
                            onChange={(e) => patch({ attire_hijab: e.target.value.toUpperCase() })}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ============================================================== */}
          {/* 2. SURAH & AYAT AL-QUR'AN (DEFAULT PRESET ATAU CUSTOM SENDIRI) */}
          {/* ============================================================== */}
          <div className="vc-color-block">
            <div className="vc-color-block-head">
              <strong>2. Surah &amp; Ayat Al-Qur&rsquo;an</strong>
              <span>Pilih ayat default dari kami atau tulis surah &amp; terjemahan pilihan Anda sendiri</span>
            </div>

            <div className="is-surah-grid" role="list">
              {ISLAMIC_SURAH_PRESETS.map((surah) => {
                const active = config.surah_preset === surah.id;
                return (
                  <button
                    key={surah.id}
                    type="button"
                    role="listitem"
                    className={`is-surah-chip${active ? ' is-active' : ''}`}
                    onClick={() => patch({ surah_preset: surah.id })}
                    aria-pressed={active}
                    data-is-surah={surah.id}
                  >
                    <strong>{surah.label}</strong>
                    <small>{active ? 'Aktif' : surah.badge}</small>
                  </button>
                );
              })}

              <button
                type="button"
                role="listitem"
                className={`is-surah-chip is-surah-chip-custom${isCustomSurah ? ' is-active' : ''}`}
                onClick={() => patch({ surah_preset: 'custom' })}
                aria-pressed={isCustomSurah}
                data-is-surah="custom"
              >
                <strong>✏️ Custom Sendiri</strong>
                <small>{isCustomSurah ? 'Aktif' : 'Tulis Ayat'}</small>
              </button>
            </div>

            {isCustomSurah ? (
              <div className="is-custom-surah-fields">
                <label className="is-custom-field">
                  <span>Nama Surah / Sumber (contoh: QS. Al-Baqarah · Ayat 187)</span>
                  <input
                    type="text"
                    maxLength={140}
                    value={config.custom_surah_name}
                    onChange={(e) => patch({ custom_surah_name: e.target.value })}
                    placeholder="Contoh: QS. Ar-Rum · Ayat 21"
                  />
                </label>
                <label className="is-custom-field">
                  <span>Teks Arab (opsional — boleh dikosongkan)</span>
                  <textarea
                    rows={2}
                    dir="rtl"
                    maxLength={800}
                    value={config.custom_surah_arabic}
                    onChange={(e) => patch({ custom_surah_arabic: e.target.value })}
                    placeholder="تكتب الآية هنا..."
                  />
                </label>
                <label className="is-custom-field">
                  <span>Terjemahan / Kutipan Doa</span>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={config.custom_surah_text}
                    onChange={(e) => patch({ custom_surah_text: e.target.value })}
                    placeholder="Tuliskan arti ayat atau doa pilihan Anda..."
                  />
                </label>
              </div>
            ) : (
              <div className="is-surah-preview-box">
                {activeSurah.arabic && (
                  <p className="is-surah-preview-arabic" dir="rtl" lang="ar">
                    {activeSurah.arabic}
                  </p>
                )}
                <p className="is-surah-preview-trans">&ldquo;{activeSurah.translation}&rdquo;</p>
                <span className="is-surah-preview-ref">{activeSurah.reference}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
