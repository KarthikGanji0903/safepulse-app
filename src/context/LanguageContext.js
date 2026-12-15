import React, { createContext, useContext, useState, useEffect } from 'react';
import { LANGUAGES, TRANSLATIONS } from './translations/index.js';

export { LANGUAGES, TRANSLATIONS };

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  // Main default must be English ('en')
  const [currentLang, setCurrentLang] = useState(() => {
    const savedCode = localStorage.getItem('safepulse_lang_code');
    if (savedCode && ['en', 'te', 'hi', 'ta'].includes(savedCode)) {
      return savedCode;
    }
    const savedName = localStorage.getItem('safepulse_lang');
    if (savedName) {
      const match = LANGUAGES.find(l => l.name === savedName);
      if (match) return match.id;
    }
    return 'en'; // Strict default: English
  });

  const selectedLanguageObj = LANGUAGES.find(l => l.id === currentLang) || LANGUAGES[0];

  useEffect(() => {
    // Persist to localStorage
    localStorage.setItem('safepulse_lang_code', currentLang);
    localStorage.setItem('safepulse_lang', selectedLanguageObj.name);
    localStorage.setItem('safepulse_voice_lang', selectedLanguageObj.voiceLang);

    // Update document HTML lang attribute
    if (typeof document !== 'undefined') {
      document.documentElement.lang = currentLang;
    }
  }, [currentLang, selectedLanguageObj]);

  const setLanguage = (langIdOrName) => {
    const found = LANGUAGES.find(l => l.id === langIdOrName || l.name === langIdOrName);
    if (found) {
      setCurrentLang(found.id);
    }
  };

  const t = (key, fallback = '') => {
    const langDict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
    if (langDict && langDict[key] !== undefined) {
      return langDict[key];
    }
    // Fallback to English dictionary
    if (TRANSLATIONS.en && TRANSLATIONS.en[key] !== undefined) {
      return TRANSLATIONS.en[key];
    }
    return fallback || key;
  };

  const value = {
    currentLang,
    selectedLanguage: selectedLanguageObj.name,
    selectedLanguageObj,
    languages: LANGUAGES, // Order: English, Telugu, Hindi, Tamil
    setLanguage,
    t,
    translations: TRANSLATIONS[currentLang] || TRANSLATIONS.en
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
