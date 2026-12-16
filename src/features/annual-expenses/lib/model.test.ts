import { describe, expect, it } from 'vitest'
import { previewAnnualExpenses, type AnnualExpenseDraft, type ExpenseDraft } from './model'

const expense = (id: string, month: number, amount: string, name = id): ExpenseDraft => ({ id, month, amount, name, notes: '' })
const plan = (expenses: ExpenseDraft[]): AnnualExpenseDraft => ({ title: 'Dự chi gia đình 2027', expenses })

describe('annual expense preview', () => {
  it('calculates the handoff fixture and all tied peak months', () => {
    const values = [15, 30, 15, 17, 15, 25, 20, 15, 28, 15, 30, 15]
    const draft = plan(values.map((value, index) => expense(`row-${index}`, index + 1, String(value * 1000000))))
    const result = previewAnnualExpenses(draft)
    expect(result.state).toBe('complete')
    expect(result.canExport).toBe(true)
    expect(result.totals).toEqual({ monthly: values.map(value => value * 1000000), annual: 240000000, monthlyAverage: 20000000, roundedMonthlyAverage: 20000000, peakMonths: [2, 11], peakAmount: 30000000 })
  })

  it('handles empty months, empty plans, zero values and independent rows', () => {
    expect(previewAnnualExpenses(plan([])).totals).toMatchObject({ monthly: Array(12).fill(0), annual: 0, peakMonths: [], peakAmount: null })
    const first = expense('one', 1, '0')
    const second = expense('two', 2, '1,200')
    const result = previewAnnualExpenses(plan([first, second]))
    expect(result.totals).toMatchObject({ annual: 1200, monthlyAverage: 100, peakMonths: [2], peakAmount: 1200 })
    expect(result.expenses).toEqual([{ ...first, amount: 0 }, { ...second, amount: 1200 }])
  })

  it('excludes incomplete and invalid records, preserves the input, and disables complete exports', () => {
    const draft = plan([expense('valid', 1, '100'), expense('blank-name', 2, '50', ' '), expense('blank-amount', 3, ''), expense('bad-amount', 4, '-1'), expense('bad-month', 13, '10'), expense('duplicate', 1, '2'), expense('duplicate', 2, '3')])
    const before = structuredClone(draft)
    const result = previewAnnualExpenses(draft)
    expect(draft).toEqual(before)
    expect(result.rows.map(row => row.status)).toEqual(['complete', 'incomplete', 'incomplete', 'invalid', 'invalid', 'invalid', 'invalid'])
    expect(result.rows[3].errors).toEqual(['amount'])
    expect(result.excluded).toEqual({ incomplete: 2, invalid: 4 })
    expect(result.state).toBe('partial')
    expect(result.totals).toMatchObject({ annual: 100, peakMonths: [1] })
    expect(result.expenses.map(row => row.id)).toEqual(['valid'])
    expect(result.canExport).toBe(false)
  })

  it('retains fractional averages and rounds display without losing annual precision', () => {
    const result = previewAnnualExpenses(plan([expense('one', 1, '7')]))
    expect(result.totals).toMatchObject({ annual: 7, monthlyAverage: 7 / 12, roundedMonthlyAverage: 1 })
    expect(previewAnnualExpenses(plan([expense('one', 1, '5')])).totals?.roundedMonthlyAverage).toBe(0)
    const max = previewAnnualExpenses(plan([expense('max', 1, String(Number.MAX_SAFE_INTEGER))]))
    expect(max.totals?.roundedMonthlyAverage).toBe(Number((BigInt(Number.MAX_SAFE_INTEGER) + 6n) / 12n))
  })

  it('rejects malformed or unsafe amounts and suppresses totals when the annual sum overflows', () => {
    for (const value of ['1.5', '1,00', '-1', '9007199254740992']) {
      expect(previewAnnualExpenses(plan([expense('bad', 1, value)])).rows[0].status).toBe('invalid')
    }
    const result = previewAnnualExpenses(plan([expense('a', 1, String(Number.MAX_SAFE_INTEGER)), expense('b', 2, '1')]))
    expect(result).toMatchObject({ state: 'unavailable', totals: null, canExport: false })
  })
})
