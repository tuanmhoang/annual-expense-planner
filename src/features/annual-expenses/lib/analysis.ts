import type { AnnualExpensePreview } from './model'
import type { IncomePlanPreview } from './income'
import type { IncomeDraft } from './storage'
import { parseVnd } from './money'

export type ExpenseGroup = { key: string; name: string; amount: number; share: number | null }
export type AnnualExpenseGroup = ExpenseGroup & { monthlyAverage: number; roundedMonthlyAverage: number }
export type ExpenseAnalysis = {
  state: 'complete' | 'partial'
  annual: { total: number; groups: AnnualExpenseGroup[] }
  months: { month: number; total: number; groups: ExpenseGroup[] }[]
  rowShares: Map<string, number | null>
}

const displayName = (name: string) => name.trim().replace(/\s+/gu, ' ').normalize('NFC')
const share = (amount: number, total: number) => total > 0 ? amount / total * 100 : null
const byAmountThenName = (a: ExpenseGroup, b: ExpenseGroup) => b.amount - a.amount || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)

type AnalysisRow = { id: string; month: number; name: string; amount: number }

function analyzeRows(rows: AnalysisRow[], annualTotal: number, monthlyTotals: number[], state: ExpenseAnalysis['state']): ExpenseAnalysis {
  const groups = new Map<string, { key: string; name: string; annual: number; monthly: number[]; present: boolean[] }>()
  const rowShares = new Map<string, number | null>()
  // Array sorting is stable, so rows in the same month retain their original order.
  const sorted = [...rows].sort((a, b) => a.month - b.month)
  for (const expense of sorted) {
    const name = displayName(expense.name)
    const key = name.toLowerCase().normalize('NFC')
    let group = groups.get(key)
    if (!group) { group = { key, name, annual: 0, monthly: Array(12).fill(0), present: Array(12).fill(false) }; groups.set(key, group) }
    group.annual += expense.amount
    group.monthly[expense.month - 1] += expense.amount
    group.present[expense.month - 1] = true
    rowShares.set(expense.id, share(expense.amount, monthlyTotals[expense.month - 1]))
  }
  const annual = [...groups.values()].map(group => ({ key: group.key, name: group.name, amount: group.annual, share: share(group.annual, annualTotal), monthlyAverage: group.annual / 12, roundedMonthlyAverage: Number((BigInt(group.annual) + 6n) / 12n) })).sort(byAmountThenName)
  const months = monthlyTotals.map((total, index) => ({ month: index + 1, total, groups: [...groups.values()].filter(group => group.present[index]).map(group => ({ key: group.key, name: group.name, amount: group.monthly[index], share: share(group.monthly[index], total) })).sort(byAmountThenName) }))
  return { state, annual: { total: annualTotal, groups: annual }, months, rowShares }
}

/** Derive analysis solely from the eligible expenses and totals of a preview. Null means totals are unavailable. */
export function analyzeAnnualExpenses(preview: AnnualExpensePreview): ExpenseAnalysis | null {
  if (!preview.totals || preview.state === 'unavailable') return null
  return analyzeRows(preview.expenses, preview.totals.annual, preview.totals.monthly, preview.state)
}

/** Use the exact same validated income snapshot as the plan totals; excluded rows never enter a group. */
export function analyzeAnnualIncome(items: IncomeDraft[], preview: IncomePlanPreview): ExpenseAnalysis | null {
  if (!preview.totals || preview.state === 'unavailable') return null
  const rows = items.flatMap((item, index) => {
    const amount = parseVnd(item.amount)
    return preview.rows[index]?.status === 'complete' && amount !== null ? [{ id: item.id, month: item.month, name: item.name, amount }] : []
  })
  const state = preview.coverage < 12 || preview.rows.some(row => row.status !== 'complete') ? 'partial' : 'complete'
  return analyzeRows(rows, preview.totals.annualIncome, preview.totals.months.map(month => month.income), state)
}
