import React, { memo, useState, useEffect, useRef, useMemo } from 'react';
import { templatePhoneCoverUrl, defaultTemplateCover } from './TemplateCover.jsx';
import { templatePreviewPath } from '../lib/templateSlug.js';

const FALLBACK_HERO_TEMPLATES = [
  {
    code: 'java_vibes',
    name: 'Java Vibes',
    category: 'Javanese Botanical',
  },
  {
    code: 'lunara_azure',
    name: 'Lunara Azure',
    category: 'Porcelain Moon Garden',
  },
  {
    code: 'aurelia_grande',
    name: 'Aurelia Grande',
    category: 'Interactive 3D Ballroom',
  },
  {
    code: 'verdant_vow',
    name: 'Verdant Vow',
    category: 'Sage Garden 4D',
  },
  {
    code: 'vintage_classic',
    name: 'Vintage Classic',
    category: 'Vintage Editorial',
  },
  {
    code: 'sakinah_islami',
    name: 'Noor Sakinah',
    category: 'Islamic Royal',
  },
];

function HeroSlideItem({ slide, isActive, eager }) {
  const fallback = defaultTemplateCover(slide.code);
  const [source, setSource] = useState(slide.imageUrl);
  const imgRef = useRef(null);

  useEffect(() => {
    setSource(slide.imageUrl);
  }, [slide.imageUrl]);

  useEffect(() => {
    const el = imgRef.current;
    if (!el || !eager) return undefined;
    const decodeNow = () => { el.decode?.().catch(() => {}); };
    if (el.complete) decodeNow();
    else el.addEventListener('load', decodeNow, { once: true });
    return () => el.removeEventListener('load', decodeNow);
  }, [source, eager]);

  return (
    <div
      className={`hero-phone-slide ${isActive ? 'is-active' : ''}`}
      aria-hidden={!isActive}
    >
      <a
        href={templatePreviewPath(slide)}
        className="hero-phone-slide-link"
        tabIndex={isActive ? 0 : -1}
        aria-label={`Buka preview template ${slide.name}`}
      >
        <img
          ref={imgRef}
          src={source}
          alt={`Sampul template undangan pernikahan ${slide.name}`}
          width="236"
          height="472"
          className="hero-phone-slide-img"
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => {
            if (source !== fallback) setSource(fallback);
          }}
        />
      </a>
    </div>
  );
}

function HeroPhoneSlideshow({ templates = [], interval = 3500, viewLabel = 'Lihat', categoryFallback = 'Undangan Digital' }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [containerEl, setContainerEl] = useState(null);
  const touchStartX = useRef(null);
  const touchEndX = useRef(null);

  const slides = useMemo(() => {
    const list = Array.isArray(templates) && templates.length > 0 ? templates : FALLBACK_HERO_TEMPLATES;
    return list.map((item) => ({
      code: item.code,
      name: item.name || 'Daymoment',
      category: item.category || categoryFallback,
      imageUrl: templatePhoneCoverUrl(item),
    }));
  }, [templates, categoryFallback]);

  const total = slides.length;
  const safeIndex = total > 0 ? currentIndex % total : 0;
  const currentSlide = slides[safeIndex] || slides[0];

  // Pause slideshow timer when Hero scrolls out of view so scroll stays 60 FPS
  useEffect(() => {
    if (!containerEl || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        setIsVisible(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.05 },
    );
    io.observe(containerEl);
    return () => io.disconnect();
  }, [containerEl]);

  useEffect(() => {
    if (total <= 1 || isPaused || !isVisible) return undefined;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setCurrentIndex((prev) => (prev + 1) % total);
    }, interval);
    return () => clearInterval(timer);
  }, [total, isPaused, isVisible, interval]);

  const handleTouchStart = (e) => {
    setIsPaused(true);
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e) => {
    touchEndX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    setIsPaused(false);
    if (touchStartX.current === null || touchEndX.current === null) return;
    const delta = touchStartX.current - touchEndX.current;
    if (Math.abs(delta) > 36) {
      if (delta > 0) {
        setCurrentIndex((prev) => (prev + 1) % total);
      } else {
        setCurrentIndex((prev) => (prev - 1 + total) % total);
      }
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  if (!slides.length) return null;

  const prevIndex = (safeIndex - 1 + total) % total;
  const nextIndex = (safeIndex + 1) % total;

  return (
    <div
      ref={setContainerEl}
      className="hero-phone-slideshow"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      aria-label="Slideshow template undangan aktif"
    >
      {slides.map((slide, index) => {
        const shouldMount = total <= 2 || index === safeIndex || index === prevIndex || index === nextIndex;
        if (!shouldMount) return null;
        return (
          <HeroSlideItem
            key={slide.code || index}
            slide={slide}
            isActive={index === safeIndex}
            eager={index === safeIndex || index === nextIndex}
          />
        );
      })}

      <div className="hero-phone-gradient" aria-hidden="true" />

      {currentSlide && (
        <div className="hero-phone-overlay">
          <a
            href={templatePreviewPath(currentSlide)}
            className="hero-phone-badge"
            aria-label={`Lihat template ${currentSlide.name}`}
          >
            <div className="hero-phone-badge-text">
              <span className="hero-phone-badge-category">{currentSlide.category}</span>
              <strong className="hero-phone-badge-title">{currentSlide.name}</strong>
            </div>
            <span className="hero-phone-badge-cta">
              {viewLabel}
              <svg viewBox="0 0 20 20" fill="currentColor" width="12" height="12" aria-hidden="true">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
            </span>
          </a>

          {total > 1 && (
            <div className="hero-phone-dots" role="tablist" aria-label="Indikator slide template">
              {slides.map((slide, idx) => (
                <button
                  key={slide.code || idx}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`Buka slide template ${slide.name}`}
                  className={`hero-phone-dot ${idx === safeIndex ? 'is-active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setCurrentIndex(idx);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default memo(HeroPhoneSlideshow);
