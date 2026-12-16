import type { AnnualExpenseDraft, AnnualExpensePreview } from './model'
import type { IncomePlanPreview } from './income'
import type { IncomeDraft } from './storage'

type ExpenseMonth = { month: number; expense: number | null; expenseIncomplete: number; expenseInvalid: number; expensePeak: boolean }
type IncomeMonth = ExpenseMonth & { income: number | null; incomeEstimated: boolean | null; incomeIncomplete: number; incomeInvalid: number; remaining: number | null; expenseToIncomePercent: number | null; partial: boolean }
type BaseForecast = { scale: { min: 0; max: number } | null; averageExpense: number | null; roundedAverageExpense: number | null; expenseState: AnnualExpensePreview['state']; expensePeakMonths: number[] }
export type MonthlyForecast = (BaseForecast & { mode: 'expense'; months: ExpenseMonth[] }) | (BaseForecast & { mode: 'income'; months: IncomeMonth[]; incomeState: IncomePlanPreview['state']; incomeCoverage: number })
type IncomeMode = { preview: IncomePlanPreview; items: IncomeDraft[] }

// Match the existing forecast's tick scaling while keeping zero at the baseline.
function scaleMaximum(maximum: number): number {
  if (maximum <= 0) return 0
  const desired = maximum * 1.2 / 5
  const magnitude = 10 ** Math.floor(Math.log10(desired))
  const step = Math.max(1, ([1, 2, 2.5, 3, 5, 7.5, 10].find(value => value * magnitude >= desired) ?? 10) * magnitude)
  return step * 5
}

/** Pass the matching draft and validated previews. Omitting income produces an expense-only model. */
export function deriveMonthlyForecast(draft: AnnualExpenseDraft, expenses: AnnualExpensePreview, income?: IncomeMode): MonthlyForecast {
  const totals = expenses.totals
  const hasExpensePeak = !!totals && totals.peakMonths.length > 0 && totals.peakMonths.length < 12
  const expenseMonths: ExpenseMonth[] = Array.from({ length: 12 }, (_, index) => {
    const rows = expenses.rows.filter(assessment => draft.expenses[assessment.index]?.month === index + 1)
    return { month: index + 1, expense: totals?.monthly[index] ?? null, expenseIncomplete: rows.filter(row => row.status === 'incomplete').length, expenseInvalid: rows.filter(row => row.status === 'invalid').length, expensePeak: hasExpensePeak && totals!.peakMonths.includes(index + 1) }
  })
  const base = { averageExpense: totals?.monthlyAverage ?? null, roundedAverageExpense: totals?.roundedMonthlyAverage ?? null, expenseState: expenses.state, expensePeakMonths: hasExpensePeak ? totals!.peakMonths : [] }
  if (!income) return { ...base, mode: 'expense', months: expenseMonths, scale: totals ? { min: 0, max: scaleMaximum(Math.max(...totals.monthly)) } : null }

  const plan = income.preview.totals
  const months: IncomeMonth[] = expenseMonths.map((expenseMonth, index) => {
    const month = plan?.months[index]
    const rows = income.preview.rows.filter((_, rowIndex) => income.items[rowIndex]?.month === index + 1)
    const amount = month?.estimated ? month.income : null
    const hasPositiveIncome = amount !== null && amount > 0
    return { ...expenseMonth, income: amount, incomeEstimated: month?.estimated ?? null, incomeIncomplete: rows.filter(row => row.status === 'incomplete').length, incomeInvalid: rows.filter(row => row.status === 'invalid').length, remaining: amount !== null ? month!.remaining : null, expenseToIncomePercent: hasPositiveIncome && expenseMonth.expense !== null ? expenseMonth.expense / amount * 100 : null, partial: month?.partial ?? true }
  })
  const maximum = plan && totals ? Math.max(...months.map(month => Math.max(month.expense ?? 0, month.income ?? 0))) : null
  return { ...base, mode: 'income', months, incomeState: income.preview.state, incomeCoverage: income.preview.coverage, scale: maximum === null ? null : { min: 0, max: scaleMaximum(maximum) } }
}
