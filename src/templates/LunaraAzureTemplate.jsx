import React, { useEffect, useRef, useState } from 'react';
import { mediaUrl } from '../lib/api.js';
import { HONEYPOT_FIELD, HONEYPOT_INPUT_STYLE } from '../lib/formGuard.js';
import TemplateFooter from '../components/TemplateFooter.jsx';
import demoImages from './lunara-demo-images.json';

const ASSET = '/assets/images/templates/lunara-azure/';
const LAYER_ASSET = `${ASSET}layers/`;
const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const DAYS = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];

const fallbackDate = () => {
  const date = new Date();
  date.setDate(date.getDate() + 45);
  return date.toISOString().slice(0, 10);
};
const idDate = (value, day = true) => {
  const date = new Date(`${value || fallbackDate()}T12:00:00`);
  return `${day ? `${DAYS[date.getDay()]}, ` : ''}${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};
const timeRange = (start, end) => `${String(start || '').slice(0, 5)}${end ? ` – ${String(end).slice(0, 5)}` : ''} WIB`;
const attendance = (value) => ({ attending: 'Hadir', not_attending: 'Tidak Hadir', unsure: 'Masih Ragu' }[value] || 'Masih Ragu');

// Responsive copies apply only to these exact public demo assets. New uploads
// and invitation photos keep their own source; lightboxes still use the original.
function LunaraPhoto({ src, ...props }) {
  const key = String(src || '').split(/[?#]/)[0]
    .replace(/^https?:\/\/[^/]+/, '').replace(/^\/(?:api\/admin\/)?media\//, '');
  const variants = demoImages[key];
  if (!variants) return <img src={src} decoding="async" {...props} />;
  const fallback = variants.find(image => image.width === 800) || variants[variants.length - 1];
  return <img
    src={fallback.src}
    srcSet={variants.map(image => `${image.src} ${image.width}w`).join(', ')}
    sizes="(max-width: 600px) calc(100vw - 48px), (max-width: 900px) 50vw, 440px"
    width={fallback.width}
    height={fallback.height}
    decoding="async"
    {...props}
    onError={event => {
      const image = event.currentTarget;
      if (!image.hasAttribute('srcset')) return;
      image.removeAttribute('srcset');
      image.removeAttribute('sizes');
      image.src = src;
    }}
  />;
}

export default function LunaraAzureTemplate({ invitation: i, media, giftAccounts, greetings, guestName, guestSalutation, preview, formToken }) {
  const bride = i.bride_nickname || 'Nisa';
  const groom = i.groom_nickname || 'Andi';
  const limit = Math.max(1, Number(i.gallery_limit) || 5);
  const photos = media.slice(0, limit);
  const cover = mediaUrl(i.cover_image);
  const bridePhoto = mediaUrl(i.bride_photo || media[0]?.file_path || i.cover_image);
  const groomPhoto = mediaUrl(i.groom_photo || media[1]?.file_path || i.cover_image);
  const eventDate = i.reception_date || fallbackDate();
  const eventTime = String(i.reception_start_time || '11:00').slice(0, 5);
  const calendar = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`Pernikahan ${bride} & ${groom}`)}&dates=${eventDate.replaceAll('-', '')}T${eventTime.replace(':', '')}00/${eventDate.replaceAll('-', '')}T${eventTime.replace(':', '')}00&location=${encodeURIComponent(i.venue_name || '')}`;

  const [lightbox, setLightbox] = useState(null);
  const touchStartX = useRef(0);

  const openPhoto = (photo) => {
    setLightbox({
      items: [photo],
      index: 0
    });
  };

  const openGalleryPhoto = (index) => {
    const galleryItems = (photos.length ? photos : Array.from({ length: limit })).map((p, idx) => ({
      src: p ? mediaUrl(p.file_path) : cover,
      title: `Memory · ${String(idx + 1).padStart(2, '0')}`,
      caption: `${groom} & ${bride} — Momen Bahagia`
    }));
    setLightbox({
      items: galleryItems,
      index: Math.max(0, Math.min(index, galleryItems.length - 1))
    });
  };

  const nextPhoto = () => {
    setLightbox((prev) => prev && prev.items.length > 1 ? { ...prev, index: (prev.index + 1) % prev.items.length } : prev);
  };
  const prevPhoto = () => {
    setLightbox((prev) => prev && prev.items.length > 1 ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length } : prev);
  };

  useEffect(() => {
    if (!lightbox) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightbox(null);
      } else if (e.key === 'ArrowRight' && lightbox.items.length > 1) {
        nextPhoto();
      } else if (e.key === 'ArrowLeft' && lightbox.items.length > 1) {
        prevPhoto();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightbox]);

  return <>
    <AzureSymbols />
    <div className="invitation-page lunara-azure" data-template-root data-slug={i.slug || ''}>
      <section className="opening-cover lunara-cover" aria-label="Cover undangan">
        <div className="lunara-cover-sky" />
        <div className="lunara-opening-light" data-opening-step style={{ '--open-step': 0 }} />
        <div className="lunara-cover-panel panel-left" />
        <div className="lunara-cover-panel panel-right" />
        <MotionGarden className="opening-garden opening-garden-left" opening choreo="opening" />
        <MotionGarden className="opening-garden opening-garden-right" opening choreo="opening-reverse" />
        <div className="lunara-cover-orbit" aria-hidden="true"><i /><i /><i /></div>
        <div className="lunara-cover-card" data-cover-content>
          <small data-opening-step style={{ '--open-step': 6, '--open-delay': '2.5s' }}>Daymoment mempersembahkan</small>
          <span className="lunara-moon-mark" data-opening-step style={{ '--open-step': 6.7, '--open-delay': '3.4s' }}><i /></span>
          <p data-opening-step style={{ '--open-step': 7.5, '--open-delay': '4.4s' }}>The Wedding of</p>
          <h1 className="lunara-name-stack"><span data-opening-step style={{ '--open-step': 8.3, '--open-delay': '5.25s' }} data-live="groom_nickname">{groom}</span><em data-opening-step style={{ '--open-step': 9.1, '--open-delay': '6.15s' }}>&amp;</em><span data-opening-step style={{ '--open-step': 9.9, '--open-delay': '7.05s' }} data-live="bride_nickname">{bride}</span></h1>
          <time data-opening-step style={{ '--open-step': 10.8, '--open-delay': '7.95s' }} data-date-field="reception_date">{idDate(eventDate, false)}</time>
          <div className="lunara-cover-guest" data-opening-step style={{ '--open-step': 11.7, '--open-delay': '8.85s' }}><span>{guestSalutation}</span><strong>{guestName}</strong></div>
          <button className="lunara-button lunara-button-light open-invitation" type="button" data-opening-step style={{ '--open-step': 12.6, '--open-delay': '9.95s' }} data-open-invitation><span>Buka Undangan</span><AzureIcon name="azure-arrow" /></button>
        </div>
      </section>

      <main className="invitation-content lunara-content">
        <section className="lunara-section lunara-hero" data-lunara-scene data-lunara-bg="lunara-hero-aurora-collage-v1">
          <SceneTransition />
          <div className="porcelain-glow" />
          <MotionGarden className="section-garden hero-sequence-garden garden-hero-left" choreo="fan" sequence />
          <MotionGarden className="section-garden hero-sequence-garden garden-hero-right" choreo="reverse" sequence />
          <FlyingButterfly className="lunara-travelling-butterfly" />
          <FlyingButterfly className="lunara-crossing-butterfly lunara-crossing-butterfly-one" />
          <div className="lunara-hero-copy">
            <span className="lunara-eyebrow" data-hero-step="eyebrow">The Wedding of</span>
            <h2 data-hero-step="names"><span data-live="bride_nickname">{bride}</span><i>&amp;</i><span data-live="groom_nickname">{groom}</span></h2>
            <p data-hero-step="invitation">Kami mengundang Anda untuk menjadi bagian dari babak terindah perjalanan kami.</p>
            <time data-hero-step="date" data-date-field="reception_date">{idDate(eventDate)}</time>
          </div>
          <div className="lunara-portrait-stage">
            <span className="lunara-mirror-bottom-frame" aria-hidden="true">
              <img src={`${LAYER_ASSET}mirror-bottom-frame-v2.webp`} alt="" decoding="async" />
            </span>
            <div className="lunara-mirror-surface" data-hero-step="portrait">
              <div className="lunara-photo-orbit"><i /><i /></div>
              <div
                className="lunara-hero-photo lunara-clickable-photo"
                onClick={() => openPhoto({ src: cover, title: `${groom} & ${bride}`, caption: 'Foto Sampul — Our beautiful moment' })}
                role="button"
                tabIndex={0}
                aria-label="Lihat foto sampul ukuran penuh"
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPhoto({ src: cover, title: `${groom} & ${bride}`, caption: 'Foto Sampul — Our beautiful moment' }); } }}
              >
              <LunaraPhoto src={cover} alt="Foto pasangan" fetchPriority="high" />
                <span className="lunara-photo-zoom-hint" aria-hidden="true"><AzureIcon name="azure-zoom" /></span>
                <span className="lunara-photo-label" data-hero-caption>Our beautiful moment</span>
              </div>
            </div>
          </div>
          <div className="lunara-countdown" data-hero-step="countdown" data-countdown={`${eventDate}T${eventTime}:00+07:00`}>
            {[['days','Hari'],['hours','Jam'],['minutes','Menit'],['seconds','Detik']].map(([key,label]) => <div key={key}><strong {...{ [`data-${key}`]: '' }}>00</strong><span>{label}</span></div>)}
          </div>
          <a className="lunara-button lunara-save-date" data-hero-step="button" href={calendar} target="_blank" rel="noreferrer">Simpan Tanggal <AzureIcon name="azure-arrow" /></a>
        </section>

        <section className="lunara-section lunara-greeting" data-lunara-scene data-lunara-bg="lunara-wedding-aurora-ceremony-v1">
          <SceneTransition />
          <div className="lunara-stars" aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <i key={index} />)}</div>
          <MotionGarden className="section-garden garden-greeting" choreo="orbit" />
          <div className="lunara-greeting-inner" data-lunara-reveal="tilt">
            <span className="lunara-eyebrow">Dengan penuh rasa syukur</span>
            <h2>The Wedding</h2>
            <p className="lunara-arabic">السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ</p>
            <p>Dengan memohon rahmat dan ridho Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami.</p>
            <span className="lunara-signature">{bride} <i>&amp;</i> {groom}</span>
          </div>
        </section>

        <section className="lunara-section lunara-couple" data-lunara-scene data-lunara-bg="lunara-couple-editorial-collage-v1">
          <SceneTransition />
          <MotionGarden className="section-garden garden-couple" choreo="bloom" />
          <SectionHeading eyebrow="Dua hati, satu tujuan" title="Mempelai" />
          <div className="lunara-couple-grid">
            <PersonCard
              type="bride"
              photo={bridePhoto}
              full={i.bride_full_name || 'Nisa Maharani'}
              father={i.bride_father || 'Bapak Firmansyah'}
              mother={i.bride_mother || 'Ibu Lestari'}
              onPhotoClick={() => openPhoto({ src: bridePhoto, title: i.bride_full_name || `${bride} — Mempelai Wanita`, caption: `Putri dari ${i.bride_father || 'Bapak Firmansyah'} & ${i.bride_mother || 'Ibu Lestari'}` })}
            />
            <div className="lunara-couple-amp" data-lunara-reveal="spin"><span>&amp;</span><i /></div>
            <PersonCard
              type="groom"
              photo={groomPhoto}
              full={i.groom_full_name || 'Andi Pratama'}
              father={i.groom_father || 'Bapak Suryanto'}
              mother={i.groom_mother || 'Ibu Rahayu'}
              onPhotoClick={() => openPhoto({ src: groomPhoto, title: i.groom_full_name || `${groom} — Mempelai Pria`, caption: `Putra dari ${i.groom_father || 'Bapak Suryanto'} & ${i.groom_mother || 'Ibu Rahayu'}` })}
            />
          </div>
        </section>

        <section className="lunara-section lunara-events" data-lunara-scene data-lunara-bg="lunara-events-editorial-flow-v1">
          <SceneTransition />
          <MotionGarden className="section-garden garden-events" choreo="rise" />
          <SectionHeading eyebrow="Catat hari bahagia kami" title="Rangkaian Acara" />
          <div className="lunara-event-date" data-lunara-reveal="rise"><strong>{new Date(`${eventDate}T12:00:00`).getDate()}</strong><span>{MONTHS[new Date(`${eventDate}T12:00:00`).getMonth()]}<i />{new Date(`${eventDate}T12:00:00`).getFullYear()}</span></div>
          <div className="lunara-event-deck">
            <EventCard type="akad" invitation={i} />
            <EventCard type="reception" invitation={i} />
          </div>
        </section>

        <section className="lunara-section lunara-story" data-lunara-scene data-lunara-bg="lunara-story-editorial-memory-v1">
          <SceneTransition />
          <MotionGarden className="section-garden garden-story" choreo="drift" />
          <div
            className="lunara-story-photo lunara-clickable-photo"
            data-lunara-reveal="left"
            onClick={() => openPhoto({ src: cover, title: `${groom} & ${bride}`, caption: 'Written in the moonlight — Kisah Kami' })}
            role="button"
            tabIndex={0}
            aria-label="Lihat foto kisah ukuran penuh"
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPhoto({ src: cover, title: `${groom} & ${bride}`, caption: 'Written in the moonlight — Kisah Kami' }); } }}
          >
            <LunaraPhoto src={cover} alt="Kisah pasangan" loading="lazy" />
            <span className="lunara-photo-zoom-hint" aria-hidden="true"><AzureIcon name="azure-zoom" /></span>
          </div>
          <div className="lunara-story-copy" data-lunara-reveal="tilt">
            <span className="lunara-eyebrow">Kisah kami</span>
            <h2>Written in<br />the moonlight</h2>
            <p data-live="love_story">{i.love_story || 'Berawal dari pertemuan sederhana, tumbuh menjadi persahabatan, lalu keyakinan untuk berjalan bersama.'}</p>
          </div>
        </section>

        <section className="lunara-section lunara-gallery" data-lunara-scene data-lunara-bg="lunara-gallery-zine-collage-v1">
          <SceneTransition />
          <MotionGarden className="section-garden garden-gallery" choreo="cascade" />
          <SectionHeading eyebrow="Kumpulan Momen Indah" title="Our Memories" />
          <div className={`lunara-gallery-deck gallery-count-${Math.min(photos.length || limit, 5)}`}>
            {photos.length ? photos.map((photo, index) => (
              <figure
                key={photo.id}
                className="lunara-clickable-photo"
                data-lunara-reveal={index % 2 ? 'right' : 'left'}
                style={{ '--card-index': index }}
                onClick={() => openGalleryPhoto(index)}
                role="button"
                tabIndex={0}
                aria-label={`Lihat foto galeri ${index + 1} ukuran penuh`}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openGalleryPhoto(index); } }}
              >
                <LunaraPhoto src={mediaUrl(photo.file_path)} alt={`Momen pasangan ${index + 1}`} loading="lazy" />
                <span className="lunara-photo-zoom-hint" aria-hidden="true"><AzureIcon name="azure-zoom" /></span>
                <figcaption>Memory · {String(index + 1).padStart(2, '0')}</figcaption>
              </figure>
            )) : Array.from({ length: limit }, (_, index) => (
              <figure
                className="lunara-gallery-placeholder lunara-clickable-photo"
                key={index}
                data-lunara-reveal={index % 2 ? 'right' : 'left'}
                style={{ '--card-index': index }}
                onClick={() => openPhoto({ src: cover, title: `Memory · ${String(index + 1).padStart(2, '0')}`, caption: `${groom} & ${bride}` })}
                role="button"
                tabIndex={0}
                aria-label={`Lihat foto galeri ${index + 1} ukuran penuh`}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                <figcaption>Our moment</figcaption>
              </figure>
            ))}
          </div>
        </section>

        {i.has_gift && <GiftSection accounts={giftAccounts} />}
        {i.has_wishes && <RsvpSection invitation={i} guestName={guestName} greetings={greetings} preview={preview} formToken={formToken} />}

        <section className="lunara-section lunara-closing" data-lunara-scene data-lunara-bg="lunara-closing-editorial-finale-v1">
          <SceneTransition />
          <div className="lunara-closing-moon"><i /></div>
          <MotionGarden className="section-garden garden-closing" choreo="finale" />
          <div className="lunara-closing-copy" data-lunara-reveal="tilt">
            <span className="lunara-closing-stamp" aria-hidden="true">{groom.slice(0, 1)} · {bride.slice(0, 1)}</span>
            <span className="lunara-eyebrow">Terima kasih sudah menjadi bagian cerita kami</span>
            <p>Merupakan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.</p>
            <h2 className="lunara-name-stack"><span data-live="groom_nickname">{groom}</span><i>&amp;</i><span data-live="bride_nickname">{bride}</span></h2>
            <time data-date-field="reception_date">{idDate(eventDate, false)}</time>
            <small className="lunara-closing-note">With love, today and always.</small>
          </div>
        </section>

        <TemplateFooter className="lunara-template-footer" />
      </main>

      {i.has_music && i.music_file && <audio data-wedding-audio loop preload="metadata" src={mediaUrl(i.music_file)} />}
      {i.has_music && <button className="lunara-music" type="button" data-music-controller aria-label="Kontrol musik" aria-pressed="false" title={i.music_title || 'Musik undangan'}><AzureIcon name="azure-music" /></button>}

      {lightbox && lightbox.items[lightbox.index] && (
        <div
          className="lunara-lightbox is-open"
          role="dialog"
          aria-modal="true"
          aria-label="Lihat foto penuh"
          onClick={() => setLightbox(null)}
        >
          <div className="lunara-lightbox-backdrop" aria-hidden="true" />
          <button
            className="lunara-lightbox-close"
            type="button"
            onClick={(e) => { e.stopPropagation(); setLightbox(null); }}
            aria-label="Tutup tampilan foto"
          >
            <AzureIcon name="azure-close" />
          </button>
          {lightbox.items.length > 1 && (
            <>
              <button
                className="lunara-lightbox-nav prev"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  prevPhoto();
                }}
                aria-label="Foto sebelumnya"
              >
                <AzureIcon name="azure-chevron-left" />
              </button>
              <button
                className="lunara-lightbox-nav next"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  nextPhoto();
                }}
                aria-label="Foto berikutnya"
              >
                <AzureIcon name="azure-chevron-right" />
              </button>
            </>
          )}
          <div
            className="lunara-lightbox-dialog"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
            onTouchEnd={(e) => {
              if (lightbox.items.length <= 1) return;
              const diff = e.changedTouches[0].clientX - touchStartX.current;
              if (Math.abs(diff) > 42) {
                if (diff < 0) nextPhoto();
                else prevPhoto();
              }
            }}
          >
            <div className="lunara-lightbox-frame">
              <img
                className="lunara-lightbox-img"
                src={lightbox.items[lightbox.index].src}
                alt={lightbox.items[lightbox.index].title || 'Foto ukuran penuh'}
              />
            </div>
            <div className="lunara-lightbox-caption">
              <strong>{lightbox.items[lightbox.index].title}</strong>
              {lightbox.items[lightbox.index].caption && <p>{lightbox.items[lightbox.index].caption}</p>}
              {lightbox.items.length > 1 && (
                <span className="lunara-lightbox-counter">
                  {lightbox.index + 1} / {lightbox.items.length}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  </>;
}

const CHOREOGRAPHY = {
  opening: [0, 2, 3, 1, 4, 5],
  'opening-reverse': [1, 3, 2, 0, 5, 4],
  fan: [0, 3, 1, 2, 5, 4],
  reverse: [3, 2, 1, 0, 4, 5],
  orbit: [3, 0, 2, 1, 5, 4],
  bloom: [0, 1, 3, 2, 4, 5],
  rise: [3, 0, 1, 2, 4, 5],
  drift: [2, 3, 0, 1, 5, 4],
  cascade: [4, 2, 0, 1, 3, 5],
  crown: [3, 2, 1, 0, 5, 4],
  embrace: [0, 3, 2, 1, 4, 5],
  finale: [3, 0, 2, 1, 4, 5],
};
const GARDEN_PIECES = [
  ['foliage', 'foliage.webp'],
  ['bloom', 'main-bloom.webp'],
  ['spray', 'accent-spray.webp'],
  ['vine', 'crescent-vine.webp'],
  ['petals', 'petals.webp'],
  ['butterfly', 'butterfly.webp'],
];
function MotionGarden({ className, choreo = 'fan', opening = false, sequence = false }) {
  const order = CHOREOGRAPHY[choreo] || CHOREOGRAPHY.fan;
  return <div className={`lunara-motion-garden ${className || ''} choreo-${choreo}`} {...(!opening && !sequence ? { 'data-lunara-garden': '' } : {})} {...(sequence ? { 'data-hero-garden': '' } : {})} aria-hidden="true">
    {GARDEN_PIECES.map(([piece, file], index) => {
      const pieceProps = { key: piece, 'data-lunara-piece': '', ...(opening ? { 'data-opening-step': '' } : {}), style: { '--piece-order': order[index], ...(opening ? { '--open-step': order[index] + 1 } : {}) } };
      return piece === 'butterfly'
        ? <FlyingButterfly className="garden-piece garden-butterfly" opening={opening} {...pieceProps} />
        : <img className={`garden-piece garden-${piece}`} src={`${LAYER_ASSET}${file}`} alt="" fetchPriority={opening ? 'high' : 'auto'} decoding="async" {...pieceProps} />;
    })}
  </div>;
}

function SectionHeading({ eyebrow, title, reveal = true }) {
  return <div className="lunara-heading" {...(reveal ? { 'data-lunara-reveal': 'rise' } : {})}><span className="lunara-eyebrow">{eyebrow}</span><h2>{title}</h2><i /></div>;
}

function SceneTransition() {
  return <div className="lunara-scene-transition" aria-hidden="true"><i /><span /></div>;
}

function FlyingButterfly({ className, style, opening = false, ...props }) {
  const priority = opening ? 'high' : 'auto';
  return <span className={className} style={style} {...props} aria-hidden="true">
    <span className="lunara-butterfly-model">
      <img className="lunara-butterfly-pose lunara-butterfly-pose-open" src={`${LAYER_ASSET}butterfly.webp`} alt="" fetchPriority={priority} decoding="async" draggable="false" />
      <img className="lunara-butterfly-pose lunara-butterfly-pose-quarter" src={`${LAYER_ASSET}butterfly-three-quarter-trim.webp`} alt="" fetchPriority={priority} decoding="async" draggable="false" />
      <img className="lunara-butterfly-pose lunara-butterfly-pose-folded" src={`${LAYER_ASSET}butterfly-folded-trim.webp`} alt="" fetchPriority={priority} decoding="async" draggable="false" />
    </span>
  </span>;
}

function PersonCard({ type, photo, full, father, mother, onPhotoClick }) {
  return <article className={`lunara-person person-${type}`} data-lunara-reveal={type === 'bride' ? 'left' : 'right'}>
    <div
      className="lunara-person-photo lunara-clickable-photo"
      onClick={onPhotoClick}
      role={onPhotoClick ? 'button' : undefined}
      tabIndex={onPhotoClick ? 0 : undefined}
      aria-label={onPhotoClick ? `Lihat foto ${type === 'bride' ? 'mempelai wanita' : 'mempelai pria'} ukuran penuh` : undefined}
      onKeyDown={(e) => { if (onPhotoClick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPhotoClick(); } }}
    >
      <span />
      <LunaraPhoto src={photo} alt={`Foto mempelai ${type === 'bride' ? 'wanita' : 'pria'}`} loading="lazy" />
      <span className="lunara-photo-zoom-hint" aria-hidden="true"><AzureIcon name="azure-zoom" /></span>
    </div>
    <small>{type === 'bride' ? 'Mempelai Wanita' : 'Mempelai Pria'}</small>
    <h3 data-live={`${type}_full_name`}>{full}</h3>
    <p>{type === 'bride' ? 'Putri' : 'Putra'} dari</p>
    <strong><span data-live={`${type}_father`}>{father}</span><br />&amp; <span data-live={`${type}_mother`}>{mother}</span></strong>
  </article>;
}

function EventCard({ type, invitation: i }) {
  const akad = type === 'akad';
  const date = i[`${type}_date`] || i.reception_date;
  return <article className={`lunara-event-card event-${type}`} data-lunara-reveal={akad ? 'left' : 'right'}>
    <span className="event-number">{akad ? '01' : '02'}</span>
    <small>{akad ? 'Janji suci' : 'Perayaan kasih'}</small>
    <h3>{akad ? 'Akad Nikah' : 'Resepsi'}</h3>
    <time data-date-field={`${type}_date`}>{idDate(date)}</time>
    <strong data-time-range={type}>{timeRange(i[`${type}_start_time`], i[`${type}_end_time`])}</strong>
    <p data-live="venue_name">{i.venue_name || 'Lokasi Acara'}</p>
    <address data-live="venue_address">{i.venue_address || 'Alamat lengkap akan diumumkan.'}</address>
    <a className="lunara-button" data-live-href="maps_url" href={i.maps_url || '#'} target="_blank" rel="noreferrer"><AzureIcon name="azure-map" /> Lihat Lokasi</a>
  </article>;
}

function GiftSection({ accounts }) {
  return <section className="lunara-section lunara-gift" data-lunara-scene data-lunara-bg="lunara-gift-editorial-envelope-v1">
    <SceneTransition />
    <MotionGarden className="section-garden garden-gift" choreo="crown" />
    <div className="lunara-gift-ribbon" aria-hidden="true" />
    <div className="lunara-gift-shell">
      <div className="lunara-gift-intro" data-lunara-reveal="left">
        <SectionHeading eyebrow="Tanda kasih" title="Wedding Gift" reveal={false} />
        <p className="lunara-gift-lead">Doa restu Anda adalah hadiah terindah. Bagi yang ingin mengirimkan tanda kasih, silakan melalui rekening berikut.</p>
        <div className="lunara-gift-orbit" aria-hidden="true"><i /><span>✦</span><b /></div>
      </div>
      <div className="lunara-gift-content" data-lunara-reveal="right">
        {accounts.length ? <>
          <div className="lunara-bank-picker" data-lunara-bank-picker>
            <span className="lunara-bank-picker-title">Pilih bank / e-wallet</span>
            <button className="lunara-bank-trigger" type="button" data-lunara-bank-trigger aria-haspopup="listbox" aria-expanded="false">
              <strong data-lunara-bank-label>{accounts[0].provider}{accounts[0].label ? ` — ${accounts[0].label}` : ''}</strong>
              <span className="lunara-bank-chevron" aria-hidden="true" />
            </button>
            <div className="lunara-bank-options" role="listbox" data-lunara-bank-options>
              {accounts.map((account, index) => <button className="lunara-bank-option" type="button" role="option" aria-selected={index === 0 ? 'true' : 'false'} data-lunara-bank-option={index} key={account.id || index}>
                <span><strong>{account.provider}</strong>{account.label && <small>{account.label}</small>}</span><i aria-hidden="true" />
              </button>)}
            </div>
          </div>
          <div className="lunara-bank-stack">{accounts.map((account, index) => <article className="lunara-bank-card" data-lunara-bank-card={index} hidden={index > 0} key={account.id || index}>
            <small>{account.provider}</small><strong data-account-number>{account.account_number}</strong><p>a.n. {account.account_name}</p>{account.label && <em>{account.label}</em>}
            <button type="button" data-copy-account><AzureIcon name="azure-copy" /> Salin Nomor</button>
          </article>)}</div>
        </> : <div className="lunara-empty">Informasi amplop digital belum ditambahkan.</div>}
      </div>
    </div>
  </section>;
}

function RsvpSection({ invitation: i, guestName, greetings, preview, formToken }) {
  return <section className="lunara-section lunara-rsvp" id="rsvp" data-lunara-scene data-lunara-bg="lunara-rsvp-editorial-response-v1">
    <SceneTransition />
    <MotionGarden className="section-garden garden-rsvp" choreo="embrace" />
    <div className="lunara-rsvp-shell" data-lunara-reveal="tilt">
      <SectionHeading eyebrow="Ucapan & konfirmasi" title="Kehadiran Anda" reveal={false} />
      {preview && <p className="preview-form-badge">Mode preview — form tidak mengirim data</p>}
      <form className="greeting-form lunara-form" {...(preview ? { 'data-preview-form': '' } : { 'data-greeting-form': '' })}>
        <input type="hidden" name="slug" value={i.slug || ''} />
        <input type="hidden" name="_ft" value={formToken || ''} />
        <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" aria-hidden="true" style={HONEYPOT_INPUT_STYLE} defaultValue="" />
        <div className="lunara-form-split">
          <label><span>Nama</span><input name="guest_name" maxLength="120" required defaultValue={guestName !== 'Bapak/Ibu/Saudara/i' ? guestName : ''} placeholder="Nama Anda" /></label>
          <FormPicker label="Kehadiran" name="attendance_status" defaultValue="" placeholder="Pilih kehadiran" options={[['attending','Hadir'],['not_attending','Tidak Hadir'],['unsure','Masih Ragu']]} />
        </div>
        <label><span>Ucapan & doa</span><textarea name="message" maxLength="500" required placeholder="Tuliskan doa hangat..." /><small><span data-message-count>0</span>/500</small></label>
        <button className="lunara-button" type="submit">Kirim Ucapan <AzureIcon name="azure-arrow" /></button><p className="form-feedback" data-form-feedback />
      </form>
      <div className="greeting-list lunara-wishes" data-greeting-list>{greetings.length ? greetings.map((greeting) => <article className="greeting-item" key={greeting.id}><div className="greeting-head"><strong>{greeting.guest_name}</strong><small>{attendance(greeting.attendance_status)}</small></div><p>{greeting.message}</p></article>) : <div className="greeting-empty" data-empty-greeting>Belum ada ucapan. Jadilah yang pertama mengirimkan doa hangat.</div>}</div>
    </div>
  </section>;
}

function AzureIcon({ name }) { return <svg><use href={`#${name}`} /></svg>; }
function FormPicker({ label, name, options, defaultValue = '', placeholder = 'Pilih' }) {
  const initial = options.find(([value]) => value === defaultValue)?.[1] || placeholder;
  return <div className="lunara-field-picker" data-lunara-select>
    <span className="lunara-field-label">{label}</span>
    <input type="hidden" name={name} defaultValue={defaultValue} data-lunara-select-input />
    <button className="lunara-select-trigger" type="button" data-lunara-select-trigger aria-haspopup="listbox" aria-expanded="false"><strong data-lunara-select-label>{initial}</strong><i aria-hidden="true" /></button>
    <div className="lunara-select-options" role="listbox">
      {options.map(([value, text]) => <button type="button" role="option" aria-selected={value === defaultValue ? 'true' : 'false'} data-lunara-select-option={value} key={value}><span>{text}</span><i aria-hidden="true" /></button>)}
    </div>
  </div>;
}
function AzureSymbols() {
  return <svg className="lunara-symbols"><defs>
    <symbol id="azure-arrow" viewBox="0 0 24 24"><path d="M5 12h13m-5-5 5 5-5 5" /></symbol>
    <symbol id="azure-map" viewBox="0 0 24 24"><path d="M12 21s6-5.4 6-12A6 6 0 0 0 6 9c0 6.6 6 12 6 12Z" /><circle cx="12" cy="9" r="2" /></symbol>
    <symbol id="azure-copy" viewBox="0 0 24 24"><rect x="8" y="8" width="11" height="11" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></symbol>
    <symbol id="azure-music" viewBox="0 0 24 24"><path d="M9 18V6l10-2v12M9 10l10-2" /><circle cx="6" cy="18" r="3" /><circle cx="16" cy="16" r="3" /></symbol>
    <symbol id="azure-close" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12" /></symbol>
    <symbol id="azure-chevron-left" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6" /></symbol>
    <symbol id="azure-chevron-right" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6" /></symbol>
    <symbol id="azure-zoom" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.35-4.35M11 8v6M8 11h6" /></symbol>
  </defs></svg>;
}
