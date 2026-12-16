import { describe, expect, it } from 'vitest'
import { previewAnnualExpenses, type AnnualExpenseDraft } from './model'
import { previewIncomePlan } from './income'
import type { IncomeDraft } from './storage'

const income = (id: string, month: number, amount: string, name = id): IncomeDraft => ({ id, month, name, amount })
const plan: AnnualExpenseDraft = { title: 'Family', expenses: Array.from({ length: 12 }, (_, index) => ({ id: `expense-${index}`, month: index + 1, name: 'Food', amount: index === 1 ? '20000000' : '10000000', notes: '' })) }

describe('income plan preview', () => {
  it('calculates the reference fixture without changing expense analysis', () => {
    const rows = Array.from({ length: 12 }, (_, index) => income(`salary-${index}`, index + 1, '50000000', 'Salary'))
    rows.push(income('business-feb', 2, '20000000'), income('business-jun', 6, '10000000'))
    const expenses = previewAnnualExpenses(plan)
    const result = previewIncomePlan(plan, expenses, rows, {})
    expect(result).toMatchObject({ state: 'complete', coverage: 12, totals: { annualIncome: 630000000, annualExpenses: 130000000, annualRemaining: 500000000 } })
    expect(result.totals!.months[1]).toMatchObject({ income: 70000000, expenses: 20000000, remaining: 50000000, estimated: true, partial: false })
    expect(result.totals!.months[5]).toMatchObject({ income: 60000000, expenses: 10000000, remaining: 50000000 })
    expect(result.totals!.months.reduce((sum, month) => sum + month.remaining, 0)).toBe(result.totals!.annualRemaining)
    expect(previewAnnualExpenses(plan)).toEqual(expenses)
  })

  it('distinguishes missing, explicit zero, incomplete and invalid estimates', () => {
    const rows = [income('zero', 1, '0'), income('blank', 2, ''), income('bad', 3, '-1'), income('unnamed', 4, '100', ''), income('edited', 5, '100')]
    const result = previewIncomePlan(plan, previewAnnualExpenses(plan), rows, { edited: true })
    expect(result).toMatchObject({ state: 'partial', coverage: 1 })
    expect(result.rows.map(row => row.status)).toEqual(['complete', 'incomplete', 'invalid', 'incomplete', 'invalid'])
    expect(result.totals!.months[0]).toMatchObject({ income: 0, estimated: true, remaining: -10000000, partial: false })
    expect(result.totals!.months[1]).toMatchObject({ income: 0, estimated: false, remaining: -20000000, partial: true })
    expect(result.totals!.annualRemaining).toBe(-130000000)
    expect(previewIncomePlan(plan, previewAnnualExpenses(plan), [], {}).coverage).toBe(0)
  })

  it('keeps negative and balanced remaining amounts without rounding or clamping', () => {
    const rows = Array.from({ length: 12 }, (_, index) => income(`salary-${index}`, index + 1, index === 1 ? '5000000' : '10000000'))
    const result = previewIncomePlan(plan, previewAnnualExpenses(plan), rows, {})
    expect(result.totals!.months[1].remaining).toBe(-15000000)
    const balanced = Array.from({ length: 12 }, (_, index) => income(`exact-${index}`, index + 1, index === 1 ? '20000000' : '10000000'))
    expect(previewIncomePlan(plan, previewAnnualExpenses(plan), balanced, {}).totals!.annualRemaining).toBe(0)
  })

  it('reports partial expense data and suppresses unsupported totals', () => {
    const partialPlan: AnnualExpenseDraft = { title: '', expenses: [{ id: 'draft', month: 1, name: '', amount: '50', notes: '' }] }
    const partial = previewIncomePlan(partialPlan, previewAnnualExpenses(partialPlan), [income('valid', 1, '0')], {})
    expect(partial.state).toBe('partial')
    expect(partial.totals!.months[0].partial).toBe(true)
    const maximum = income('max', 1, String(Number.MAX_SAFE_INTEGER))
    const overflow = previewIncomePlan(plan, previewAnnualExpenses(plan), [maximum, income('extra', 2, '1')], {})
    expect(overflow).toMatchObject({ state: 'unavailable', totals: null })
    const largeExpense = { title: '', expenses: [{ id: 'a', month: 1, name: 'A', amount: String(Number.MAX_SAFE_INTEGER), notes: '' }, { id: 'b', month: 2, name: 'B', amount: '1', notes: '' }] }
    expect(previewIncomePlan(largeExpense, previewAnnualExpenses(largeExpense), [], {}).state).toBe('unavailable')
  })
})
