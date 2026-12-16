'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { LANGUAGE_KEY, translate, type Language } from '../lib/language'

type Context = { language: Language; setLanguage: (language: Language) => void; t: (text: string) => string }
const LanguageContext = createContext<Context>({ language: 'en', setLanguage: () => {}, t: text => text })

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setCurrent] = useState<Language>('vi')
  useEffect(() => { document.documentElement.lang = language }, [language])
  useEffect(() => {
    try {
      const stored = localStorage.getItem(LANGUAGE_KEY)
      if (stored === 'en' || stored === 'vi') { setCurrent(stored); return }
    } catch { /* The app remains usable without storage. */ }
  }, [])
  function setLanguage(value: Language) {
    setCurrent(value)
    try { localStorage.setItem(LANGUAGE_KEY, value) } catch { /* Keep the selection for this session. */ }
  }
  return <LanguageContext.Provider value={{ language, setLanguage, t: text => translate(language, text) }}>{children}</LanguageContext.Provider>
}

export function useLanguage() { return useContext(LanguageContext) }
