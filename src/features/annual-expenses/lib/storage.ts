import type { AnnualExpenseDraft } from './model'

export const ANNUAL_DRAFT_KEY = 'annual-expense-planner.draft.v1'
export type IncomeDraft = { id: string; month: number; name: string; amount: string }
export type StoredAnnualDraft = { version: 2; draft: AnnualExpenseDraft; invalidAmounts: Record<string, boolean>; includeEstimatedIncome: boolean; incomeItems: IncomeDraft[]; invalidIncomeAmounts: Record<string, boolean> }
export type LoadResult = { ok: true; raw: string | null; value: StoredAnnualDraft } | { ok: false }
export type SaveResult = { ok: true; raw: string } | { ok: false; reason: 'changed' | 'unavailable' }

export const emptyAnnualDraft = (): StoredAnnualDraft => ({ version: 2, draft: { title: '', expenses: [] }, invalidAmounts: {}, includeEstimatedIncome: false, incomeItems: [], invalidIncomeAmounts: {} })
const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const keys = (value: Record<string, unknown>, allowed: string[]) => Object.keys(value).every(key => allowed.includes(key))

export function loadAnnualDraft(storage: Pick<Storage, 'getItem'>): LoadResult {
  try {
    const raw = storage.getItem(ANNUAL_DRAFT_KEY)
    if (raw === null) return { ok: true, raw, value: emptyAnnualDraft() }
    const data: unknown = JSON.parse(raw)
    if (!record(data) || (data.version !== 1 && data.version !== 2) || !keys(data, data.version === 1 ? ['version', 'draft', 'invalidAmounts'] : ['version', 'draft', 'invalidAmounts', 'includeEstimatedIncome', 'incomeItems', 'invalidIncomeAmounts']) || !record(data.draft) || !keys(data.draft, ['title', 'expenses']) || typeof data.draft.title !== 'string' || !Array.isArray(data.draft.expenses) || !record(data.invalidAmounts)) return { ok: false }
    const ids = new Set<string>()
    for (const row of data.draft.expenses) {
      if (!record(row) || !keys(row, ['id', 'month', 'name', 'amount', 'notes']) || typeof row.id !== 'string' || !row.id.trim() || ids.has(row.id) || typeof row.month !== 'number' || !Number.isInteger(row.month) || row.month < 1 || row.month > 12 || typeof row.name !== 'string' || typeof row.amount !== 'string' || typeof row.notes !== 'string') return { ok: false }
      ids.add(row.id)
    }
    if (Object.entries(data.invalidAmounts).some(([id, invalid]) => !ids.has(id) || typeof invalid !== 'boolean')) return { ok: false }
    if (data.version === 1) return { ok: true, raw, value: { ...emptyAnnualDraft(), draft: data.draft as AnnualExpenseDraft, invalidAmounts: data.invalidAmounts as Record<string, boolean> } }
    if (typeof data.includeEstimatedIncome !== 'boolean' || !Array.isArray(data.incomeItems) || !record(data.invalidIncomeAmounts)) return { ok: false }
    const incomeIds = new Set<string>()
    for (const row of data.incomeItems) {
      if (!record(row) || !keys(row, ['id', 'month', 'name', 'amount']) || typeof row.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(row.id) || incomeIds.has(row.id) || typeof row.month !== 'number' || !Number.isInteger(row.month) || row.month < 1 || row.month > 12 || typeof row.name !== 'string' || typeof row.amount !== 'string') return { ok: false }
      incomeIds.add(row.id)
    }
    if (Object.entries(data.invalidIncomeAmounts).some(([id, invalid]) => !incomeIds.has(id) || typeof invalid !== 'boolean')) return { ok: false }
    return { ok: true, raw, value: { version: 2, draft: data.draft as AnnualExpenseDraft, invalidAmounts: data.invalidAmounts as Record<string, boolean>, includeEstimatedIncome: data.includeEstimatedIncome, incomeItems: data.incomeItems as IncomeDraft[], invalidIncomeAmounts: data.invalidIncomeAmounts as Record<string, boolean> } }
  } catch { return { ok: false } }
}

export function saveAnnualDraft(storage: Pick<Storage, 'getItem' | 'setItem'>, value: StoredAnnualDraft, expected: string | null): SaveResult {
  try {
    if (storage.getItem(ANNUAL_DRAFT_KEY) !== expected) return { ok: false, reason: 'changed' }
    const raw = JSON.stringify(value)
    storage.setItem(ANNUAL_DRAFT_KEY, raw)
    return { ok: true, raw }
  } catch { return { ok: false, reason: 'unavailable' } }
}
