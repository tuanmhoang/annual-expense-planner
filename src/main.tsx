import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom'
import './style.css'

function App() {
  return (
    <>
      <header>
        <nav aria-label="Main navigation">
          <NavLink to="/" end>Planner</NavLink>
          <NavLink to="/about">About</NavLink>
          <NavLink to="/support">Support</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Page title="Annual Expense Planner" />} />
          <Route path="/about" element={<Page title="About" />} />
          <Route path="/support" element={<Page title="Support" />} />
          <Route path="*" element={<Page title="Page not found" />} />
        </Routes>
      </main>
    </>
  )
}

function Page({ title }: { title: string }) {
  return <h1>{title}</h1>
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>,
)
