import React, { useCallback, useEffect, useState } from 'react';
import { Layout, Loading, ErrorState } from '../components/Layout.jsx';
import { money, post } from '../lib/api.js';
import { useRemote } from '../lib/hooks.js';
import { useLanguage } from '../lib/LanguageContext.jsx';
import { translatePaymentStatus } from '../lib/siteTranslations.js';
import { buildReferralNavigation, normalizeReferralCode } from '../lib/referralNavigation.js';

const SNAP_RETURN_STORAGE_PREFIX = 'daymoment:snap-return:';

function shouldUseSnapRedirect() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '')) {
    return true;
  }
  return Boolean(
    window.matchMedia?.('(max-width: 900px) and (pointer: coarse)').matches
    || window.matchMedia?.('(max-width: 768px)').matches,
  );
}

function isSafeMidtransRedirectUrl(url) {
  return /^https:\/\/app(?:\.sandbox)?\.midtrans\.com\//i.test(String(url || '').trim());
}

function snapReturnStorageKey(code) {
  return `${SNAP_RETURN_STORAGE_PREFIX}${code}`;
}

function readSnapReturnFlag(code) {
  if (!code || typeof sessionStorage === 'undefined') return false;
  try {
    return sessionStorage.getItem(snapReturnStorageKey(code)) === '1';
  } catch {
    return false;
  }
}

function writeSnapReturnFlag(code) {
  if (!code || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(snapReturnStorageKey(code), '1');
  } catch {
    // Ignore storage restrictions in private browsing.
  }
}

function clearSnapReturnFlag(code) {
  if (!code || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem(snapReturnStorageKey(code));
  } catch {
    // Ignore storage restrictions in private browsing.
  }
}

