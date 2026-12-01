import React, { useEffect } from 'react';
import { Layout, Loading, ErrorState } from '../components/Layout.jsx';
import { useRemote } from '../lib/hooks.js';
import { useLanguage } from '../lib/LanguageContext.jsx';

export default function SuccessPage({ token }) {
  const { t } = useLanguage();
  const s = t.success;
  const page = Math.max(1, Number(new URLSearchParams(window.location.search).get('page')) || 1);
  const { data, loading, error } = useRemote(`/api/success/${token}?page=${page}`, [token, page]);

  useEffect(() => {
    const handler = async (e) => {
      const button = e.target.closest('[data-copy]');
      if (!button) return;
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        window.showToast?.(s.copyToast);
      } catch {
        window.prompt(s.copyPrompt, button.dataset.copy);
      }
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [s.copyToast, s.copyPrompt]);

  if (loading) return <Layout className="success-page"><Loading fullscreen /></Layout>;
  if (error) return <Layout className="success-page"><ErrorState error={error} /></Layout>;

  const pageStart = Math.max(1, data.guestPage - 2);
  const pageEnd = Math.min(data.guestPages, pageStart + 4);

  return (
    <Layout className="success-page" title={s.pageTitle}>
      <section className="success-wrap">
        <div className="success-column">
          <div className="success-card">
            <div className="success-check">✓</div>
            <span className="eyebrow">{s.eyebrow}</span>
            <h1>{s.heading}</h1>
            <p>{s.subtitle}</p>
            {data.activeUntilLabel && (
              <div className="success-expiry">
                <span>{s.expiryLabel}</span>
                <strong>{s.expiryUntilPrefix} {data.activeUntilLabel}</strong>
                <small>{s.expiryNote}</small>
              </div>
            )}
            <div className="url-copy">
              <span>{data.publicUrl}</span>
              <button type="button" data-copy={data.publicUrl}>{s.copyUrl}</button>
            </div>
            <div className="success-actions">
              <a className="button button-primary" href={`/${data.invitation.slug}`} target="_blank" rel="noopener noreferrer">{s.openInvitation}</a>
              <a className="button button-secondary" href={`/edit/${token}`}>{s.backToEditor}</a>
            </div>
            <div className="private-warning">
              <strong>{s.privateTitle}</strong>
              <p>{s.privateDesc}</p>
              <div className="private-url">
                <span>{data.editorUrl}</span>
                <button type="button" data-copy={data.editorUrl}>{s.copyBtn}</button>
              </div>
            </div>
          </div>
          <section className="guest-links-card">
            <div className="guest-links-heading">
              <div>
                <span className="eyebrow">{s.guestEyebrow}</span>
                <h2>{s.guestHeading}</h2>
                <p>{s.guestSub}</p>
              </div>
              <strong>{s.guestCount(data.guestTotal)}</strong>
            </div>
            {data.invitees.length ? (
              <>
                <div className="guest-link-list">
                  {data.invitees.map((guest) => {
                    const url = `${data.publicUrl}?to=${encodeURIComponent(guest.guest_name)}`;
                    return (
                      <article className="guest-link-row" key={guest.id}>
                        <div className="guest-link-identity">
                          <strong>{guest.guest_name}</strong>
                          <small>{guest.salutation}</small>
                        </div>
                        <span className="guest-personal-url" title={url}>{url}</span>
                        <button type="button" data-copy={url}>{s.copyBtn}</button>
                        <a href={url} target="_blank" rel="noopener noreferrer">{s.openBtn}</a>
                      </article>
                    );
                  })}
                </div>
                {data.guestPages > 1 && (
                  <nav className="guest-pagination">
                    {data.guestPage > 1 && <a href={`?page=${data.guestPage - 1}`}>←</a>}
                    {Array.from({ length: pageEnd - pageStart + 1 }, (_, i) => pageStart + i).map((item) => (
                      <a key={item} className={item === data.guestPage ? 'active' : ''} href={`?page=${item}`}>{item}</a>
                    ))}
                    {data.guestPage < data.guestPages && <a href={`?page=${data.guestPage + 1}`}>→</a>}
                  </nav>
                )}
              </>
            ) : (
              <div className="guest-links-empty">{s.guestEmpty}</div>
            )}
          </section>
        </div>
      </section>
    </Layout>
  );
}
