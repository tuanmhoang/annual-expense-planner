import { describe, expect, it } from 'vitest'
import { ANNUAL_DRAFT_KEY, emptyAnnualDraft, loadAnnualDraft, saveAnnualDraft } from './storage'

function memory(initial: string | null = null) {
  let data = initial
  return { getItem: () => data, setItem: (_key: string, value: string) => { data = value }, value: () => data }
}

describe('annual draft storage', () => {
  it('normalizes version 1 without overwriting it and preserves hidden version 2 income', () => {
    const legacy = { version: 1, draft: { title: 'Family', expenses: [{ id: 'a', month: 1, name: 'Food', amount: '100', notes: 'Keep' }] }, invalidAmounts: {} }
    const raw = JSON.stringify(legacy)
    const storage = memory(raw)
    const loaded = loadAnnualDraft(storage)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.value).toMatchObject({ version: 2, draft: legacy.draft, includeEstimatedIncome: false, incomeItems: [], invalidIncomeAmounts: {} })
    expect(storage.value()).toBe(raw)
    const next = { ...loaded.value, includeEstimatedIncome: false, incomeItems: [{ id: 'salary-1', month: 1, name: 'Salary', amount: '' }, { id: 'salary-2', month: 2, name: 'Zero', amount: '0' }, { id: 'salary-3', month: 3, name: 'Draft', amount: '-1' }], invalidIncomeAmounts: { 'salary-3': true } }
    expect(saveAnnualDraft(storage, next, raw).ok).toBe(true)
    expect(loadAnnualDraft(storage)).toMatchObject({ ok: true, value: next })
  })

  it('rejects malformed income documents without overwriting them', () => {
    const valid = emptyAnnualDraft()
    const row = { id: 'salary', month: 1, name: '', amount: '' }
    const cases = [{ ...valid, includeEstimatedIncome: 'yes' }, { ...valid, incomeItems: [row, row] }, { ...valid, incomeItems: [{ ...row, month: 13 }] }, { ...valid, incomeItems: [{ ...row, id: '__proto__' }] }, { ...valid, invalidIncomeAmounts: { missing: true } }, { ...valid, incomeItems: [{ ...row, notes: 'not supported' }] }, { ...valid, extra: true }]
    for (const value of cases) { const raw = JSON.stringify(value); const storage = memory(raw); expect(loadAnnualDraft(storage)).toEqual({ ok: false }); expect(storage.value()).toBe(raw) }
  })
  it('round-trips incomplete inputs and invalid flags', () => {
    const storage = memory()
    const value = { ...emptyAnnualDraft(), draft: { title: 'Dự chi', expenses: [{ id: 'a', month: 1, name: '', amount: '1,00', notes: 'Tết' }] }, invalidAmounts: { a: true } }
    const saved = saveAnnualDraft(storage, value, null)
    expect(saved.ok).toBe(true)
    expect(loadAnnualDraft(storage)).toMatchObject({ ok: true, value })
  })

  it('rejects invalid and future documents without overwriting them', () => {
    for (const raw of ['not json', '{"version":2}', '{"version":1,"draft":{"title":"x","expenses":[{"id":"x","month":13,"name":"a","amount":"1","notes":""}]},"invalidAmounts":{}}']) {
      const storage = memory(raw)
      expect(loadAnnualDraft(storage)).toEqual({ ok: false })
      expect(storage.value()).toBe(raw)
    }
  })

  it('prevents a stale tab from replacing a newer draft and reports storage failures', () => {
    const storage = memory('newer')
    expect(saveAnnualDraft(storage, emptyAnnualDraft(), null)).toEqual({ ok: false, reason: 'changed' })
    expect(storage.value()).toBe('newer')
    expect(loadAnnualDraft({ getItem: () => { throw new Error('blocked') } })).toEqual({ ok: false })
    expect(saveAnnualDraft({ getItem: () => null, setItem: () => { throw new Error('full') } }, emptyAnnualDraft(), null)).toEqual({ ok: false, reason: 'unavailable' })
    expect(ANNUAL_DRAFT_KEY).toContain('annual-expense-planner')
  })
})
