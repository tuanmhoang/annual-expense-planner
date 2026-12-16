import { parseVnd } from './money'
import type { AnnualExpenseDraft, AnnualExpensePreview, ExpenseStatus } from './model'
import type { IncomeDraft } from './storage'

export type IncomeAssessment = { id: string; status: ExpenseStatus }
export type PlanTotals = { annualIncome: number; annualExpenses: number; annualRemaining: number; months: { month: number; income: number; expenses: number; remaining: number; estimated: boolean; partial: boolean }[] }
export type IncomePlanPreview = { state: 'complete' | 'partial' | 'unavailable'; coverage: number; rows: IncomeAssessment[]; totals: PlanTotals | null }

/** Income and expense inputs stay independent. Missing estimates count as zero in arithmetic, but remain visibly partial. */
export function previewIncomePlan(draft: AnnualExpenseDraft, expensePreview: AnnualExpensePreview, incomeItems: IncomeDraft[], invalidIncomeAmounts: Record<string, boolean>): IncomePlanPreview {
  const counts = new Map<string, number>()
  for (const row of incomeItems) counts.set(row.id, (counts.get(row.id) ?? 0) + 1)
  const monthly = Array<bigint>(12).fill(0n)
  const estimated = Array<boolean>(12).fill(false)
  const incomplete = Array<boolean>(12).fill(false)
  const rows = incomeItems.map(row => {
    const validMonth = Number.isInteger(row.month) && row.month >= 1 && row.month <= 12
    const blankAmount = !row.amount.trim()
    const amount = parseVnd(row.amount)
    const markedInvalid = Object.hasOwn(invalidIncomeAmounts, row.id) && invalidIncomeAmounts[row.id] === true
    const invalid = !/^[a-zA-Z0-9-]{1,80}$/.test(row.id) || counts.get(row.id) !== 1 || !validMonth || markedInvalid || (!blankAmount && amount === null)
    const status: ExpenseStatus = invalid ? 'invalid' : !row.name.trim() || blankAmount ? 'incomplete' : 'complete'
    if (status === 'complete' && amount !== null) { monthly[row.month - 1] += BigInt(amount); estimated[row.month - 1] = true }
    else if (validMonth) incomplete[row.month - 1] = true
    return { id: row.id, status }
  })
  const coverage = estimated.filter(Boolean).length
  const annualIncome = monthly.reduce((sum, value) => sum + value, 0n)
  if (!expensePreview.totals || expensePreview.state === 'unavailable' || annualIncome > BigInt(Number.MAX_SAFE_INTEGER)) return { state: 'unavailable', coverage, rows, totals: null }
  const expenseTotals = expensePreview.totals
  const expensesIncomplete = Array<boolean>(12).fill(false)
  expensePreview.rows.forEach((assessment, index) => {
    const month = draft.expenses[index]?.month
    if (assessment.status !== 'complete' && Number.isInteger(month) && month >= 1 && month <= 12) expensesIncomplete[month - 1] = true
  })
  const months = monthly.map((amount, index) => ({ month: index + 1, income: Number(amount), expenses: expenseTotals.monthly[index], remaining: Number(amount - BigInt(expenseTotals.monthly[index])), estimated: estimated[index], partial: !estimated[index] || incomplete[index] || expensesIncomplete[index] }))
  const state = coverage < 12 || rows.some(row => row.status !== 'complete') || expensePreview.state !== 'complete' ? 'partial' : 'complete'
  return { state, coverage, rows, totals: { annualIncome: Number(annualIncome), annualExpenses: expenseTotals.annual, annualRemaining: Number(annualIncome - BigInt(expenseTotals.annual)), months } }
}
