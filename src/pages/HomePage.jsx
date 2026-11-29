import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Layout, Loading, ErrorState } from '../components/Layout.jsx';
import { money } from '../lib/api.js';
import { useRemote } from '../lib/hooks.js';
import TemplateCover from '../components/TemplateCover.jsx';
import HeroPhoneSlideshow from '../components/HeroPhoneSlideshow.jsx';
import FeedbackSection from '../components/FeedbackSection.jsx';
import FloatingWhatsAppWidget from '../components/FloatingWhatsAppWidget.jsx';
import { templatePreviewPath, templateSlug } from '../lib/templateSlug.js';
import './home-animations.css';

const GMAIL_COMPOSE_URL = 'https://mail.google.com/mail/?view=cm&fs=1&to=daymoment7%40gmail.com&su=Tanya%20%2F%20Order%20Undangan%20Digital%20Daymoment&body=Halo%20Tim%20Daymoment%2C%0A%0ASaya%20ingin%20bertanya%20atau%20memesan%20undangan%20digital%20Daymoment.%20Mohon%20informasinya%20ya.%20Terima%20kasih!';

const STEPS_HEADING_TEXT = 'Pesan Undanganmu Dalam 3 Langkah';

const steps = [
  ['01', 'Pilih Template', 'Temukan template yang paling mewakili karakter dan momen hari bahagiamu.'],
  ['02', 'Lengkapi Undanganmu', 'Isi detail pengantin, jadwal acara, galeri cerita, hingga daftar tamu dan amplop digital sesuai momen spesialmu.'],
  ['03', 'Saatnya Berbagi', 'Bagikan undangan pernikahanmu kepada orang tersayang dan ajak mereka hadir dimomen yang paling berarti bagimu'],
];

const TemplateCard = memo(function TemplateCard({ template, eager, hidden, orderIndex = 0 }) {
  const slug = templateSlug(template);
  return (
    <article
      className="template-card"
      id={`template-card-${slug}`}
      hidden={hidden}
      data-card-order={orderIndex}
    >
      <TemplateCover
        template={template}
        eager={eager}
      />
      <div className="template-card-body">
        <div className="template-meta">
          <span>{template.category}</span>
          <span>{template.package_count} paket</span>
        </div>
        <h3>{template.name}</h3>
        <p>{template.description}</p>
        {template.starting_price && <p className="template-starting-price">Mulai {money(template.starting_price)}</p>}
        <div className="card-actions">
          <a className="button button-secondary" href={templatePreviewPath(template)}>Lihat Preview</a>
          <a className="button button-primary" href={`/order?template=${encodeURIComponent(slug)}`}>Pilih Template</a>
        </div>
      </div>
    </article>
  );
});

function normalizeCategoryFilter(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const cleaned = raw.replace(/\btemplates?\b/gi, '').replace(/\s{2,}/g, ' ').trim();
  const label = cleaned || raw;
  return { key: label.toLowerCase(), label };
}

