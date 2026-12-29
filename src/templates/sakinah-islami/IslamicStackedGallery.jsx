import React, { useEffect, useRef, useState } from 'react';
import IslamicMannequin from './IslamicMannequin.jsx';
import { IsStarDivider } from './IslamicIcons.jsx';
import { RealFloralCluster } from './IslamicSwayingBotanicals.jsx';

const ISLAMIC_STACK_KEEPSAKES = Object.freeze([
  {
    kind: 'mannequin',
    eyebrow: 'Lembar · 01',
    title: 'Ikatan Suci Pernikahan',
    caption: 'Menyatukan dua hati dalam naungan ridho Allah SWT',
  },
  {
    kind: 'doa',
    eyebrow: 'Lembar · 02',
    arabic: 'بَارَكَ اللَّهُ لَكَ وَبَارَكَ عَلَيْكَ وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ',
    title: 'Doa Keberkahan',
    text: 'Semoga Allah memberkahi kalian di waktu bahagia maupun sulit, dan menghimpun kalian berdua dalam kebaikan.',
    ref: 'HR. Abu Dawud & Tirmidzi',
  },
  {
    kind: 'doa',
    eyebrow: 'Lembar · 03',
    arabic: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ',
    title: 'Penyejuk Mata & Hati',
    text: 'Ya Tuhan kami, anugerahkanlah kepada kami pasangan dan keturunan sebagai penyejuk hati kami.',
    ref: 'QS. Al-Furqan · 74',
  },
  {
    kind: 'doa',
    eyebrow: 'Lembar · 04',
    arabic: 'وَمِنْ كُلِّ شَيْءٍ خَلَقْنَا زَوْجَيْنِ لَعَلَّكُمْ تَذَكَّرُونَ',
    title: 'Sakinah, Mawaddah, Warahmah',
    text: 'Semoga rumah tangga yang dibangun senantiasa dilimpahi ketenteraman, cinta kasih, dan rahmat-Nya.',
    ref: 'QS. Adz-Dzariyat · 49',
  },
]);

// Subtle organic stack rotations for cards peeking behind the top card
const STACK_TILTS = [0, 3.2, -3.4, 2.2];

/**
 * Interactive Stacked Swipe-Up Photo Deck ("Foto Bertumpuk, Digeser-geser ke Atas"):
 * - Cards are visibly stacked in 3D depth with organic tilts.
 * - Drag/swipe UPWARD (touch or mouse) or tap "Geser ke Atas" to flick the front photo
 *   smoothly UP and cycle it to the back of the stack!
 * - Drag/swipe DOWNWARD or tap "Sebelumnya" to pull the previous photo back down onto the stack!
 * - Single tap on a photo opens full-screen Lightbox.
 */
