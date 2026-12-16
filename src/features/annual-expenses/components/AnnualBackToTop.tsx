'use client'

import { useEffect, useState, type RefObject } from 'react'
import { ArrowUp } from 'lucide-react'
import { useLanguage } from '../../../components/LanguageProvider'

export function AnnualBackToTop({ headingRef }: { headingRef: RefObject<HTMLHeadingElement | null> }) {
  const { t } = useLanguage()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const update = () => setVisible((headingRef.current?.getBoundingClientRect().top ?? 0) < -300)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [headingRef])

  if (!visible) return null
  return <button type="button" className="fixed bottom-4 right-4 z-30 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#315d43] px-4 text-sm font-semibold text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244638]" onClick={() => {
    const heading = headingRef.current
    if (!heading) return
    heading.focus({ preventScroll: true })
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    heading.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' })
  }}><ArrowUp aria-hidden="true" size={16} />{t('Back to top')}</button>
}
