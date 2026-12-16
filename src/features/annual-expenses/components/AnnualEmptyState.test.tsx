// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { AnnualExpensePlanner } from './AnnualExpensePlanner'
import { ANNUAL_DRAFT_KEY, emptyAnnualDraft } from '../lib/storage'

afterEach(() => { cleanup(); localStorage.clear() })

it('keeps the introduction until there is a positive amount, even when income is enabled', () => {
  render(<AnnualExpensePlanner />)
  expect(screen.getByText('Start planning your year')).toBeTruthy()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Include estimated income' }))
  expect(screen.getByText('Start planning your year')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Monthly income & expense forecast' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Add your first expense' }))
  fireEvent.change(screen.getByLabelText('January expense 1 name'), { target: { value: 'Food' } })
  fireEvent.change(screen.getByLabelText('January expense 1 amount (VND)'), { target: { value: '1000' } })
  expect(screen.queryByText('Start planning your year')).toBeNull()
  expect(screen.getByRole('region', { name: 'Monthly income & expense forecast' })).toBeTruthy()
})

it('shows the forecast for income-only plans and returns to the introduction at zero', () => {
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
  expect(screen.getByText('Start planning your year')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Monthly income & expense forecast' })).toBeNull()
})
