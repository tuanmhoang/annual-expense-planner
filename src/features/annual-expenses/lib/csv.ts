import type { Expense } from './model'

export type CsvExpense = Pick<Expense, 'month' | 'name' | 'amount' | 'notes'>
export type CsvError = { line: number; message: string }
export type CsvResult = { ok: true; expenses: CsvExpense[] } | { ok: false; errors: CsvError[] }
export const CSV_HEADER = 'Month,Expense,Amount,Notes'

/** Parse RFC-style quoted fields and retain the starting physical line of each record. */
function parseRows(text: string): { ok: true; rows: { line: number; fields: string[] }[] } | { ok: false; errors: CsvError[] } {
  const rows: { line: number; fields: string[] }[] = []
  let fields: string[] = [], field = '', line = 1, start = 1, quoted = false, closed = false
  const source = text.replace(/^\uFEFF/, '')
  const finish = () => { fields.push(field); if (fields.length > 1 || fields[0] !== '') rows.push({ line: start, fields }); fields = []; field = ''; closed = false }
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char === '"') { if (source[i + 1] === '"') { field += '"'; i++ } else { quoted = false; closed = true } }
      else if (char === '\r' && source[i + 1] === '\n') { field += '\r\n'; i++; line++ }
      else { field += char; if (char === '\n' || char === '\r') line++ }
    } else if (char === ',') { fields.push(field); field = ''; closed = false }
    else if (char === '\n' || char === '\r') { if (char === '\r' && source[i + 1] === '\n') i++; finish(); line++; start = line }
    else if (char === '"' && !field && !closed) quoted = true
    else if (char === '"' || closed) return { ok: false, errors: [{ line, message: 'Malformed CSV quoting.' }] }
    else field += char
  }
  if (quoted) return { ok: false, errors: [{ line: start, message: 'Malformed CSV quoting.' }] }
  if (fields.length || field || closed) finish()
  return { ok: true, rows }
}

export function importAnnualCsv(text: string): CsvResult {
  const parsed = parseRows(text)
  if (!parsed.ok) return parsed
  const [header, ...rows] = parsed.rows
  if (!header || header.fields.length !== 4 || header.fields.some((field, index) => field.trim() !== ['Month', 'Expense', 'Amount', 'Notes'][index])) return { ok: false, errors: [{ line: header?.line ?? 1, message: 'CSV header must be Month, Expense, Amount, Notes.' }] }
  const expenses: CsvExpense[] = [], errors: CsvError[] = []
  for (const row of rows) {
    if (row.fields.length !== 4) { errors.push({ line: row.line, message: 'Expected four CSV columns.' }); continue }
    const [monthText, name, amountText, notes] = row.fields
    const month = Number(monthText.trim()), amount = Number(amountText.trim())
    if (!/^(?:[1-9]|1[0-2])$/.test(monthText.trim())) errors.push({ line: row.line, message: 'Month must be an integer from 1 to 12.' })
    if (!name.trim()) errors.push({ line: row.line, message: 'Expense name is required.' })
    if (!/^\d+$/.test(amountText.trim()) || !Number.isSafeInteger(amount)) errors.push({ line: row.line, message: 'Amount must be a non-negative whole VND number.' })
    if (/^(?:[1-9]|1[0-2])$/.test(monthText.trim()) && name.trim() && /^\d+$/.test(amountText.trim()) && Number.isSafeInteger(amount)) expenses.push({ month, name, amount, notes })
  }
  return errors.length ? { ok: false, errors } : { ok: true, expenses }
}

const field = (value: string) => /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value
export function exportAnnualCsv(expenses: readonly CsvExpense[]): string {
  const rows = [...expenses].sort((a, b) => a.month - b.month).map(row => [String(row.month), row.name, String(row.amount), row.notes].map(field).join(','))
  return `\uFEFF${[CSV_HEADER, ...rows].join('\r\n')}\r\n`
}
