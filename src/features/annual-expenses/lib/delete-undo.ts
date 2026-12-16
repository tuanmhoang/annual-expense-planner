type Identified = { id: string }
type SavedRow<T> = { row: T; invalid: boolean | undefined }
export type DeletedEntries<T> = { originalOrder: string[]; removed: SavedRow<T>[] }

/** Capture only deleted rows and their original ordering, including validation flags. */
export function captureDeletedEntries<T extends Identified>(rows: T[], invalidAmounts: Record<string, boolean>, ids: Set<string>): DeletedEntries<T> {
  return { originalOrder: rows.map(row => row.id), removed: rows.filter(row => ids.has(row.id)).map(row => ({ row: { ...row }, invalid: Object.hasOwn(invalidAmounts, row.id) ? invalidAmounts[row.id] : undefined })) }
}

/** Restore around surviving original neighbors without replacing unrelated edits. */
export function restoreDeletedEntries<T extends Identified>(current: T[], invalidAmounts: Record<string, boolean>, deleted: DeletedEntries<T>): { rows: T[]; invalidAmounts: Record<string, boolean> } | null {
  const ids = new Set(current.map(row => row.id))
  if (!deleted.removed.length || deleted.removed.some(({ row }) => ids.has(row.id))) return null
  const rows = [...current]
  const flags = { ...invalidAmounts }
  for (const { row, invalid } of deleted.removed) {
    const originalIndex = deleted.originalOrder.indexOf(row.id)
    const nextId = deleted.originalOrder.slice(originalIndex + 1).find(id => rows.some(item => item.id === id))
    if (nextId) rows.splice(rows.findIndex(item => item.id === nextId), 0, { ...row })
    else {
      const previousId = deleted.originalOrder.slice(0, originalIndex).reverse().find(id => rows.some(item => item.id === id))
      rows.splice(previousId ? rows.findIndex(item => item.id === previousId) + 1 : rows.length, 0, { ...row })
    }
    if (invalid !== undefined) flags[row.id] = invalid
    else delete flags[row.id]
  }
  return { rows, invalidAmounts: flags }
}
