import { translate, type Language } from '../../../lib/language'
import { annualMonths } from './months'
import { analyzeAnnualExpenses, analyzeAnnualIncome, type AnnualExpenseGroup } from './analysis'
import { deriveMonthlyForecast, type MonthlyForecast } from './forecast'
import { parseVnd } from './money'
import type { IncomePlanPreview } from './income'
import type { IncomeDraft } from './storage'
import type { AnnualExpenseDraft, AnnualExpensePreview, Expense } from './model'

export type AnnualReport = { title: string; filename: string; generated: string; language: Language; annual: number; average: number; peakMonths: number[]; peakAmount: number | null; breakdown: AnnualExpenseGroup[]; forecast: MonthlyForecast; monthly: { month: number; name: string; total: number; expenses: Expense[] }[]; income?: { coverage: number; state: IncomePlanPreview['state']; hasIncompleteRows: boolean; annual: number | null; remaining: number | null; breakdown: AnnualExpenseGroup[] | null; months: { income: number | null; remaining: number | null; estimated: boolean; partial: boolean; items: { name: string; amount: number }[] }[] } }

export function annualPdfFilename(title: string): string {
  let safe = title.normalize('NFC').replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_').replace(/[. ]+$/g, '').trim().slice(0, 100).replace(/[. ]+$/g, '')
  if (!safe || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(safe)) safe = 'annual-expense-plan'
  return `${safe}.pdf`
}

/** Expenses must be complete; optional income may be partial. Totals come from the preview snapshots. */
export function createAnnualReport(draft: AnnualExpenseDraft, preview: AnnualExpensePreview, language: Language, date: Date, income?: { items: IncomeDraft[]; preview: IncomePlanPreview }): AnnualReport | null {
  if (!preview.canExport || !preview.totals) return null
  const analysis = analyzeAnnualExpenses(preview)
  if (!analysis) return null
  const title = (draft.title.trim() || translate(language, 'Annual Expense Plan')).normalize('NFC')
  const report: AnnualReport = {
    title, filename: annualPdfFilename(title), generated: date.toLocaleString('en-GB'), language,
    annual: preview.totals.annual, average: preview.totals.roundedMonthlyAverage, peakMonths: preview.totals.peakMonths, peakAmount: preview.totals.peakAmount,
    breakdown: analysis.annual.groups,
    forecast: deriveMonthlyForecast(draft, preview, income),
    monthly: annualMonths.map((month, index) => ({ month: index + 1, name: translate(language, month), total: preview.totals!.monthly[index], expenses: preview.expenses.filter(expense => expense.month === index + 1).map(expense => ({ ...expense, name: expense.name.normalize('NFC'), notes: expense.notes.normalize('NFC') })) })),
  }
  if (income) {
    const validItems = income.items.flatMap((item, index) => {
      const amount = parseVnd(item.amount)
      return income.preview.rows[index]?.status === 'complete' && amount !== null ? [{ month: item.month, name: item.name.trim().normalize('NFC'), amount }] : []
    })
    report.income = {
      coverage: income.preview.coverage,
      state: income.preview.state,
      hasIncompleteRows: income.preview.rows.some(row => row.status !== 'complete'),
      annual: income.preview.totals?.annualIncome ?? null,
      remaining: income.preview.totals?.annualRemaining ?? null,
      breakdown: analyzeAnnualIncome(income.items, income.preview)?.annual.groups ?? null,
      months: annualMonths.map((_, index) => {
        const totals = income.preview.totals?.months[index]
        const items = validItems.filter(item => item.month === index + 1).map(({ name, amount }) => ({ name, amount }))
        return { income: totals?.income ?? null, remaining: totals?.remaining ?? null, estimated: totals?.estimated ?? items.length > 0, partial: totals?.partial ?? true, items }
      }),
    }
  }
  return report
}
