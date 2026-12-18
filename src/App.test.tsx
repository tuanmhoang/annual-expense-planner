// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { LanguageProvider } from './components/LanguageProvider'

vi.mock('./features/annual-expenses/components/AnnualExpensePlanner', () => ({ AnnualExpensePlanner: () => <h1>Planner content</h1> }))
afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear() })

it('keeps support in the footer and opens its localized page', () => {
  render(<LanguageProvider><MemoryRouter><App /></MemoryRouter></LanguageProvider>)
  const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' })
  expect(within(nav).getByRole('link', { name: 'Lập kế hoạch' })).toBeTruthy()
  expect(within(nav).getByRole('link', { name: 'Giới thiệu' })).toBeTruthy()
  expect(within(nav).queryByRole('link', { name: /cà phê|Ủng hộ/ })).toBeNull()
  const footer = screen.getByRole('contentinfo')
  expect(within(footer).getByText(`© ${new Date().getFullYear()} Annual Expense Planner`)).toBeTruthy()
  expect(within(footer).queryByText('Góp ý')).toBeNull()
  fireEvent.click(within(footer).getByRole('link', { name: 'Mời tôi một ly cà phê' }))
  expect(screen.getByRole('heading', { name: 'Mời tôi một ly cà phê' })).toBeTruthy()
  expect(screen.getByText(/Nếu bạn thấy công cụ hữu ích/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Language / Ngôn ngữ'), { target: { value: 'en' } })
  expect(screen.getByRole('heading', { name: 'Buy me a coffee' })).toBeTruthy()
  expect(screen.getByText(/This tool is independently developed/)).toBeTruthy()
})

it('supports direct access to the support route', () => {
  render(<LanguageProvider><MemoryRouter initialEntries={['/support']}><App /></MemoryRouter></LanguageProvider>)
  expect(screen.getByRole('heading', { name: 'Mời tôi một ly cà phê' })).toBeTruthy()
  expect(screen.getAllByRole('contentinfo')).toHaveLength(1)
  expect(screen.getByAltText('Mã QR chuyển khoản ngân hàng').getAttribute('src')).toBe('/support-qr-crop.png')
  expect(screen.getByRole('link', { name: 'GitHub' }).getAttribute('href')).toBe('https://github.com/tuanmhoang/annual-expense-planner')
  fireEvent.click(screen.getByRole('link', { name: 'Quay lại lập kế hoạch' }))
  expect(screen.getByRole('heading', { name: 'Planner content' })).toBeTruthy()
})

it('shows only configured public links and complete receiving details and copies the displayed account', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const config = { repositoryUrl: 'https://github.com/example/project', bankTransfer: { qrImage: '/bank-qr.png', bank: 'Example bank', accountHolder: 'Example holder', accountNumber: '123456' } }
  render(<LanguageProvider><MemoryRouter initialEntries={['/support']}><App config={config} /></MemoryRouter></LanguageProvider>)
  const link = screen.getByRole('link', { name: 'GitHub' })
  expect(link.getAttribute('href')).toBe(config.repositoryUrl)
  expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  expect(screen.getByAltText('Mã QR chuyển khoản ngân hàng').getAttribute('src')).toBe('/bank-qr.png')
  expect(screen.getByText('123456')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Sao chép số tài khoản' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith('123456'))
  expect(await screen.findByText('Đã sao chép')).toBeTruthy()
  writeText.mockRejectedValueOnce(new Error('denied'))
  fireEvent.click(screen.getByRole('button', { name: 'Sao chép số tài khoản' }))
  expect(await screen.findByText('Không thể sao chép. Vui lòng tự sao chép số tài khoản.')).toBeTruthy()
})

it('does not display incomplete bank details or an invalid repository URL', () => {
  const config = { repositoryUrl: 'javascript:alert(1)', bankTransfer: { qrImage: '/bank-qr.png', bank: 'Example bank', accountHolder: '', accountNumber: '123456' } }
  render(<LanguageProvider><MemoryRouter initialEntries={['/support']}><App config={config} /></MemoryRouter></LanguageProvider>)
  expect(screen.queryByAltText('Mã QR chuyển khoản ngân hàng')).toBeNull()
  expect(screen.queryByText('123456')).toBeNull()
  expect(screen.queryByRole('link', { name: 'GitHub' })).toBeNull()
})

it('clears the copy confirmation after two seconds', async () => {
  vi.useFakeTimers()
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } })
  render(<LanguageProvider><MemoryRouter initialEntries={['/support']}><App /></MemoryRouter></LanguageProvider>)
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Sao chép số tài khoản' })) })
  expect(screen.getByText('Đã sao chép')).toBeTruthy()
  act(() => { vi.advanceTimersByTime(2000) })
  expect(screen.queryByText('Đã sao chép')).toBeNull()
})

it('shows a read-only localized example without changing the saved plan', () => {
  const key = 'annual-expense-planner.draft.v1'
  localStorage.setItem(key, 'existing plan')
  render(<LanguageProvider><MemoryRouter initialEntries={['/about']}><App /></MemoryRouter></LanguageProvider>)
  expect(screen.getByRole('heading', { name: 'Kế hoạch chi tiêu năm' })).toBeTruthy()
  expect(screen.getByText('Một ví dụ đơn giản')).toBeTruthy()
  expect(screen.getAllByText('270,000,000').length).toBeGreaterThan(0)
  expect(screen.getAllByText('144,000,000').length).toBeGreaterThan(0)
  expect(screen.getByText('126,000,000')).toBeTruthy()
  const summary = screen.getByRole('region', { name: 'Tổng quan kế hoạch năm' })
  expect(within(summary).getByText('12,000,000')).toBeTruthy()
  expect(within(summary).getByText('22,500,000')).toBeTruthy()
  expect(within(summary).getByText('10,500,000')).toBeTruthy()
  expect(within(summary).getByText('Tháng 2 · 40,000,000')).toBeTruthy()
  expect(within(summary).getByText('Tháng 2, Tháng 7 · 22,000,000')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Xem mã nguồn trên GitHub' })).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Language / Ngôn ngữ'), { target: { value: 'en' } })
  expect(screen.getByRole('heading', { name: 'Annual Expense Planner' })).toBeTruthy()
  expect(screen.getByText('A simple example')).toBeTruthy()
  fireEvent.click(screen.getByRole('link', { name: 'Start planning' }))
  expect(screen.getByRole('heading', { name: 'Planner content' })).toBeTruthy()
  expect(localStorage.getItem(key)).toBe('existing plan')
})
