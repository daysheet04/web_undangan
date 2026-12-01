import React from 'react';
import { Layout } from '../components/Layout.jsx';
import { useLanguage } from '../lib/LanguageContext.jsx';

export default function NotFoundPage() {
  const { t } = useLanguage();
  const nf = t.notFound;
  return (
    <Layout title={nf.pageTitle}>
      <div className="app-error">
        <div>
          <h1>{nf.heading}</h1>
          <p>{nf.description}</p>
          <a href="/">{nf.backHome}</a>
        </div>
      </div>
    </Layout>
  );
}
