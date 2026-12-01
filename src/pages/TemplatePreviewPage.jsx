import React, { useEffect, useState } from 'react';
import { Layout, Loading, ErrorState } from '../components/Layout.jsx';
import TemplateSwitcherDropdown from '../components/TemplateSwitcherDropdown.jsx';
import { money } from '../lib/api.js';
import { trackAffiliateClick, trackAffiliateView } from '../lib/affiliateTraffic.js';
import { useRemote } from '../lib/hooks.js';
import { useLanguage } from '../lib/LanguageContext.jsx';
import { translatePackageTagline, translateTemplateDescription } from '../lib/siteTranslations.js';
import { buildReferralNavigation, normalizeReferralCode, referralBackHref } from '../lib/referralNavigation.js';
import { templatePreviewPath, templateSlug } from '../lib/templateSlug.js';

function PreviewPhone({ template, active }) {
  return (
    <div className="phone-mockup preview-phone">
      <div className="phone-speaker" />
      <iframe
        key={`${template.code}-${active.code}`}
        className="preview-iframe"
        title={`Preview ${template.name} — ${active.name}`}
        src={`${templatePreviewPath(template)}?embed=1&package=${active.code}`}
      />
    </div>
  );
}

export default function TemplatePreviewPage({ code }) {
  const { lang, t } = useLanguage();
  const p = t.preview;
  const pageQuery = new URLSearchParams(window.location.search);
  const referralCode = normalizeReferralCode(pageQuery.get('ref'));
  const referralNav = buildReferralNavigation(referralCode);
  const referralHomeHref = referralNav?.homeHref || '/';
  const requestedPackage = pageQuery.get('package') || '';
  const referralQuery = referralCode ? `?ref=${encodeURIComponent(referralCode)}` : '';
  const [selectedCode, setSelectedCode] = useState(code);

  useEffect(() => {
    setSelectedCode(code);
  }, [code]);

  const { data, loading, error } = useRemote(`/api/templates/${selectedCode}${referralQuery}`, [selectedCode, referralCode]);
  const catalogPath = referralCode ? `/api/affiliate-catalog/${encodeURIComponent(referralCode)}` : '/api/templates';
  const catalogState = useRemote(catalogPath, [catalogPath]);
  const availableTemplates = catalogState.data?.templates || [];

  const [selected, setSelected] = useState(requestedPackage || 'signature');
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches
  ));

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 720px)');
    const handleChange = (event) => {
      setIsMobile(event.matches);
      if (!event.matches) setMobilePreviewOpen(false);
    };

    setIsMobile(mediaQuery.matches);
    if (mediaQuery.addEventListener) mediaQuery.addEventListener('change', handleChange);
    else mediaQuery.addListener(handleChange);

    return () => {
      if (mediaQuery.removeEventListener) mediaQuery.removeEventListener('change', handleChange);
      else mediaQuery.removeListener(handleChange);
    };
  }, []);

  useEffect(() => {
    if (!mobilePreviewOpen) return undefined;

    document.body.classList.add('mobile-preview-open');
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setMobilePreviewOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.classList.remove('mobile-preview-open');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobilePreviewOpen]);

  const verifiedReferralCode = !loading && !error && data?.referral_verified ? referralCode : '';
  const loadedTemplateCode = data?.template?.code || '';
  const loadedTemplateName = data?.template?.name || '';
  const hasLoadedPackages = Boolean(data?.template?.packages?.length);

  useEffect(() => {
    if (verifiedReferralCode && loadedTemplateCode && hasLoadedPackages) {
      trackAffiliateView({
        referralCode: verifiedReferralCode,
        pageType: 'template',
        templateCode: loadedTemplateCode,
        templateName: loadedTemplateName,
      });
    }
  }, [verifiedReferralCode, loadedTemplateCode, loadedTemplateName, hasLoadedPackages]);

  if (loading && !data?.template) return <Layout className="preview-page" navigation={referralNav}><Loading fullscreen /></Layout>;
  if (error) return <Layout className="preview-page" navigation={referralNav}><ErrorState error={error} homeHref={referralHomeHref} /></Layout>;

  const template = data.template;
  const activeRequestedPackage = selectedCode === code ? requestedPackage : '';
  if (activeRequestedPackage && !template.packages.some((item) => item.code === activeRequestedPackage)) {
    return <Layout className="preview-page" navigation={referralNav}><ErrorState error={new Error(p.errMaintenancePkg)} homeHref={referralHomeHref} /></Layout>;
  }
  if (!template.packages.length) return <Layout className="preview-page" navigation={referralNav}><ErrorState error={new Error(referralCode ? p.errNoPackagesRef : p.errNoPackagesAll)} homeHref={referralHomeHref} /></Layout>;
  const active = template.packages.find((item) => item.code === selected) || template.packages[0];

  const handleTemplateSwitch = (nextTemplate) => {
    const nextCode = nextTemplate?.code;
    if (!nextCode || nextCode === template.code) return;
    setSelectedCode(nextCode);
    setMobilePreviewOpen(false);
    try {
      window.history.replaceState({}, '', `${templatePreviewPath(nextTemplate)}${referralQuery}`);
    } catch {}
  };

  const viewPackage = (item) => {
    const packageCode = typeof item === 'string' ? item : item.code;
    const packageName = typeof item === 'string' ? item : item.name;
    if (verifiedReferralCode) {
      trackAffiliateClick({
        referralCode: verifiedReferralCode,
        pageType: 'template',
        targetType: 'package_switch',
        targetLabel: `Lihat Paket ${template.name} · ${packageName}`,
        templateCode: template.code,
        packageCode,
      });
    }
    setSelected(packageCode);
    if (isMobile) setMobilePreviewOpen(true);
  };

  return (
    <Layout className="preview-page" title={p.pageTitle(template.name)} navigation={referralNav}>
      <section className="preview-showcase">
        <div className="preview-info">
          <div className="preview-meta-row">
            <a className="back-link preview-back-circle" href={referralBackHref(referralCode, templateSlug(template))} aria-label={p.backAria} title={p.backAria}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </a>
            <span className="category-pill">{template.category}</span>
          </div>
          <h1>{template.name}</h1>
          <p>{translateTemplateDescription(template, lang)}</p>

          <TemplateSwitcherDropdown
            className="preview-template-switcher"
            templates={availableTemplates}
            currentTemplate={template}
            onSelect={handleTemplateSwitch}
          />

          <div className="preview-package-heading">
            <span>{p.packageHeading}</span>
            <p>{p.packageSub}</p>
          </div>

          <div className="preview-package-grid">
            {template.packages.map((item) => {
              const isActive = item.code === active.code;
              const isBeingViewed = isActive && (!isMobile || mobilePreviewOpen);
              return (
                <article
                  className={`preview-package-card ${isActive ? 'active' : ''}`}
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isBeingViewed}
                  onClick={() => viewPackage(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      viewPackage(item);
                    }
                  }}
                >
                  {item.code === 'signature' && <span className="preview-package-badge">{p.popularBadge}</span>}
                  <div className="preview-package-name">
                    <strong>{item.name}</strong>
                    <b>{money(item.price)}</b>
                  </div>
                  <p>{translatePackageTagline(item, lang)}</p>
                  <div className={`package-photo-demo package-photo-demo-${item.gallery_limit}`}>
                    {Array.from({ length: item.gallery_limit }, (_, index) => (
                      <i key={index}><span>{index + 1}</span></i>
                    ))}
                  </div>
                  <ul>
                    <li>{p.photosFeature(item.gallery_limit)}</li>
                    <li>{item.has_music ? p.hasMusic : p.noMusic}</li>
                    <li>{item.has_wishes ? p.hasWishes : p.noWishes}</li>
                    <li>{item.has_gift ? p.hasGift : p.noGift}</li>
                  </ul>
                  <button
                    type="button"
                    className={`button ${isBeingViewed ? 'button-primary' : 'button-secondary'} preview-package-button`}
                    onClick={(e) => {
                      e.stopPropagation();
                      viewPackage(item);
                    }}
                    aria-pressed={isBeingViewed}
                  >
                    {isBeingViewed ? p.viewingBtn : p.viewPkgBtn(item.name)}
                  </button>
                </article>
              );
            })}
          </div>

          <a
            className="button button-primary preview-order-button"
            href={`/order?template=${encodeURIComponent(templateSlug(template))}&package=${active.code}${referralCode ? `&ref=${encodeURIComponent(referralCode)}` : ''}`}
            onClick={() => {
              if (verifiedReferralCode) {
                trackAffiliateClick({
                  referralCode: verifiedReferralCode,
                  pageType: 'template',
                  targetType: 'package_order',
                  targetLabel: `Pilih Paket ${template.name} · ${active.name}`,
                  templateCode: template.code,
                  packageCode: active.code,
                });
              }
            }}
          >
            {p.orderPkgBtn(active.name)}
          </a>
        </div>

        {!isMobile && (
          <div className="preview-phone-wrap preview-phone-wrap--desktop">
            <div className="preview-phone-label">
              <div className="preview-phone-label-info">
                <span>{p.phonePreviewPrefix} <b>{active.name}</b></span>
                <small>{p.phoneHint}</small>
              </div>
              <a
                href={`${templatePreviewPath(template)}?embed=1&package=${encodeURIComponent(active.code)}${referralCode ? `&ref=${encodeURIComponent(referralCode)}` : ''}`}
                target="_blank"
                rel="noopener noreferrer"
                className="preview-direct-link"
                title={p.openDirectTitle(active.name)}
                onClick={() => {
                  if (verifiedReferralCode) {
                    trackAffiliateClick({
                      referralCode: verifiedReferralCode,
                      pageType: 'template',
                      targetType: 'direct_preview',
                      targetLabel: `Buka Preview ${template.name} · ${active.name}`,
                      templateCode: template.code,
                      packageCode: active.code,
                    });
                  }
                }}
              >
                <span>{p.openDirectLink}</span>
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
              </a>
            </div>
            <PreviewPhone template={template} active={active} />
          </div>
        )}
      </section>

      {isMobile && mobilePreviewOpen && (
        <div
          className="mobile-preview-modal is-open"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${active.name}`}
          onClick={() => setMobilePreviewOpen(false)}
        >
          <div className="mobile-preview-dialog" onClick={(event) => event.stopPropagation()}>
            <div className="mobile-preview-toolbar">
              <div className="mobile-preview-toolbar-info">
                <small>{p.mobileViewing}</small>
                <strong>{active.name}</strong>
                <a
                  href={`${templatePreviewPath(template)}?embed=1&package=${encodeURIComponent(active.code)}${referralCode ? `&ref=${encodeURIComponent(referralCode)}` : ''}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="preview-direct-link"
                  title={p.openDirectTitle(active.name)}
                  onClick={() => {
                    if (verifiedReferralCode) {
                      trackAffiliateClick({
                        referralCode: verifiedReferralCode,
                        pageType: 'template',
                        targetType: 'direct_preview',
                        targetLabel: `Buka Preview ${template.name} · ${active.name}`,
                        templateCode: template.code,
                        packageCode: active.code,
                      });
                    }
                  }}
                >
                  <span>{p.openDirectLink}</span>
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    <polyline points="15 3 21 3 21 9" />
                    <line x1="10" y1="14" x2="21" y2="3" />
                  </svg>
                </a>
              </div>
              <button
                type="button"
                className="mobile-preview-close"
                aria-label={p.mobileCloseAria}
                onClick={() => setMobilePreviewOpen(false)}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
            <div className="mobile-preview-body">
              <PreviewPhone template={template} active={active} />
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
