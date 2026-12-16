import type { ExpenseDraft } from './model'
import type { IncomeDraft } from './storage'

/** Decline the entire undo if any created record is missing, ambiguous or changed. */
export function removeUnchangedCopies<T extends IncomeDraft | ExpenseDraft>(rows: T[], invalidAmounts: Record<string, boolean>, copies: T[]): T[] | null {
  if (!copies.length || new Set(copies.map(row => row.id)).size !== copies.length) return null
  for (const copy of copies) {
    const matches = rows.filter(row => row.id === copy.id)
    if (matches.length !== 1) return null
    const row = matches[0]
    if (row.month !== copy.month || row.name !== copy.name || row.amount !== copy.amount || (Object.hasOwn(invalidAmounts, row.id) && invalidAmounts[row.id]) || ('notes' in copy && (!('notes' in row) || row.notes !== copy.notes))) return null
  }
  const ids = new Set(copies.map(row => row.id))
  return rows.filter(row => !ids.has(row.id))
}
