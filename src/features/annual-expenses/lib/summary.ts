import type { AnnualExpensePreview } from './model'
import type { IncomePlanPreview } from './income'

export type Peak = { state: 'positive'; amount: number; months: number[] } | { state: 'none' | 'no-estimates' | 'zero-partial' | 'zero-complete' | 'unavailable'; amount: null; months: number[] }
export type AmountSummary = { annual: number; monthly: number[]; monthlyAverage: number; roundedMonthlyAverage: number }
export type PlanSummary = { income: AmountSummary | null; expenses: AmountSummary | null; remaining: AmountSummary | null; incomePeak: Peak; expensePeak: Peak; coverage: number; state: IncomePlanPreview['state']; incompleteIncome: boolean }

// Round half away from zero, including negative remaining amounts, without floating point arithmetic.
function summarize(annual: number, monthly: number[]): AmountSummary {
  const exact = BigInt(annual)
  const rounded = exact < 0n ? -((-exact + 6n) / 12n) : (exact + 6n) / 12n
  return { annual, monthly, monthlyAverage: annual / 12, roundedMonthlyAverage: Number(rounded) }
}

function positivePeak(monthly: number[]): Extract<Peak, { state: 'positive' }> | null {
  const maximum = Math.max(...monthly)
  return maximum > 0 ? { state: 'positive', amount: maximum, months: monthly.flatMap((amount, index) => amount === maximum ? [index + 1] : []) } : null
}

/** Derived UI data only; unavailable previews remain unavailable rather than producing invented totals. */
export function summarizeAnnualPlan(expenses: AnnualExpensePreview, income: IncomePlanPreview): PlanSummary {
  const expenseTotals = expenses.totals
  const planTotals = income.totals
  const incompleteIncome = income.rows.some(row => row.status !== 'complete')
  const expenseSummary = expenseTotals ? summarize(expenseTotals.annual, expenseTotals.monthly) : null
  const incomeSummary = planTotals ? summarize(planTotals.annualIncome, planTotals.months.map(month => month.income)) : null
  const remaining = planTotals ? summarize(planTotals.annualRemaining, planTotals.months.map(month => month.remaining)) : null
  const expensePeak: Peak = expenseSummary ? positivePeak(expenseSummary.monthly) ?? { state: 'none', amount: null, months: [] } : { state: 'unavailable', amount: null, months: [] }
  const incomePeak: Peak = !incomeSummary ? { state: 'unavailable', amount: null, months: [] } : positivePeak(incomeSummary.monthly) ?? { state: income.coverage === 0 ? 'no-estimates' : income.coverage === 12 && !incompleteIncome ? 'zero-complete' : 'zero-partial', amount: null, months: [] }
  return { income: incomeSummary, expenses: expenseSummary, remaining, incomePeak, expensePeak, coverage: income.coverage, state: income.state, incompleteIncome }
}
