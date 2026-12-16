import { parseVnd } from './money'
import type { ExpenseDraft } from './model'
import type { IncomeDraft } from './storage'

type DeleteEntry = ExpenseDraft | IncomeDraft
type Common = { sourceId: string; invalidAmounts: Record<string, boolean>; selectedIds: string[] }
export type DeletePreviewInput = Common & ({ kind: 'income'; rows: IncomeDraft[] } | { kind: 'expense'; rows: ExpenseDraft[] })
export type DeleteMonth = { month: number; status: 'match' | 'different-amount' | 'no-match' | 'source-only'; matchIds: string[]; count: number; amount: bigint | null; selectedIds: string[] }
export type DeletePreview = { kind: 'income' | 'expense'; sourceId: string; sourceMonth: number; sourceEligible: boolean; months: DeleteMonth[]; selectedIds: string[]; count: number; annualImpact: bigint | null; fingerprint: string }

const normalizedName = (name: string) => name.trim().replace(/\s+/gu, ' ').normalize('NFC').toLowerCase()
const validMonth = (month: number) => Number.isInteger(month) && month >= 1 && month <= 12
const markedInvalid = (flags: Record<string, boolean>, id: string) => Object.hasOwn(flags, id) && flags[id] === true
const amountOf = (row: DeleteEntry, flags: Record<string, boolean>) => markedInvalid(flags, row.id) ? null : parseVnd(row.amount)

/** Initial selection never includes other records, even in the source month. */
export function initialDeleteSelection(sourceId: string): string[] {
  return [sourceId]
}

/** Returns null if the clicked record cannot be uniquely identified in a valid month. */
export function previewDelete(input: DeletePreviewInput): DeletePreview | null {
  const { sourceId, invalidAmounts, rows } = input
  const sources = rows.filter(row => row.id === sourceId)
  if (!sourceId.trim() || sources.length !== 1 || !validMonth(sources[0].month)) return null
  const source = sources[0]
  const name = normalizedName(source.name)
  const sourceAmount = amountOf(source, invalidAmounts)
  const sourceEligible = name !== '' && sourceAmount !== null
  const idCounts = new Map<string, number>()
  for (const row of rows) idCounts.set(row.id, (idCounts.get(row.id) ?? 0) + 1)
  const matches = sourceEligible ? rows.filter(row => validMonth(row.month) && row.id.trim() !== '' && idCounts.get(row.id) === 1 && normalizedName(row.name) === name && amountOf(row, invalidAmounts) === sourceAmount) : []
  // The clicked row remains individually deletable even if it is ineligible for bulk matching.
  const selectable = sourceEligible ? matches : [source]
  const selectedSet = new Set(input.selectedIds)
  const selected = selectable.filter(row => selectedSet.has(row.id))
  const months = Array.from({ length: 12 }, (_, index): DeleteMonth => {
    const month = index + 1
    const candidates = selectable.filter(row => row.month === month)
    const different = sourceEligible && rows.some(row => row.month === month && normalizedName(row.name) === name && amountOf(row, invalidAmounts) !== null && amountOf(row, invalidAmounts) !== sourceAmount)
    const status = candidates.length ? sourceEligible ? 'match' : 'source-only' : different ? 'different-amount' : 'no-match'
    const amount = candidates.reduce<bigint | null>((sum, row) => { const value = amountOf(row, invalidAmounts); return sum === null || value === null ? null : sum + BigInt(value) }, 0n)
    return { month, status, matchIds: candidates.map(row => row.id), count: candidates.length, amount, selectedIds: candidates.filter(row => selectedSet.has(row.id)).map(row => row.id) }
  })
  const annualImpact = selected.reduce<bigint | null>((sum, row) => { const value = amountOf(row, invalidAmounts); return sum === null || value === null ? null : sum + BigInt(value) }, 0n)
  // Conservative snapshot: any row or validation change requires a fresh preview before confirmation.
  const fingerprint = JSON.stringify({ kind: input.kind, sourceId, rows, invalidAmounts, selectedIds: [...selectedSet].sort() })
  return { kind: input.kind, sourceId, sourceMonth: source.month, sourceEligible, months, selectedIds: selected.map(row => row.id), count: selected.length, annualImpact, fingerprint }
}

/** Explicit month selection selects all matches; deselection removes all of that month's matches. */
export function selectDeleteMonth(preview: DeletePreview, month: number, selected: boolean): string[] {
  const ids = preview.months.find(item => item.month === month)?.matchIds ?? []
  const next = new Set(preview.selectedIds)
  for (const id of ids) selected ? next.add(id) : next.delete(id)
  return [...next]
}

export function selectAllDeleteMatches(preview: DeletePreview): string[] {
  return preview.months.flatMap(month => month.matchIds)
}

export function isDeletePreviewCurrent(previous: DeletePreview, input: DeletePreviewInput): boolean {
  return previous.fingerprint === previewDelete(input)?.fingerprint
}
