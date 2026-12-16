import { loadAnnualDraft, type StoredAnnualDraft } from './storage'

const FORMAT = 'annual-expense-planner'

export function exportAnnualJson(value: StoredAnnualDraft): string {
  return JSON.stringify({ format: FORMAT, ...value }, null, 2)
}

export function importAnnualJson(text: string): { ok: true; value: StoredAnnualDraft } | { ok: false } {
  try {
    const parsed: unknown = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false }
    const data = parsed as Record<string, unknown>
    // Older backups used a different prefix, but share the same validated schema.
    if (data.format !== FORMAT && (typeof data.format !== 'string' || !/^[a-z0-9-]+-annual-expenses$/.test(data.format))) return { ok: false }
    const { format: _format, ...document } = data
    const raw = JSON.stringify(document)
    const loaded = loadAnnualDraft({ getItem: () => raw })
    if (!loaded.ok || loaded.value.draft.expenses.some(row => !/^[a-zA-Z0-9-]{1,80}$/.test(row.id))) return { ok: false }
    return { ok: true, value: loaded.value }
  } catch { return { ok: false } }
}