const TemplateCatalogSection = memo(function TemplateCatalogSection({ templates, loading, error }) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [headingEl, setHeadingEl] = useState(null);
  const [gridEl, setGridEl] = useState(null);
  const [headerRevealed, setHeaderRevealed] = useState(false);
  const [headerSettled, setHeaderSettled] = useState(false);
  const [filterCycle, setFilterCycle] = useState(0);

  // Observe catalog heading separately with strict bottom inset so it triggers on actual scroll
  useEffect(() => {
    if (!headingEl) return undefined;
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      setHeaderRevealed(true);
      setHeaderSettled(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setHeaderRevealed(true);
          io.disconnect();
        }
      },
      { threshold: 0.25, rootMargin: '0px 0px -14% 0px' },
    );
    io.observe(headingEl);
    return () => io.disconnect();
  }, [headingEl]);

  useEffect(() => {
    if (!headerRevealed) return undefined;
    const t = window.setTimeout(() => setHeaderSettled(true), 820);
    return () => window.clearTimeout(t);
  }, [headerRevealed]);

  // Observe EACH visible template card individually so cards only animate as you scroll to them,
  // and stagger one-by-one even when multiple cards enter together (zero React re-renders)
  useEffect(() => {
    if (!gridEl || loading) return undefined;
    const cards = [...gridEl.querySelectorAll('.template-card:not([hidden])')];
    if (!cards.length) return undefined;

    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      cards.forEach((card) => card.classList.add('is-visible', 'is-settled'));
      return undefined;
    }

    const timers = [];
    const io = new IntersectionObserver(
      (entries) => {
        const entering = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => Number(a.target.dataset.cardOrder || 0) - Number(b.target.dataset.cardOrder || 0));

        entering.forEach((entry, batchIdx) => {
          const card = entry.target;
          const delayMs = batchIdx * 170;
          card.style.setProperty('--reveal-d', `${delayMs}ms`);
          card.classList.add('is-visible');
          io.unobserve(card);
          const timer = window.setTimeout(() => {
            card.classList.add('is-settled');
          }, 720 + delayMs);
          timers.push(timer);
        });
      },
      { threshold: 0.16, rootMargin: '0px 0px -14% 0px' },
    );

    cards.forEach((card) => io.observe(card));
    return () => {
      io.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [gridEl, loading, filterCycle, templates.length]);

  const categories = useMemo(() => {
    const map = new Map();
    for (const template of templates) {
      const normalized = normalizeCategoryFilter(template?.category);
      if (!normalized) continue;
      if (!map.has(normalized.key)) {
        map.set(normalized.key, { ...normalized, count: 1 });
      } else {
        map.get(normalized.key).count += 1;
      }
    }
    return [...map.values()];
  }, [templates]);

  useEffect(() => {
    if (selectedCategory !== 'all' && categories.length > 0 && !categories.some((c) => c.key === selectedCategory)) {
      setSelectedCategory('all');
    }
  }, [selectedCategory, categories]);

  const visibleCount = useMemo(() => {
    if (selectedCategory === 'all') return templates.length;
    return templates.reduce(
      (count, template) => (normalizeCategoryFilter(template?.category)?.key === selectedCategory ? count + 1 : count),
      0,
    );
  }, [templates, selectedCategory]);

  const handleSelectCategory = (key) => {
    if (key === selectedCategory) return;
    setSelectedCategory(key);
    setFilterCycle((c) => c + 1);
  };

  let visibleOrder = 0;

  return (
    <section
      className={`templates-section anim-catalog${headerRevealed ? ' is-header-revealed' : ''}${headerSettled ? ' is-header-settled' : ''}`}
      id="templates"
    >
      <div ref={setHeadingEl} className="section-heading">
        <span className="eyebrow">Koleksi pilihan Daymoment</span>
        <h2>Ingin desain simpel, romantis, atau mewah?</h2>
        <p>Temukan desain undangan yang cocok dengan kalian</p>
      </div>
      {!loading && !error && templates.length > 0 && (
        <div className="template-category-filter-wrap">
          <div
            className="template-category-filter"
            role="tablist"
            aria-label="Filter kategori template"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              data-template-category="all"
              className={`template-category-pill${selectedCategory === 'all' ? ' is-active' : ''}`}
              onClick={() => handleSelectCategory('all')}
            >
              <span>All</span>
              <small>{templates.length}</small>
            </button>
            {categories.map((cat) => (
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.key}
                data-template-category={cat.key}
                key={cat.key}
                className={`template-category-pill${selectedCategory === cat.key ? ' is-active' : ''}`}
                onClick={() => handleSelectCategory(cat.key)}
              >
                <span>{cat.label}</span>
                <small>{cat.count}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      {loading ? <Loading /> : error ? <ErrorState error={error} /> : (
        <div key={filterCycle} ref={setGridEl} className="template-grid">
          {!templates.length && (
            <div className="template-empty">
              <span>01</span>
              <h3>Template pertama sedang disiapkan</h3>
              <p>Koleksi baru akan hadir di area ini.</p>
            </div>
          )}
          {templates.length > 0 && visibleCount === 0 && (
            <div className="template-empty">
              <span>00</span>
              <h3>Belum ada template pada kategori ini</h3>
              <p>Pilih kategori lain atau tampilkan semua desain undangan.</p>
              <button type="button" className="button button-secondary" onClick={() => handleSelectCategory('all')}>
                Tampilkan semua
              </button>
            </div>
          )}
          {templates.map((template, index) => {
            const isHidden = selectedCategory !== 'all'
              && normalizeCategoryFilter(template?.category)?.key !== selectedCategory;
            const orderIndex = isHidden ? 0 : visibleOrder++;
            return (
              <TemplateCard
                key={template.id}
                template={template}
                eager={index < 6}
                hidden={isHidden}
                orderIndex={orderIndex}
              />
            );
          })}
        </div>
      )}
    </section>
  );
});

const StepsSection = memo(function StepsSection() {
  const [activeStep, setActiveStep] = useState(null);
  const [sectionEl, setSectionEl] = useState(null);
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(false);
  const typedTextRef = useRef(null);

  useEffect(() => {
    if (!sectionEl) return undefined;
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      setStarted(true);
      setDone(true);
      if (typedTextRef.current) typedTextRef.current.textContent = STEPS_HEADING_TEXT;
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setStarted(true);
          io.disconnect();
        }
      },
      { threshold: 0.28, rootMargin: '0px 0px -18% 0px' },
    );
    io.observe(sectionEl);
    return () => io.disconnect();
  }, [sectionEl]);

  // Zero-re-render rAF typewriter typing directly into a single DOM text node
  useEffect(() => {
    if (!started || done) return undefined;
    const node = typedTextRef.current;
    if (!node) return undefined;
    const len = STEPS_HEADING_TEXT.length;
    const msPerChar = 34;
    let rafId = 0;
    let startTime = 0;
    let lastCount = -1;

    const tick = (now) => {
      if (!startTime) startTime = now;
      const count = Math.min(len, Math.floor((now - startTime) / msPerChar));
      if (count !== lastCount) {
        lastCount = count;
        node.textContent = STEPS_HEADING_TEXT.slice(0, count);
      }
      if (count < len) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDone(true);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [started, done]);

  return (
    <section
      ref={setSectionEl}
      className={`steps-section anim-typewriter${started ? ' is-started' : ''}${done ? ' is-done' : ''}`}
      id="cara-kerja"
    >
      <div className="section-heading">
        <span className="eyebrow">Langkah Pemesanan</span>
        <h2 aria-label={STEPS_HEADING_TEXT}>
          <span className="steps-type-wrap">
            <span className="steps-type-ghost" aria-hidden="true">{STEPS_HEADING_TEXT}</span>
            <span className="steps-type-live" aria-hidden="true">
              <span ref={typedTextRef} />
              <span className={`steps-type-caret${done ? ' is-done' : ''}`} />
            </span>
          </span>
        </h2>
      </div>
      <div className="steps-grid">
        {steps.map((step, idx) => {
          const isActive = activeStep === step[0];
          return (
            <article
              key={step[0]}
              className={isActive ? 'is-active' : ''}
              style={{ '--step-i': idx }}
              tabIndex={0}
              onClick={() => setActiveStep((prev) => (prev === step[0] ? null : step[0]))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveStep((prev) => (prev === step[0] ? null : step[0]));
                }
              }}
            >
              <span className="step-number">{step[0]}</span>
              <div>
                <h3 className="step-type-title">{step[1]}</h3>
                <p className="step-type-desc">{step[2]}</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
});

export default function HomePage() {
  const { data, loading, error } = useRemote('/api/templates');
  const templates = data?.templates || [];
  const [heroEl, setHeroEl] = useState(null);
  const [heroOffscreen, setHeroOffscreen] = useState(false);
  const [glintDone, setGlintDone] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setGlintDone(true), 1950);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!heroEl || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        setHeroOffscreen(!entries[0]?.isIntersecting);
      },
      { threshold: 0.02 },
    );
    io.observe(heroEl);
    return () => io.disconnect();
  }, [heroEl]);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return undefined;

    let userMoved = false;
    const markUserMoved = () => {
      userMoved = true;
    };
    window.addEventListener('wheel', markUserMoved, { passive: true, once: true });
    window.addEventListener('touchstart', markUserMoved, { passive: true, once: true });

    let frameTwo = 0;
    const frameOne = window.requestAnimationFrame(() => {
      frameTwo = window.requestAnimationFrame(() => {
        if (!userMoved) {
          const target = document.getElementById(hash)
            || (!loading && hash.startsWith('template-card-') ? document.getElementById('templates') : null);
          target?.scrollIntoView({ behavior: 'auto', block: 'start' });
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(frameOne);
      if (frameTwo) window.cancelAnimationFrame(frameTwo);
      window.removeEventListener('wheel', markUserMoved);
      window.removeEventListener('touchstart', markUserMoved);
    };
  }, [loading]);

  const scrollToSection = (e, id) => {
    e.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  return <Layout className="homepage" title="Daymoment — Undangan Pernikahan Digital Elegan & Personal">
    <section
      ref={setHeroEl}
      className={`hero anim-hero-enter${heroOffscreen ? ' is-hero-offscreen' : ''}${glintDone ? ' is-glint-done' : ''}`}
    >
      <div className="hero-copy">
        <span className="eyebrow">Undangan Untuk Momen Yang Indah</span>
        <h1>Bagikan Setiap Momen, Dengan Undangan <em>Yang Berkesan</em></h1>
        <p>Temukan Desain Favorit, Edit Sesuai Kebutuhan dan Bagikan Undangan Dengan Satu Tautan</p>
        <div className="hero-actions" >
          <a className="button button-primary" href="#templates" onClick={(e) => scrollToSection(e, 'templates')}>Pilih Template</a>
          <a className="text-link" href="#cara-kerja" onClick={(e) => scrollToSection(e, 'cara-kerja')}>Langkah Pemesanan <span>→</span></a>
        </div>
      </div>

      <div className="hero-visual" aria-label="Preview undangan digital Daymoment">
        <span className="hero-petal petal-one" />
        <span className="hero-petal petal-two" />
        <span className="hero-petal petal-three" />
        <div className="hero-arch">
          <div className="hero-mirror-sheen" aria-hidden="true" />
          <svg className="hero-mirror-glint" viewBox="0 0 44 44" fill="none" aria-hidden="true">
            <defs>
              <radialGradient id="dmGlintGlowA" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="45%" stopColor="#9ce5e1" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#0e8388" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="22" cy="22" r="18" fill="url(#dmGlintGlowA)" />
            <path d="M22 2 L24.8 19.2 L42 22 L24.8 24.8 L22 42 L19.2 24.8 L2 22 L19.2 19.2 Z" fill="#ffffff" />
          </svg>
          <svg className="hero-mirror-glint is-second" viewBox="0 0 44 44" fill="none" aria-hidden="true">
            <defs>
              <radialGradient id="dmGlintGlowB" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
                <stop offset="50%" stopColor="#9ce5e1" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#0e8388" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="22" cy="22" r="16" fill="url(#dmGlintGlowB)" />
            <path d="M22 4 L24.5 19.5 L40 22 L24.5 24.5 L22 40 L19.5 24.5 L4 22 L19.5 19.5 Z" fill="#ffffff" />
          </svg>
          <span>made for<br />your story</span>
        </div>
        <div className="phone-mockup hero-phone">
          <div className="phone-speaker" />
          <div className="hero-phone-screen">
            <HeroPhoneSlideshow templates={templates} />
          </div>
        </div>
        <div className="floating-note note-one"><span>✦</span><div><small>Siap dibagikan</small><b>Untuk hari bahagia</b></div></div>
        <div className="floating-note note-two"><span>♡</span><div><small>Dibuat personal</small><b>Seperti kisah kalian</b></div></div>
      </div>
    </section>

    <TemplateCatalogSection templates={templates} loading={loading} error={error} />

    <StepsSection />

    <FeedbackSection />

    <footer className="site-footer" role="contentinfo">
      <a className="brand brand-light brand-wordmark-footer" href="/" aria-label="Daymoment, kembali ke beranda">
        <img className="brand-logo brand-logo-wordmark" src="/assets/images/brand/daymoment-logo-white.webp" alt="Daymoment" width="136" height="48" loading="lazy" decoding="async" />
      </a>
      <div className="footer-socials" aria-label="Media sosial Daymoment">
        <a className="footer-social-link" href="https://www.instagram.com/daymoment_id" target="_blank" rel="noopener noreferrer" aria-label="Instagram Daymoment">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
            <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
          </svg>
          <span>Instagram</span>
        </a>
        <a className="footer-social-link" href="https://tiktok.com/@daymoment.id" target="_blank" rel="noopener noreferrer" aria-label="TikTok Daymoment">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.82 4.48 6.3 6.3 0 0 0 1.86-4.48V8.72a8.16 8.16 0 0 0 4.91 1.63V6.9a4.85 4.85 0 0 1-1-.21z" />
          </svg>
          <span>TikTok</span>
        </a>
        <a className="footer-social-link" href="https://wa.me/6285111451135" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Daymoment">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            <path d="M17.472 14.382c-.301-.15-1.78-.879-2.056-.98-.276-.1-.477-.15-.678.15-.2.301-.778.98-.954 1.18-.175.2-.351.226-.652.075-.301-.15-1.272-.469-2.423-1.496-.895-.798-1.5-1.783-1.676-2.084-.175-.301-.019-.464.132-.614.136-.135.301-.351.451-.527.151-.176.201-.301.302-.502.1-.2.05-.376-.026-.526-.075-.15-.677-1.633-.928-2.238-.244-.59-.493-.51-.677-.52l-.578-.01c-.2 0-.527.076-.803.377-.276.301-1.054 1.03-1.054 2.513s1.08 2.913 1.23 3.114c.15.2 2.125 3.245 5.148 4.552.719.31 1.28.496 1.718.636.722.23 1.378.198 1.898.12.579-.087 1.78-.727 2.03-1.43.251-.703.251-1.305.176-1.43-.075-.125-.276-.201-.577-.351zM12.042 21.67A9.63 9.63 0 0 1 7.12 20.33l-.352-.209-3.666.962.978-3.573-.23-.366a9.63 9.63 0 1 1 8.192 4.526zm0-17.67a8.03 8.03 0 0 0-6.953 12.067l.38.605-.584 2.132 2.18-.572.587.348a8.03 8.03 0 1 0 3.99-14.58z" />
          </svg>
          <span>WhatsApp</span>
        </a>
        <a className="footer-social-link" href={GMAIL_COMPOSE_URL} target="_blank" rel="noopener noreferrer" aria-label="Email Daymoment via Gmail">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
          </svg>
          <span>Email</span>
        </a>
      </div>
      <small>© {new Date().getFullYear()} Daymoment. Semua hak dilindungi.</small>
    </footer>

    <FloatingWhatsAppWidget />
  </Layout>;
}
