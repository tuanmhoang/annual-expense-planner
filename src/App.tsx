import { Coffee } from 'lucide-react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { useLanguage } from './components/LanguageProvider'
import { LanguageSelector } from './components/LanguageSelector'
import { AnnualExpensePlanner } from './features/annual-expenses/components/AnnualExpensePlanner'

export function App() {
  const { t } = useLanguage()
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[#e0e9e2] bg-white">
        <nav aria-label={t('Main navigation')} className="mx-auto flex max-w-5xl flex-wrap items-center gap-6 px-6 py-3 sm:px-10">
          <NavLink to="/" end>{t('Planner')}</NavLink>
          <NavLink to="/about">{t('About')}</NavLink>
          <span className="ml-auto"><LanguageSelector /></span>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-8 pt-10 sm:px-10">
        <Routes>
          <Route path="/" element={<AnnualExpensePlanner />} />
          <Route path="/about" element={<Page title="About" />} />
          <Route path="/support" element={<Support />} />
          <Route path="*" element={<Page title="Page not found" />} />
        </Routes>
      </main>
      <footer className="mx-auto w-full max-w-5xl px-6 sm:px-10">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[#d5ded6] py-4 text-[13px] text-[#627269]">
          <span>© {new Date().getFullYear()} Annual Expense Planner</span>
          <Link to="/support" className="inline-flex min-h-11 items-center gap-1.5 text-[#516b5c] hover:text-[#28513d] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28513d]"><Coffee size={16} aria-hidden="true" />{t('Buy me a coffee')}</Link>
        </div>
      </footer>
    </div>
  )
}

function Support() {
  const { t } = useLanguage()
  return <div><h1 className="text-3xl font-medium tracking-tight">{t('Buy me a coffee')}</h1><p className="mt-4 max-w-2xl text-sm leading-6">{t('This tool is independently developed and completely free to use. If you find it useful, you can buy me a coffee to support the development of more free tools.')}</p></div>
}

function Page({ title }: { title: string }) {
  return <h1>{title}</h1>
}
