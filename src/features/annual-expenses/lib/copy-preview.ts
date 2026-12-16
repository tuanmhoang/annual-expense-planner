import { parseVnd } from './money'
import type { ExpenseDraft, ExpenseStatus } from './model'
import type { IncomeDraft } from './storage'

type InvalidAmounts = Record<string, boolean>
export type CopyPolicy = 'skip' | 'include'
type Common = { selected: number[]; policy: CopyPolicy; sourceStatus: ExpenseStatus; invalidAmounts: InvalidAmounts }
export type CopyPreviewInput = Common & ({ kind: 'income'; source: IncomeDraft; rows: IncomeDraft[] } | { kind: 'expense'; source: ExpenseDraft; rows: ExpenseDraft[] })
export type CopyPreview = { validSource: boolean; duplicateMonths: number[]; selected: number[]; conflicts: number[]; newMonths: number[]; effectiveMonths: number[]; copyCount: number; additionalAnnualAmount: bigint | null; fingerprint: string }

/** Names are trimmed and case-sensitive. Income requires a parsed amount and an unmarked destination amount. */
export function isDuplicateIncome(source: IncomeDraft, existing: IncomeDraft, invalidAmounts: InvalidAmounts): boolean {
  const amount = parseVnd(source.amount)
  return existing.month !== source.month && existing.name.trim() === source.name.trim() && !(Object.hasOwn(invalidAmounts, existing.id) && invalidAmounts[existing.id] === true) && amount !== null && parseVnd(existing.amount) === amount
}

/** Expense matching also includes trimmed notes and keeps the existing raw invalid-amount fallback. */
export function isDuplicateExpense(source: ExpenseDraft, existing: ExpenseDraft, invalidAmounts: InvalidAmounts): boolean {
  const sourceAmount = invalidAmounts[source.id] ? null : parseVnd(source.amount)
  const existingAmount = invalidAmounts[existing.id] ? null : parseVnd(existing.amount)
  const sameAmount = sourceAmount !== null && existingAmount !== null ? sourceAmount === existingAmount : source.amount === existing.amount && !!invalidAmounts[source.id] === !!invalidAmounts[existing.id]
  return existing.month !== source.month && existing.name.trim() === source.name.trim() && existing.notes.trim() === source.notes.trim() && sameAmount
}

/** Pure preview; callers must recompute from current state and compare fingerprints before applying. */
export function previewCopy(input: CopyPreviewInput): CopyPreview {
  const { source, sourceStatus, invalidAmounts, policy } = input
  const validMonth = Number.isInteger(source.month) && source.month >= 1 && source.month <= 12
  const amount = parseVnd(source.amount)
  const sourceRows = input.rows.filter(row => row.id === source.id)
  const currentSource = sourceRows[0]
  const sourceMatches = sourceRows.length === 1 && currentSource.month === source.month && currentSource.name === source.name && currentSource.amount === source.amount && (input.kind === 'income' || ('notes' in currentSource && currentSource.notes === input.source.notes))
  const validSource = sourceMatches && validMonth && sourceStatus === 'complete' && !invalidAmounts[source.id] && amount !== null
  const destinations = Array.from({ length: 12 }, (_, index) => index + 1).filter(month => month !== source.month)
  const selected = [...new Set(input.selected)].filter(month => Number.isInteger(month) && month >= 1 && month <= 12 && month !== source.month).sort((a, b) => a - b)
  const duplicateMonths = !validSource ? [] : destinations.filter(month => input.kind === 'income'
    ? input.rows.some(row => row.month === month && isDuplicateIncome(input.source, row, invalidAmounts))
    : input.rows.some(row => row.month === month && isDuplicateExpense(input.source, row, invalidAmounts)))
  const conflicts = selected.filter(month => duplicateMonths.includes(month))
  const newMonths = selected.filter(month => !duplicateMonths.includes(month))
  const effectiveMonths = validSource ? policy === 'include' ? selected : newMonths : []
  // Track only data relevant to the selected destinations and source. The value is ephemeral and must not be persisted.
  const relevantRows = input.rows.filter(row => selected.includes(row.month)).map(row => ({ row, invalid: !!invalidAmounts[row.id] }))
  const fingerprint = JSON.stringify({ kind: input.kind, source, sourceRows, sourceStatus, sourceInvalid: !!invalidAmounts[source.id], selected, policy, relevantRows })
  return { validSource, duplicateMonths, selected, conflicts, newMonths, effectiveMonths, copyCount: effectiveMonths.length, additionalAnnualAmount: validSource && amount !== null ? BigInt(amount) * BigInt(effectiveMonths.length) : null, fingerprint }
}

export function isCopyPreviewCurrent(previous: CopyPreview, current: CopyPreviewInput): boolean {
  return previous.fingerprint === previewCopy(current).fingerprint
}
