import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SITE_TRANSLATIONS, getSavedLang, saveLang } from './siteTranslations.js';

const LanguageContext = createContext({
  lang: 'id',
  setLang: () => {},
  t: SITE_TRANSLATIONS.id,
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(getSavedLang);

  const setLang = useCallback((nextLang) => {
    if (nextLang !== 'id' && nextLang !== 'en') return;
    setLangState(nextLang);
    saveLang(nextLang);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(() => ({
    lang,
    setLang,
    t: SITE_TRANSLATIONS[lang] || SITE_TRANSLATIONS.id,
  }), [lang, setLang]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