function loadSnap({ scriptUrl, clientKey }, errMsg) {
  return new Promise((resolve, reject) => {
    if (window.snap) {
      resolve(window.snap);
      return;
    }
    const existing = document.querySelector(`script[src="${scriptUrl}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.snap), { once: true });
      existing.addEventListener('error', () => reject(new Error(errMsg)), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.dataset.clientKey = clientKey;
    script.async = true;
    script.onload = () => resolve(window.snap);
    script.onerror = () => reject(new Error(errMsg));
    document.head.appendChild(script);
  });
}

export default function PaymentPage({ code }) {
  const { lang, t } = useLanguage();
  const pm = t.payment;
  const { data, loading, error, reload } = useRemote(`/api/orders/${code}`, [code]);
  const [working, setWorking] = useState(false);
  const [checking, setChecking] = useState(false);
  const [noticeState, setNoticeState] = useState({ type: '', status: '' });
  const editorUrl = data?.order?.editor_url;
  const referralCode = normalizeReferralCode(
    new URLSearchParams(window.location.search).get('ref') || data?.order?.affiliate_referral_code || '',
  );
  const referralNav = buildReferralNavigation(referralCode);
  const referralHomeHref = referralNav?.homeHref || '/';

  useEffect(() => {
    if (editorUrl) window.location.replace(editorUrl);
  }, [editorUrl]);

  const hasLoadedOrder = Boolean(!loading && !error && data?.order);

  const checkStatus = useCallback(async (quiet = false, { pendingType = '' } = {}) => {
    setChecking(true);
    try {
      const result = await post(`/api/orders/${code}/payment-status`, {});
      if (result.redirect) {
        window.location.href = result.redirect;
        return;
      }
      if (result.payment_status === 'pending') {
        setNoticeState({ type: pendingType || 'notReceived', status: '' });
      } else {
        setNoticeState({ type: 'status', status: result.payment_status || '' });
      }
      reload();
    } catch (failure) {
      if (!quiet) window.showToast?.(failure.message, 'error');
    } finally {
      setChecking(false);
    }
  }, [code, reload]);

  useEffect(() => {
    if (!hasLoadedOrder || editorUrl) return;
    const url = new URL(window.location.href);
    const hasSnapParams = url.searchParams.has('order_id')
      || url.searchParams.has('status_code')
      || url.searchParams.has('transaction_status');
    const hasReturnFlag = readSnapReturnFlag(code);
    if (!hasSnapParams && !hasReturnFlag) return;

    const txStatus = String(url.searchParams.get('transaction_status') || '').toLowerCase();
    if (hasSnapParams) {
      url.searchParams.delete('order_id');
      url.searchParams.delete('status_code');
      url.searchParams.delete('transaction_status');
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    }
    clearSnapReturnFlag(code);
    setWorking(false);

    let initialType = 'incomplete';
    let pendingType = 'incomplete';
    if (txStatus === 'settlement' || txStatus === 'capture') {
      initialType = 'verifying';
      pendingType = '';
    } else if (txStatus === 'pending') {
      initialType = 'pending';
      pendingType = 'pending';
    }
    setNoticeState({ type: initialType, status: '' });
    checkStatus(true, { pendingType });
  }, [code, hasLoadedOrder, editorUrl, checkStatus]);

  useEffect(() => {
    const handlePageShow = (event) => {
      setWorking(false);
      if (event.persisted && readSnapReturnFlag(code)) {
        clearSnapReturnFlag(code);
        setNoticeState({ type: 'incomplete', status: '' });
        checkStatus(true, { pendingType: 'incomplete' });
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [code, checkStatus]);

  const resolvedNotice = noticeState.type === 'pending' ? pm.noticePending
    : noticeState.type === 'incomplete' ? pm.noticeIncomplete
    : noticeState.type === 'error' ? pm.noticeError
    : noticeState.type === 'verifying' ? pm.noticeVerifying
    : noticeState.type === 'notReceived' ? pm.noticeNotReceived
    : noticeState.type === 'status' ? pm.noticeStatusPrefix(translatePaymentStatus(noticeState.status, lang))
    : '';

  if (loading) return <Layout className="payment-page" navigation={referralNav}><Loading fullscreen /></Layout>;
  if (error) return <Layout className="payment-page" navigation={referralNav}><ErrorState error={error} homeHref={referralHomeHref} /></Layout>;
  const order = data.order;

  const pay = async () => {
    setWorking(true);
    setNoticeState({ type: '', status: '' });
    let redirecting = false;
    try {
      const result = await post(`/api/orders/${code}/payment-token`, {});
      if (result.redirect) {
        redirecting = true;
        window.location.href = result.redirect;
        return;
      }
      if (shouldUseSnapRedirect() && isSafeMidtransRedirectUrl(result.redirectUrl)) {
        redirecting = true;
        writeSnapReturnFlag(code);
        window.location.assign(result.redirectUrl);
        return;
      }
      const snap = await loadSnap(result, pm.errLoadMidtrans);
      snap.pay(result.token, {
        onSuccess: () => checkStatus(),
        onPending: () => {
          setNoticeState({ type: 'pending', status: '' });
          checkStatus(true, { pendingType: 'pending' });
        },
        onError: () => setNoticeState({ type: 'error', status: '' }),
        onClose: () => setNoticeState({ type: 'incomplete', status: '' }),
      });
    } catch (failure) {
      window.showToast?.(failure.message, 'error');
    } finally {
      if (!redirecting) setWorking(false);
    }
  };

  return <Layout className="payment-page" title={pm.pageTitle(order.order_code)} navigation={referralNav}>
    <section className="flow-page payment-flow">
      <a className="back-link" href={referralHomeHref}>{pm.backHome}</a>
      <div className="payment-card">
        <div className="payment-icon"><svg viewBox="0 0 64 64"><rect x="8" y="15" width="48" height="36" rx="8"/><path d="M8 26h48M18 40h12"/></svg></div>
        <span className={`status-badge ${order.payment_status}`}><i/> {order.payment_status === 'paid' ? pm.statusPaid : pm.statusPending}</span>
        <h1>{pm.heading}</h1>
        <p>{pm.description}</p>
        <dl className="order-details">
          <div><dt>{pm.orderCodeLabel}</dt><dd>{order.order_code}</dd></div>
          <div><dt>{pm.customerNameLabel}</dt><dd>{order.customer_name}</dd></div>
          <div><dt>{pm.templateLabel}</dt><dd>{order.template_name}</dd></div>
          <div><dt>{pm.packageLabel}</dt><dd>{order.package_name}</dd></div>
          <div><dt>{pm.totalLabel}</dt><dd>{money(order.package_price)}</dd></div>
          <div><dt>{pm.paymentStatusLabel}</dt><dd>{translatePaymentStatus(order.payment_status, lang)}</dd></div>
        </dl>
        {resolvedNotice && <div className="payment-notice">{resolvedNotice}</div>}
        <div className="payment-actions">
          <button className="button button-primary button-wide" type="button" onClick={pay} disabled={working || checking}>{working ? pm.openingMidtrans : pm.payNow}</button>
          <button className="button button-secondary button-wide" type="button" onClick={() => checkStatus()} disabled={working || checking}>{checking ? pm.checkingStatus : pm.checkStatus}</button>
        </div>
        <small className="secure-note">{pm.secureNote}</small>
      </div>
    </section>
  </Layout>;
}
