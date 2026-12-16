import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom'
import { LanguageProvider, useLanguage } from './components/LanguageProvider'
import { LanguageSelector } from './components/LanguageSelector'
import { AnnualExpensePlanner } from './features/annual-expenses/components/AnnualExpensePlanner'
import './style.css'

function App() {
  const { t } = useLanguage()
  return (
    <>
      <header className="border-b border-[#e0e9e2] bg-white">
        <nav aria-label="Main navigation" className="mx-auto flex max-w-5xl flex-wrap items-center gap-6 px-6 py-3">
          <NavLink to="/" end>{t('Planner')}</NavLink>
          <NavLink to="/about">{t('About')}</NavLink>
          <NavLink to="/support">{t('Support')}</NavLink>
          <span className="ml-auto"><LanguageSelector /></span>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-6 pb-20 pt-10 sm:px-10">
        <Routes>
          <Route path="/" element={<Planner />} />
          <Route path="/about" element={<Page title="About" />} />
          <Route path="/support" element={<Page title="Support" />} />
          <Route path="*" element={<Page title="Page not found" />} />
        </Routes>
      </main>
    </>
  )
}

function Planner() {
  return <AnnualExpensePlanner />
}

function Page({ title }: { title: string }) {
  return <h1>{title}</h1>
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><LanguageProvider><BrowserRouter><App /></BrowserRouter></LanguageProvider></StrictMode>,
)
