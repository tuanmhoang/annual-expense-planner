'use client'

import { useLanguage } from './LanguageProvider'
import type { Language } from '../lib/language'

export function LanguageSelector() {
  const { language, setLanguage } = useLanguage()
  return <label className="text-xs font-medium text-[#526f60]"><span className="sr-only">Language / Ngôn ngữ</span><select aria-label="Language / Ngôn ngữ" className="min-h-11 rounded-lg border border-[#d5e0d4] bg-white px-2 text-sm text-[#1e3029]" value={language} onChange={event => setLanguage(event.target.value as Language)}><option value="vi">Tiếng Việt</option><option value="en">English</option></select></label>
}
