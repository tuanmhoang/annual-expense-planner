import { expect, it } from 'vitest'
import { exportAnnualJson, importAnnualJson } from './json-backup'
import { emptyAnnualDraft } from './storage'

it('round-trips a complete working draft including Vietnamese and incomplete input', () => {
  const value = { ...emptyAnnualDraft(), draft: { title: 'Dự chi 2027', expenses: [{ id: 'row-1', month: 2, name: 'Tết', amount: '-5', notes: 'Quà, lì xì' }, { id: 'row-2', month: 1, name: '', amount: '', notes: '' }] }, invalidAmounts: { 'row-1': true } }
  const json = exportAnnualJson(value)
  expect(json).toContain('Dự chi 2027')
  expect(importAnnualJson(json)).toEqual({ ok: true, value })
})

it('imports version 1 and round-trips version 2 hidden income', () => {
  const legacy = { format: 'previous-annual-expenses', version: 1, draft: { title: 'Old', expenses: [{ id: 'e', month: 2, name: 'Food', amount: '10', notes: 'Keep' }] }, invalidAmounts: {} }
  const result = importAnnualJson(JSON.stringify(legacy))
  expect(result.ok).toBe(true)
  if (!result.ok) return
  expect(result.value).toMatchObject({ version: 2, draft: legacy.draft, includeEstimatedIncome: false, incomeItems: [] })
  const value = { ...result.value, includeEstimatedIncome: false, incomeItems: [{ id: 'salary', month: 1, name: 'Lương', amount: '' }, { id: 'zero', month: 2, name: 'None', amount: '0' }], invalidIncomeAmounts: { salary: true } }
  expect(importAnnualJson(exportAnnualJson(value))).toEqual({ ok: true, value })
})

it('rejects malformed, unsupported, duplicate, missing and invalid fields', () => {
  const valid = JSON.parse(exportAnnualJson(emptyAnnualDraft()))
  const row = { id: 'a', month: 1, name: 'Food', amount: '10', notes: '' }
  for (const json of ['bad', '[]', JSON.stringify({ ...valid, version: 3 }), JSON.stringify({ ...valid, format: 'unknown' }), JSON.stringify({ ...valid, draft: { title: '', expenses: [row, row] } }), JSON.stringify({ ...valid, draft: { title: '', expenses: [{ ...row, month: 13 }] } }), JSON.stringify({ ...valid, draft: { title: '', expenses: [{ ...row, id: '__proto__' }] } }), JSON.stringify({ ...valid, invalidAmounts: { missing: true } }), JSON.stringify({ ...valid, extra: 1 })]) expect(importAnnualJson(json)).toEqual({ ok: false })
})
