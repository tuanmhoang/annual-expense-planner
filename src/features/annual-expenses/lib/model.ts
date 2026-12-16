import { parseVnd } from './money'

export type ExpenseDraft = { id: string; month: number; name: string; amount: string; notes: string }
export type AnnualExpenseDraft = { title: string; expenses: ExpenseDraft[] }
export type Expense = { id: string; month: number; name: string; amount: number; notes: string }
export type ExpenseStatus = 'complete' | 'incomplete' | 'invalid'
export type ExpenseAssessment = { index: number; id: string; status: ExpenseStatus; errors: ('id' | 'month' | 'name' | 'amount' | 'notes')[] }
export type AnnualTotals = { monthly: number[]; annual: number; monthlyAverage: number; roundedMonthlyAverage: number; peakMonths: number[]; peakAmount: number | null }
export type AnnualExpensePreview = { rows: ExpenseAssessment[]; expenses: Expense[]; excluded: { incomplete: number; invalid: number }; state: 'complete' | 'partial' | 'unavailable'; totals: AnnualTotals | null; canExport: boolean }

/** Incomplete and invalid rows stay in the draft but are excluded from labeled preview totals and export. Unsafe totals make the entire preview unavailable. */
export function previewAnnualExpenses(draft: AnnualExpenseDraft): AnnualExpensePreview {
  const counts = new Map<string, number>()
  for (const row of draft.expenses) if (typeof row.id === 'string') counts.set(row.id.trim(), (counts.get(row.id.trim()) ?? 0) + 1)
  const expenses: Expense[] = []
  const rows: ExpenseAssessment[] = draft.expenses.map((row, index) => {
    const errors: ExpenseAssessment['errors'] = []
    if (typeof row.id !== 'string' || !row.id.trim() || counts.get(row.id.trim()) !== 1) errors.push('id')
    if (!Number.isInteger(row.month) || row.month < 1 || row.month > 12) errors.push('month')
    if (typeof row.name !== 'string') errors.push('name')
    if (typeof row.notes !== 'string') errors.push('notes')
    const blankName = typeof row.name === 'string' && !row.name.trim()
    const blankAmount = typeof row.amount === 'string' && !row.amount.trim()
    const amount = typeof row.amount === 'string' ? parseVnd(row.amount) : null
    if (amount === null && !blankAmount) errors.push('amount')
    const status: ExpenseStatus = errors.length ? 'invalid' : blankName || blankAmount ? 'incomplete' : 'complete'
    if (status === 'complete' && amount !== null) expenses.push({ id: row.id, month: row.month, name: row.name.trim(), amount, notes: row.notes })
    return { index, id: row.id, status, errors }
  })
  const excluded = { incomplete: rows.filter(row => row.status === 'incomplete').length, invalid: rows.filter(row => row.status === 'invalid').length }
  const monthlyExact = Array<bigint>(12).fill(0n)
  for (const expense of expenses) monthlyExact[expense.month - 1] += BigInt(expense.amount)
  const annualExact = monthlyExact.reduce((sum, amount) => sum + amount, 0n)
  if (annualExact > BigInt(Number.MAX_SAFE_INTEGER)) return { rows, expenses, excluded, state: 'unavailable', totals: null, canExport: false }
  const monthly = monthlyExact.map(Number)
  const annual = Number(annualExact)
  const peak = Math.max(...monthly)
  const totals = { monthly, annual, monthlyAverage: annual / 12, roundedMonthlyAverage: Number((annualExact + 6n) / 12n), peakMonths: peak === 0 ? [] : monthly.flatMap((amount, index) => amount === peak ? [index + 1] : []), peakAmount: peak === 0 ? null : peak }
  const partial = excluded.incomplete + excluded.invalid > 0
  return { rows, expenses, excluded, state: partial ? 'partial' : 'complete', totals, canExport: !partial }
}
