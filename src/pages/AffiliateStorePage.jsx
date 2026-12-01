import React, { useEffect } from 'react';
import { Layout, Loading, ErrorState } from '../components/Layout.jsx';
import { money } from '../lib/api.js';
import { trackAffiliateClick, trackAffiliateView } from '../lib/affiliateTraffic.js';
import { useRemote } from '../lib/hooks.js';
import { useLanguage } from '../lib/LanguageContext.jsx';
import { translatePackageTagline, translateTemplateDescription } from '../lib/siteTranslations.js';
import { buildReferralNavigation, normalizeReferralCode } from '../lib/referralNavigation.js';
import { templateSlug } from '../lib/templateSlug.js';
import TemplateCover from '../components/TemplateCover.jsx';

function partnerWhatsapp(phone, message) {
  const digits = String(phone || '').replace(/\D/g, '');
  const number = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  if (!number) return '';
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function displayPhone(phone) {
  const value = String(phone || '').trim();
  return value.startsWith('+62') ? `0${value.slice(3)}` : value;
}

export default function AffiliateStorePage({ referralCode }) {
  const { lang, t } = useLanguage();
  const s = t.affiliateStore;
  const footer = t.home.footer;
  const code = normalizeReferralCode(referralCode);
  const { data, loading, error } = useRemote(`/api/affiliate-catalog/${encodeURIComponent(code)}`, [code]);
  const suspended = error?.data?.code === 'AFFILIATE_SUSPENDED';
  const referralPath = `/ref/${encodeURIComponent(code)}`;
  const storeNavigation = buildReferralNavigation(code, { scoped: true });
  const limitedNavigation = buildReferralNavigation(code, { scoped: true, showSecondary: false });
  const resolvedCode = data?.partner?.referral_code || '';

  useEffect(() => {
    if (!loading && !suspended && !error && resolvedCode) {
      trackAffiliateView({ referralCode: resolvedCode, pageType: 'storefront' });
    }
  }, [loading, suspended, error, resolvedCode]);

  if (loading) return <Layout className="homepage affiliate-store-page" title={s.loadingTitle} navigation={limitedNavigation}>
    <Loading fullscreen showLabel/>
  </Layout>;

  if (suspended) return <Layout className="homepage affiliate-store-page" title={s.suspendedTitle} navigation={limitedNavigation}>
    <section className="affiliate-referral-unavailable" role="status">
      <span className="eyebrow">{s.suspendedEyebrow}</span>
      <div className="affiliate-referral-unavailable-icon" aria-hidden="true">!</div>
      <h1>{s.suspendedHeading}</h1>
      <p>{s.suspendedDesc}</p>
      <small>{s.suspendedNote}</small>
      <a className="button button-primary" href="/">{s.suspendedCta}</a>
    </section>
  </Layout>;

  if (error) return <Layout className="homepage affiliate-store-page" title={s.errorTitle} navigation={limitedNavigation}>
    <ErrorState error={error} homeHref={referralPath}/>
  </Layout>;

  const partnerName = data.partner.display_name;
  const partnerPhone = displayPhone(data.partner.phone);
  const partnerWhatsappUrl = partnerWhatsapp(data.partner.phone, s.waMessage(partnerName));

  return <Layout className="homepage affiliate-store-page" title={s.pageTitle} navigation={storeNavigation}>
    <section className="affiliate-store-hero" id="affiliate-home">
      <div className="affiliate-store-hero-copy">
        <span className="eyebrow">{s.heroEyebrow}</span>
        <h1>{s.heroHeading}</h1>
        <p>{s.heroDescLead}<strong>{code}</strong>.</p>
        <a
          className="button button-primary"
          href="#affiliate-products"
          onClick={() => trackAffiliateClick({
            referralCode: resolvedCode,
            pageType: 'storefront',
            targetType: 'hero_cta',
            targetLabel: 'Lihat pilihan produk',
          })}
        >{s.heroCta}</a>
        <div className="affiliate-partner-contact">
          <div><small>{s.partnerLabel}</small><strong>{partnerName}</strong></div>
          {partnerWhatsappUrl && (
            <a
              href={partnerWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.waAria(partnerName)}
              onClick={() => trackAffiliateClick({
                referralCode: resolvedCode,
                pageType: 'storefront',
                targetType: 'whatsapp',
                targetLabel: 'WhatsApp Partner',
              })}
            >
              <span>WhatsApp</span><b>{partnerPhone}</b>
            </a>
          )}
        </div>
      </div>
      <div className="affiliate-store-brand-mark">
        <img src="/assets/images/brand/daymoment-logo.webp" alt="Daymoment" width="360" height="129" loading="eager" decoding="async" />
      </div>
    </section>

    <section className="affiliate-store-products" id="affiliate-products">
      <>
        <div className="section-heading">
          <span className="eyebrow">{s.showcaseEyebrow(partnerName)}</span>
          <h2>{s.showcaseHeading}</h2>
          <p>{s.showcaseSub}</p>
        </div>
        {!data.templates.length ? <div className="affiliate-store-empty"><span>01</span><h3>{s.emptyTitle}</h3><p>{s.emptyDesc}</p></div> : <div className="affiliate-store-grid">
          {data.templates.map((template, index) => <article className="affiliate-store-card" id={`affiliate-template-${templateSlug(template)}`} key={template.id}>
            <TemplateCover template={template} eager={index < 2} />
            <div className="affiliate-store-card-body">
              <div className="template-meta"><span>{template.category}</span><span>{s.selectedPackages(template.package_count)}</span></div>
              <h3>{template.name}</h3>
              <p>{translateTemplateDescription(template, lang)}</p>
              <div className="affiliate-store-packages">
                {template.packages.map((product) => <div key={product.id}>
                  <span><b>{product.name}</b><small>{translatePackageTagline(product, lang)}</small></span>
                  <strong>{money(product.price)}</strong>
                  <a
                    href={`/order?template=${encodeURIComponent(template.code)}&package=${encodeURIComponent(product.code)}&ref=${encodeURIComponent(code)}`}
                    onClick={() => trackAffiliateClick({
                      referralCode: resolvedCode,
                      pageType: 'storefront',
                      targetType: 'package_order',
                      targetLabel: `Pilih ${template.name} · ${product.name}`,
                      templateCode: template.code,
                      packageCode: product.code,
                    })}
                  >{s.chooseBtn}</a>
                </div>)}
              </div>
              <a
                className="affiliate-store-preview"
                href={`/template/${encodeURIComponent(template.code)}?ref=${encodeURIComponent(code)}`}
                onClick={() => trackAffiliateClick({
                  referralCode: resolvedCode,
                  pageType: 'storefront',
                  targetType: 'template_preview',
                  targetLabel: `Preview ${template.name}`,
                  templateCode: template.code,
                })}
              >{s.previewLink} <span>→</span></a>
            </div>
          </article>)}
        </div>}
      </>
    </section>

    <section className="steps-section affiliate-store-order-steps" id="affiliate-order-steps">
      <div className="section-heading">
        <span className="eyebrow">{s.stepsEyebrow}</span>
        <h2>{s.stepsHeading}</h2>
        <p>{s.stepsSubLead}<strong>{code}</strong>{s.stepsSubTail}</p>
      </div>
      <div className="steps-grid">
        {s.steps.map((step) => (
          <article key={step[0]}><span className="step-number">{step[0]}</span><h3>{step[1]}</h3><p>{step[2]}</p></article>
        ))}
      </div>
    </section>

    <footer className="site-footer" role="contentinfo">
      <a className="brand brand-light brand-wordmark-footer" href={referralPath} aria-label={s.footerBrandAria}><img className="brand-logo brand-logo-wordmark" src="/assets/images/brand/daymoment-logo-white.webp" alt="Daymoment" width="175" height="42" loading="lazy" decoding="async"/></a>
      <p>{s.footerTagline}</p>
      <div className="footer-socials" aria-label={footer.socialsAria}>
        <a className="footer-social-link" href="https://www.instagram.com/daymoment_id" target="_blank" rel="noopener noreferrer" aria-label="Instagram Daymoment"><SocialIcon type="instagram"/><span>Instagram</span></a>
        <a className="footer-social-link" href="https://tiktok.com/@daymoment.id" target="_blank" rel="noopener noreferrer" aria-label="TikTok Daymoment"><SocialIcon type="tiktok"/><span>TikTok</span></a>
        <a className="footer-social-link" href="https://facebook.com/daymoment.id" target="_blank" rel="noopener noreferrer" aria-label="Facebook Daymoment"><SocialIcon type="facebook"/><span>Facebook</span></a>
        <a className="footer-social-link" href="https://wa.me/6285111451135" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Daymoment"><SocialIcon type="whatsapp"/><span>WhatsApp</span></a>
        <a className="footer-social-link" href={footer.gmailUrl} target="_blank" rel="noopener noreferrer" aria-label="Email Daymoment via Gmail"><SocialIcon type="email"/><span>Email</span></a>
      </div>
      <small>© {new Date().getFullYear()} {footer.copyright}</small>
    </footer>
  </Layout>;
}

function SocialIcon({ type }) {
  if (type === 'instagram') return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="17.5" cy="6.5" r="1"/></svg>;
  if (type === 'tiktok') return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 1 1-2.01-2.77V9.4a6.34 6.34 0 1 0 5.32 6.26V8.72a8.16 8.16 0 0 0 4.91 1.63V6.9c-.34 0-.67-.07-1-.21z"/></svg>;
  if (type === 'facebook') return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8h3V4h-3c-3.31 0-6 2.69-6 6v2H5v4h3v8h4v-8h4l1-4h-5v-2c0-1.1.9-2 2-2z"/></svg>;
  if (type === 'whatsapp') return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.78-.88-2.06-.98-.28-.1-.48-.15-.68.15-.2.3-.78.98-.95 1.18-.18.2-.35.23-.65.08-1.77-.89-2.93-1.58-4.1-3.59-.31-.54.31-.5.89-1.67.1-.2.05-.38-.03-.53-.08-.15-.68-1.63-.93-2.24-.24-.59-.49-.51-.68-.52h-.58c-.2 0-.53.08-.8.38-2.76 3.02-1.01 6.79.3 8.53 2.58 3.44 6.27 4.83 8.85 4.02.7-.22 1.78-.73 2.03-1.43.25-.7.25-1.31.18-1.43-.08-.13-.28-.2-.58-.35zM12.04 21.67a9.63 9.63 0 0 1-4.92-1.34l-4.02 1.05 1.08-3.94A9.63 9.63 0 1 1 12.04 21.67z"/></svg>;
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 4H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/></svg>;
}
