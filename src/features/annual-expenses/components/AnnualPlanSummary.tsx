'use client'

import { Info } from 'lucide-react'
import { useLanguage } from '../../../components/LanguageProvider'
import { formatVndNumber } from '../lib/money'
import { annualMonths } from '../lib/months'
import type { AnnualExpensePreview } from '../lib/model'
import type { IncomePlanPreview } from '../lib/income'
import { summarizeAnnualPlan, type Peak } from '../lib/summary'

const money = (amount: number) => formatVndNumber(amount)
const labelClass = 'flex min-h-11 items-center text-sm text-[#d3e8dc]'
const valueClass = 'mt-1 min-w-0 break-words text-xl font-semibold tabular-nums'
const metricGrid = 'grid gap-x-5 gap-y-3 sm:grid-rows-[auto_auto] sm:gap-y-1'
const metric = 'min-w-0 sm:row-span-2 sm:grid sm:grid-rows-subgrid'
const remainingColor = (amount: number | undefined) => amount === undefined || amount === 0 ? '' : amount < 0 ? 'text-[#ffd4ca]' : 'text-[#cef0b9]'

function PeakValue({ peak }: { peak: Peak }) {
  const { t } = useLanguage()
  if (peak.state === 'unavailable') return <>—</>
  if (peak.state === 'none') return <>—</>
  if (peak.state !== 'positive') return <>{t(peak.state === 'no-estimates' ? 'No income estimated' : peak.state === 'zero-complete' ? 'No planned income' : 'No positive income entered')}</>
  const names = peak.months.map(month => t(annualMonths[month - 1]))
  return <>{peak.months.length === 12 ? t('All months equal') : peak.months.length >= 3 ? <>{peak.months.length} {t('months tied')}<span className="sr-only">: {names.join(', ')}</span></> : names.join(', ')} · {money(peak.amount)}</>
}

function AverageHelp() {
  const { t } = useLanguage()
  return <details className="relative"><summary role="button" aria-label={t('About the monthly average')} className={`${labelClass} cursor-pointer list-none gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`}><span>{t('Average monthly expenses')}</span><Info aria-hidden="true" size={16} className="shrink-0" /></summary><div className="absolute left-0 top-full z-10 w-[min(20rem,80vw)] rounded-lg border border-[#709180] bg-[#244c3b] p-3 text-sm text-white shadow-lg"><p>{t('Monthly averages are annual estimates divided by 12, not the actual cash flow of each month.')}</p><p className="mt-2">{t('The monthly average is a yearly estimate and does not guarantee money is available before an expense.')}</p></div></details>
}

export function AnnualPlanSummary({ expenses, income, footerNote = 'Based on the income and expenses entered in this plan.' }: { expenses: AnnualExpensePreview; income: IncomePlanPreview | null; footerNote?: string }) {
  const { t } = useLanguage()
  const totals = expenses.totals
  const summary = income ? summarizeAnnualPlan(expenses, income) : null
  const expensePeak: Peak = !totals ? { state: 'unavailable', amount: null, months: [] } : totals.peakAmount === null ? { state: 'none', amount: null, months: [] } : { state: 'positive', amount: totals.peakAmount, months: totals.peakMonths }
  return <section aria-label={t(income ? 'Annual plan summary' : 'Annual expense summary')} className="rounded-2xl bg-[#244c3b] p-5 text-white sm:p-6">
    {income && summary ? <>
      <p className="text-xs font-semibold tracking-wide text-[#d3e8dc]">{t('Annual summary')} · VND</p>
      <div className={`${metricGrid} sm:grid-cols-3`}>
        <div className={metric}><p className={labelClass}>{t('Estimated annual income')}</p><p className={`${valueClass} sm:text-2xl`}>{summary.income ? money(summary.income.annual) : '—'}</p></div>
        <div className={metric}><p className={labelClass}>{t('Total annual expenses')}</p><p className={`${valueClass} sm:text-2xl`}>{summary.expenses ? money(summary.expenses.annual) : '—'}</p></div>
        <div className={metric}><p className={labelClass}>{t('Estimated annual remaining')}</p><div><p className={`${valueClass} sm:text-2xl ${remainingColor(summary.remaining?.annual)}`}>{summary.remaining ? money(summary.remaining.annual) : '—'}</p>{summary.remaining && summary.remaining.annual < 0 && <p className="text-sm text-[#ffd4ca]">{t('Below zero')}</p>}</div></div>
      </div>
      <div className={`${metricGrid} mt-4 border-t border-[#709180] pt-3 sm:grid-cols-3`}>
        <div className={metric}><p className={labelClass}>{t('Average monthly income')}</p><p className={valueClass}>{summary.income ? money(summary.income.roundedMonthlyAverage) : '—'}</p></div>
        <div className={metric}><AverageHelp /><p className={valueClass}>{summary.expenses ? money(summary.expenses.roundedMonthlyAverage) : '—'}</p></div>
        <div className={metric}><p className={labelClass}>{t('Average monthly remaining')}</p><p className={`${valueClass} ${remainingColor(summary.remaining?.roundedMonthlyAverage)}`}>{summary.remaining ? money(summary.remaining.roundedMonthlyAverage) : '—'}</p></div>
      </div>
      <div className={`${metricGrid} mt-4 border-t border-[#709180] pt-3 sm:grid-cols-2`}>
        <div className={metric}><p className={labelClass}>{t('Highest income month')}</p><p className={`${valueClass} text-[#a9d4b5]`}><PeakValue peak={summary.incomePeak} /></p></div>
        <div className={metric}><p className={labelClass}>{t('Highest spending month')}</p><p className={`${valueClass} text-[#e9d19e]`}><PeakValue peak={summary.expensePeak} /></p></div>
      </div>
      <p className="mt-4 text-sm text-[#d3e8dc]">{t(footerNote)}</p>
      {income.coverage < 12 && <p className="mt-1 text-sm text-white">{income.coverage === 0 ? t('No income estimates entered yet. Remaining is based on entered amounts.') : t('Income entered for {count} of 12 months. Remaining is based on entered amounts.').replace('{count}', String(income.coverage))}</p>}
      {summary.incompleteIncome && <p className="mt-1 text-sm text-white">{t('Incomplete or invalid income entries are excluded from the estimate.')}</p>}
      {income.state === 'unavailable' && <p role="alert" className="mt-1 text-sm text-[#ffd4ca]">{t('Income or expense totals exceed the supported range.')}</p>}
    </> : <>
      <p className="text-xs font-semibold tracking-wide text-[#d3e8dc]">{t('Annual summary')} · VND</p>
      <div><p className="text-sm text-[#d3e8dc]">{t('Total annual expenses')}</p><p className="mt-2 break-words text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">{totals ? money(totals.annual) : '—'}</p></div>
      <div className={`${metricGrid} mt-4 border-t border-[#709180] pt-3 sm:grid-cols-2`}><div className={metric}><AverageHelp /><p className={valueClass}>{totals ? money(totals.roundedMonthlyAverage) : '—'}</p></div><div className={metric}><p className={labelClass}>{t('Highest spending month')}</p><p className={valueClass}><PeakValue peak={expensePeak} /></p></div></div>
    </>}
  </section>
}
