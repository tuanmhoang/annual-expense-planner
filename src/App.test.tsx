// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { LanguageProvider } from './components/LanguageProvider'

vi.mock('./features/annual-expenses/components/AnnualExpensePlanner', () => ({ AnnualExpensePlanner: () => <h1>Planner content</h1> }))
afterEach(() => { cleanup(); localStorage.clear() })

it('keeps support in the footer and opens its localized page', () => {
  render(<LanguageProvider><MemoryRouter><App /></MemoryRouter></LanguageProvider>)
  const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' })
  expect(within(nav).getByRole('link', { name: 'Lập kế hoạch' })).toBeTruthy()
  expect(within(nav).getByRole('link', { name: 'Giới thiệu' })).toBeTruthy()
  expect(within(nav).queryByRole('link', { name: /cà phê|Ủng hộ/ })).toBeNull()
  const footer = screen.getByRole('contentinfo')
  expect(within(footer).getByText(`© ${new Date().getFullYear()} Annual Expense Planner`)).toBeTruthy()
  expect(within(footer).queryByText('Góp ý')).toBeNull()
  fireEvent.click(within(footer).getByRole('link', { name: 'Mời mình một ly cà phê' }))
  expect(screen.getByRole('heading', { name: 'Mời mình một ly cà phê' })).toBeTruthy()
  expect(screen.getByText(/Công cụ này được phát triển độc lập/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Language / Ngôn ngữ'), { target: { value: 'en' } })
  expect(screen.getByRole('heading', { name: 'Buy me a coffee' })).toBeTruthy()
  expect(screen.getByText(/This tool is independently developed/)).toBeTruthy()
})

it('supports direct access to the support route', () => {
  render(<LanguageProvider><MemoryRouter initialEntries={['/support']}><App /></MemoryRouter></LanguageProvider>)
  expect(screen.getByRole('heading', { name: 'Mời mình một ly cà phê' })).toBeTruthy()
  expect(screen.getAllByRole('contentinfo')).toHaveLength(1)
})
