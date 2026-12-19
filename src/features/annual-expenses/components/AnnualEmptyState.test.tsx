// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AnnualExpensePlanner } from './AnnualExpensePlanner'
import { LanguageProvider } from '../../../components/LanguageProvider'
import { ANNUAL_DRAFT_KEY, emptyAnnualDraft } from '../lib/storage'

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear() })

it('keeps the introduction until an entry is complete, even when income is enabled', () => {
  render(<AnnualExpensePlanner />)
  expect(screen.getByText('Start your plan')).toBeTruthy()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Include estimated income' }))
  expect(screen.getByText('Start your plan')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Monthly income & expense forecast' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Add your first expense' }))
  expect(document.activeElement).toBe(screen.getByLabelText('January expense 1 name'))
  fireEvent.change(screen.getByLabelText('January expense 1 name'), { target: { value: 'Food' } })
  fireEvent.change(screen.getByLabelText('January expense 1 amount (VND)'), { target: { value: '1000' } })
  expect(screen.queryByText('Start your plan')).toBeNull()
  expect(screen.getByRole('region', { name: 'Monthly income & expense forecast' })).toBeTruthy()
})

it('shows Vietnamese first-use and accessible backup guidance', () => {
  render(<LanguageProvider><AnnualExpensePlanner /></LanguageProvider>)
  expect(screen.getByText('Bắt đầu kế hoạch của bạn')).toBeTruthy()
  expect(screen.getAllByText('Chưa có khoản chi')).toHaveLength(12)
  expect(screen.getByText(/Hãy sao lưu kế hoạch để tránh mất dữ liệu\./)).toBeTruthy()
  const header = screen.getByText('Dữ liệu được lưu trên thiết bị của bạn').closest('summary')!
  const disclosure = header.closest('details')!
  expect(disclosure.open).toBe(false)
  fireEvent.click(header)
  expect(disclosure.open).toBe(true)
  expect(screen.getByText(/Bản sao lưu JSON cho phép khôi phục toàn bộ kế hoạch/)).toBeTruthy()
  fireEvent.click(header)
  expect(disclosure.open).toBe(false)
})

it('shows saved only after a successful save and reports storage errors', () => {
  render(<AnnualExpensePlanner />)
  expect(screen.getByText('Not saved yet')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Plan title'), { target: { value: 'Family' } })
  expect(screen.getByText('Saved on this device')).toBeTruthy()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('unavailable') })
  fireEvent.change(screen.getByLabelText('Plan title'), { target: { value: 'Changed' } })
  expect(screen.getByText('Changes not saved')).toBeTruthy()
  expect(screen.queryByText('Saved on this device')).toBeNull()
})

it('keeps analysis controls when the selected month has no entries', () => {
  const plan = emptyAnnualDraft()
  plan.draft.expenses = [{ id: 'food', month: 1, name: 'Food', amount: '1000', notes: '' }]
  localStorage.setItem(ANNUAL_DRAFT_KEY, JSON.stringify(plan))
  render(<AnnualExpensePlanner />)
  fireEvent.click(screen.getByRole('button', { name: 'Monthly breakdown' }))
  fireEvent.change(screen.getByLabelText('Analysis month'), { target: { value: '2' } })
  expect(screen.getByText('No planned expenses for February yet.')).toBeTruthy()
  expect((screen.getByLabelText('Analysis month') as HTMLSelectElement).value).toBe('2')
})

it('shows the forecast for income-only plans including an explicit zero', () => {
  const plan = emptyAnnualDraft()
  plan.includeEstimatedIncome = true
  plan.incomeItems = [{ id: 'salary', month: 1, name: 'Salary', amount: '1000' }]
  localStorage.setItem(ANNUAL_DRAFT_KEY, JSON.stringify(plan))
  const view = render(<AnnualExpensePlanner />)
  expect(screen.getByRole('region', { name: 'Monthly income & expense forecast' })).toBeTruthy()
  view.unmount()
  plan.incomeItems[0].amount = '0'
  localStorage.setItem(ANNUAL_DRAFT_KEY, JSON.stringify(plan))
  render(<AnnualExpensePlanner />)
  expect(screen.queryByText('Start your plan')).toBeNull()
  expect(screen.getByRole('region', { name: 'Monthly income & expense forecast' })).toBeTruthy()
})

it('keeps hidden income out of the empty view and export availability', () => {
  const plan = emptyAnnualDraft()
  plan.incomeItems = [{ id: 'salary', month: 1, name: 'Salary', amount: '1000' }]
  localStorage.setItem(ANNUAL_DRAFT_KEY, JSON.stringify(plan))
  render(<AnnualExpensePlanner />)
  expect(screen.getByText('Start your plan')).toBeTruthy()
  expect(screen.getAllByRole<HTMLButtonElement>('button', { name: 'Export PDF' }).map(button => button.disabled)).toEqual([true, true])
  expect(screen.queryByText('Salary')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Try a sample plan' })).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Include estimated income' }))
  expect(screen.getByRole('region', { name: 'Monthly income & expense forecast' })).toBeTruthy()
  expect(screen.getAllByRole<HTMLButtonElement>('button', { name: 'Export PDF' }).map(button => button.disabled)).toEqual([false, false])
  expect(JSON.parse(localStorage.getItem(ANNUAL_DRAFT_KEY)!).incomeItems).toEqual(plan.incomeItems)
})

it('distinguishes a valid zero expense from a blank draft and keeps backup available', () => {
  render(<AnnualExpensePlanner />)
  expect(screen.queryByRole('region', { name: 'Monthly expense forecast' })).toBeNull()
  fireEvent.click(screen.getByText('Manage plan'))
  expect((screen.getByRole('button', { name: 'Export CSV' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: 'Download backup (JSON)' }) as HTMLButtonElement).disabled).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Add your first expense' }))
  expect(screen.getByText('Start your plan')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('January expense 1 name'), { target: { value: 'Free' } })
  fireEvent.change(screen.getByLabelText('January expense 1 amount (VND)'), { target: { value: '0' } })
  expect(screen.getByRole('region', { name: 'Monthly expense forecast' })).toBeTruthy()
  expect(screen.getAllByRole<HTMLButtonElement>('button', { name: 'Export PDF' }).map(button => button.disabled)).toEqual([false, false])
  expect((screen.getByRole('button', { name: 'Export CSV' }) as HTMLButtonElement).disabled).toBe(false)
})