function IslamicStackedGallery({
  photos = [],
  coupleLabel = 'Aisyah & Yusuf',
  isNoPhotoMode = false,
  useCustomUploadInNoPhoto = false,
  attireStyle = 'melayu',
  attireColor = '#1B4D3E',
  attireAccent = '#D4AF5A',
  attireHijab = '#F6F1E4',
  onOpenLightbox,
}) {
  const showPhotoItems = !isNoPhotoMode || (useCustomUploadInNoPhoto && photos.length > 0);
  const items = showPhotoItems
    ? photos.map((p, idx) => ({
        kind: 'photo',
        src: p.src,
        eyebrow: p.title || `Foto · ${String(idx + 1).padStart(2, '0')}`,
        caption: p.caption || coupleLabel,
        photoIndex: idx,
      }))
    : ISLAMIC_STACK_KEEPSAKES;

  const total = items.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [flingState, setFlingState] = useState(null);
  const pointerStartRef = useRef(null);
  const timerRef = useRef(null);
  const safeIndex = total ? activeIndex % total : 0;

  useEffect(() => () => {
    window.clearTimeout(timerRef.current);
    cancelAnimationFrame(pointerStartRef.current?.frame);
  }, []);

  if (!total) return null;

  const cycle = (direction) => {
    if (total <= 1 || timerRef.current || pointerStartRef.current) return;
    const advance = () => setActiveIndex((prev) => (prev + direction + total) % total);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      advance();
      return;
    }
    // The previous card can return immediately. Only the departing card
    // needs to finish its upward transition before going to the back.
    if (direction < 0) advance();
    setFlingState(direction === 1 ? 'up' : 'down');
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (direction > 0) advance();
      setFlingState(null);
    }, 430);
  };

  const handlePointerDown = (e) => {
    if (timerRef.current || pointerStartRef.current || !e.isPrimary || e.button !== 0) return;
    const card = e.currentTarget.querySelector('.is-top-card');
    pointerStartRef.current = {
      x: e.clientX, y: e.clientY, pointerId: e.pointerId,
      card, origin: card.style.transform, moved: false, frame: 0,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  // Only the front card follows the pointer. Keep React out of the drag loop.
  const handlePointerMove = (e) => {
    const drag = pointerStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= 6) return;
      drag.moved = true;
      e.currentTarget.classList.add('is-dragging');
    }
    drag.dx = Math.max(-70, Math.min(70, dx * 0.35));
    drag.dy = Math.max(-220, Math.min(140, dy));
    if (drag.frame) return;
    drag.frame = requestAnimationFrame(() => {
      drag.frame = 0;
      const rotation = drag.dx * 0.08 + Math.min(0, drag.dy) * 0.022;
      drag.card.style.transform = `translate3d(${drag.dx}px, ${drag.dy}px, 20px) rotate(${rotation}deg)`;
    });
  };

  const handlePointerEnd = (e) => {
    const drag = pointerStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    pointerStartRef.current = null;
    cancelAnimationFrame(drag.frame);
    e.currentTarget.classList.remove('is-dragging');
    drag.card.style.transform = drag.origin;
    if (e.type !== 'pointerup') return;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(e.clientX - drag.x) < 8 && Math.abs(dy) < 8) {
      const topItem = items[safeIndex];
      if (topItem.kind === 'photo') onOpenLightbox?.(topItem.photoIndex);
      else cycle(1);
    } else if (dy < -36) {
      cycle(1);
    } else if (dy > 44) {
      cycle(-1);
    }
  };

  // Build visible stack layers (up to 4 stacked cards)
  const visibleDepth = Math.min(total, 4);
  const stackLayers = [];
  for (let depth = visibleDepth - 1; depth >= 0; depth--) {
    const itemIdx = (safeIndex + depth) % total;
    stackLayers.push({ depth, itemIdx, item: items[itemIdx] });
  }
  // Depth is controlled by z-index. Keep the DOM order stable across swipes.
  stackLayers.sort((a, b) => a.itemIdx - b.itemIdx);

  return (
    <div
      className="is-stack-gallery"
      role="region"
      aria-roledescription="tumpukan foto interaktif"
      aria-label={showPhotoItems ? 'Galeri Foto Bertumpuk' : 'Tumpukan Kartu Doa Sakinah'}
    >
      <div className="is-stack-deck-wrap">
        {/* Custom crisp botanical florals peeking behind the outer corners of the stacked rectangular deck */}
        <RealFloralCluster
          variant="gallery-corner"
          side="left"
          sway="breeze"
          className="is-stack-floral is-stack-floral-left"
        />
        <RealFloralCluster
          variant="gallery-corner"
          side="right"
          sway="breeze-alt"
          className="is-stack-floral is-stack-floral-right"
        />

        <div
          className="is-stack-deck"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onLostPointerCapture={handlePointerEnd}
        >
          {stackLayers.map(({ depth, itemIdx, item }) => {
            const isTop = depth === 0;
            const effectiveDepth =
              flingState === 'up' && depth > 0 ? depth - 1 : depth;
            const baseScale = 1 - effectiveDepth * 0.048;
            const baseY = effectiveDepth * 15;
            const baseTilt = STACK_TILTS[effectiveDepth] || 0;

            let transformStyle;
            let opacityStyle = 1 - effectiveDepth * 0.14;

            if (isTop && flingState === 'up') {
              transformStyle = 'translate3d(-10px, -122%, 40px) rotate(-6deg) scale(0.93)';
              opacityStyle = 0;
            } else {
              transformStyle = `translate3d(0, ${baseY}px, ${-effectiveDepth * 20}px) rotate(${baseTilt}deg) scale(${baseScale})`;
            }

            return (
              <article
                key={itemIdx}
                className={`is-stack-card${isTop ? ' is-top-card' : ''}`}
                style={{
                  zIndex: 20 - depth,
                  transform: transformStyle,
                  opacity: opacityStyle,
                  // Recycle the outgoing card behind the stack without flying it back.
                  transition: !flingState && depth === visibleDepth - 1 ? 'none' : undefined,
                }}
                aria-hidden={!isTop}
              >
                <div className="is-stack-card-header">
                  <span>{item.eyebrow}</span>
                  <span>
                    {String(itemIdx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                  </span>
                </div>

                {item.kind === 'photo' ? (
                  <div className="is-stack-photo-arch">
                    <img
                      src={item.src}
                      alt={item.caption || `${coupleLabel} ${itemIdx + 1}`}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  </div>
                ) : item.kind === 'mannequin' ? (
                  <div className="is-stack-photo-arch">
                    <IslamicMannequin
                      variant="couple"
                      attireStyle={attireStyle}
                      attireColor={attireColor}
                      attireAccent={attireAccent}
                      attireHijab={attireHijab}
                    />
                  </div>
                ) : (
                  <div className="is-stack-doa-body">
                    <IsStarDivider variant="crescent" className="is-stack-doa-crown" />
                    <p className="is-stack-doa-arabic" dir="rtl" lang="ar">
                      {item.arabic}
                    </p>
                    <IsStarDivider variant="rub" className="is-stack-doa-div" />
                    <strong className="is-stack-doa-title">{item.title}</strong>
                    <p className="is-stack-doa-text">&ldquo;{item.text}&rdquo;</p>
                    <cite className="is-stack-doa-ref">{item.ref}</cite>
                  </div>
                )}

                <div className="is-stack-card-footer">
                  <p>{item.caption || item.title}</p>
                  {isTop && total > 1 && (
                    <span className="is-stack-swipe-cue" aria-hidden="true">
                      ↑ Geser ke atas
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Tactile Stack Controls */}
      {total > 1 && (
        <div className="is-stack-controls">
          <button
            type="button"
            className="is-stack-ctrl-btn"
            onClick={() => cycle(-1)}
            disabled={Boolean(flingState)}
            aria-label="Tarik foto sebelumnya"
          >
            ↓ Sebelumnya
          </button>
          <span className="is-stack-counter" aria-live="polite">
            {String(safeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          <button
            type="button"
            className="is-stack-ctrl-btn is-primary"
            onClick={() => cycle(1)}
            disabled={Boolean(flingState)}
            aria-label="Geser foto ke atas untuk melihat foto berikutnya"
          >
            ↑ Geser Berikutnya
          </button>
        </div>
      )}

      {showPhotoItems && (
        <span className="is-stack-hint">
          Geser kartu ke atas untuk mengganti tumpukan · Ketuk foto untuk perbesar
        </span>
      )}
    </div>
  );
}

export default React.memo(IslamicStackedGallery);
