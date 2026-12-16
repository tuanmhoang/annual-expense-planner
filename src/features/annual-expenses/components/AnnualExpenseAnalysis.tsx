'use client'

import { useState } from 'react'
import { useLanguage } from '../../../components/LanguageProvider'
import { annualEditorStyles } from './annual-editor-styles'
import { formatVndNumber } from '../lib/money'
import { annualMonths } from '../lib/months'
import type { ExpenseAnalysis } from '../lib/analysis'
import type { IncomePlanPreview } from '../lib/income'
import { analysisColors } from '../lib/analysis-colors'

const money = (value: number) => formatVndNumber(value, true)
const percent = (value: number | null) => value === null ? '—' : `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value)}%`

type CardProps = { analysis: ExpenseAnalysis | null; showingIncome: boolean; mode: 'annual' | 'monthly'; currentMonth: number; dual: boolean; showMonthlyAverages: boolean }

type AnalysisPeriod = NonNullable<ExpenseAnalysis['annual'] | ExpenseAnalysis['months'][number]>

function AnalysisTable({ period, mode, showingIncome, colors, unitsId, dual, showMonthlyAverages }: { period: AnalysisPeriod; mode: 'annual' | 'monthly'; showingIncome: boolean; colors: Map<string, string>; unitsId: string; dual: boolean; showMonthlyAverages: boolean }) {
  const { t } = useLanguage()
  const annual = mode === 'annual'
  const rowClass = 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 border-t border-[#edf1eb] py-2 @min-[600px]/card:table-row'
  const amountClass = 'col-span-2 col-start-1 row-start-2 break-words font-semibold tabular-nums @min-[600px]/card:table-cell @min-[600px]/card:px-2 @min-[600px]/card:py-2 @min-[600px]/card:text-right'
  const averageClass = 'col-span-2 col-start-1 row-start-3 break-words text-xs text-[#52665b] tabular-nums @min-[600px]/card:table-cell @min-[600px]/card:px-2 @min-[600px]/card:py-2 @min-[600px]/card:text-right @min-[600px]/card:text-sm'
  const shareClass = 'col-start-2 row-start-1 text-right tabular-nums @min-[600px]/card:table-cell @min-[600px]/card:py-2 @min-[600px]/card:pl-2'
  const layout = (classes: string) => dual ? classes.split(' ').filter(value => !value.startsWith('@min-[600px]/card:')).join(' ') : classes
  const average = (value: number) => <>{t('Monthly avg')}: {formatVndNumber(value)}</>
  return <table role="table" aria-describedby={unitsId} className={`w-full text-left text-sm ${dual ? 'flex flex-1 flex-col' : ''}`}><thead role="rowgroup" className={layout('sr-only @min-[600px]/card:not-sr-only')}><tr role="row"><th className="pb-2 pr-3">{t(showingIncome ? 'Source' : 'Expense')}</th><th className="pb-2 px-2 text-right">{t(annual ? 'Annual total' : 'Amount')}</th>{annual && showMonthlyAverages && <th className="pb-2 px-2 text-right">{t('Monthly average')}</th>}<th className="pb-2 pl-2 text-right">{t(annual ? 'Share of year' : 'Monthly share')}</th></tr></thead><tbody role="rowgroup" className={dual ? 'flex-1' : undefined}>{period.groups.map(group => <tr role="row" key={group.key} className={layout(rowClass)}>
    <th role="rowheader" scope="row" className={layout('col-start-1 row-start-1 flex min-w-0 items-start gap-2 text-left font-medium @min-[600px]/card:table-cell @min-[600px]/card:py-2 @min-[600px]/card:pr-3')}><span aria-hidden="true" className="mt-1 inline-block h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: colors.get(group.key) }} /> <span className="break-words">{group.name}</span></th>
    <td role="cell" className={layout(amountClass)}><span className="sr-only">{t(annual ? 'Annual total' : 'Amount')}: </span>{formatVndNumber(group.amount)}</td>
    {annual && showMonthlyAverages && <td role="cell" className={layout(averageClass)}>{average('roundedMonthlyAverage' in group ? group.roundedMonthlyAverage : 0)}</td>}
    <td role="cell" className={layout(shareClass)}><span className="sr-only">{t(annual ? 'Share of year' : 'Monthly share')}: </span>{percent(group.share)}</td>
  </tr>)}</tbody><tfoot role="rowgroup"><tr role="row" className={`${layout(rowClass)} border-t-2 border-[#dfe5dd] font-semibold`}>
    <th role="rowheader" scope="row" className={layout('col-start-1 row-start-1 text-left @min-[600px]/card:table-cell @min-[600px]/card:py-2 @min-[600px]/card:pr-3')}>{t(annual ? 'Total' : 'Monthly total')}</th>
    <td role="cell" className={layout(amountClass)}><span className="sr-only">{t(annual ? 'Annual total' : 'Amount')}: </span>{formatVndNumber(period.total)}</td>
    {annual && showMonthlyAverages && <td role="cell" className={layout(averageClass)}>{average(Number((BigInt(period.total) + 6n) / 12n))}</td>}
    <td role="cell" className={layout(shareClass)}><span className="sr-only">{t(annual ? 'Share of year' : 'Monthly share')}: </span>{percent(period.total > 0 ? 100 : null)}</td>
  </tr></tfoot></table>
}

function AnalysisCard({ analysis: active, showingIncome, mode, currentMonth, dual, showMonthlyAverages }: CardProps) {
  const { t } = useLanguage()
  const unitsId = showingIncome ? 'annual-income-analysis-units' : 'annual-analysis-units'
  const period = active ? mode === 'annual' ? active.annual : active.months[currentMonth - 1] : null
  const groups = active?.annual.groups ?? []
  const colors = analysisColors(groups, showingIncome ? 'income' : 'expense')
  const circumference = 2 * Math.PI * 40
  let offset = 0
  const slices = (period?.groups ?? []).filter(group => group.amount > 0).map(group => { const length = group.amount / period!.total * circumference; const start = offset; offset += length; return { ...group, length, start } })
  return <div className={`@container/card min-w-0 ${dual ? 'flex flex-col rounded-xl border border-[#dce7d8] p-4' : ''}`} role={dual ? 'region' : undefined} aria-label={dual ? t(showingIncome ? 'Income analysis' : 'Expense analysis') : undefined}>
    {dual && <h3 className={`flex min-h-11 items-center rounded-lg px-3 py-2 text-lg font-semibold ${showingIncome ? annualEditorStyles.incomeHeader : annualEditorStyles.expenseHeader}`}>{t(showingIncome ? 'Income analysis' : 'Expense analysis')}</h3>}
    {period && period.groups.length === 0 ? <p className="mt-4 text-sm text-[#52665b]">{showingIncome ? t('No income estimated for this period.') : mode === 'annual' ? t('No planned expenses.') : t('No planned expenses for {month} yet.').replace('{month}', t(annualMonths[currentMonth - 1]))}</p> : period ? <div className={`mt-4 min-w-0 gap-4 ${dual ? 'flex flex-1 flex-col' : 'grid items-start @min-[720px]/card:grid-cols-[minmax(10rem,14rem)_minmax(0,1fr)]'}`}>
      <div aria-hidden="true" className="relative mx-auto w-full max-w-48" title={money(period.total)}><svg viewBox="0 0 100 100" className="block w-full"><circle cx="50" cy="50" r="40" fill="none" stroke="#edf1eb" strokeWidth="14" />{slices.map(group => <circle key={group.key} cx="50" cy="50" r="40" fill="none" stroke={colors.get(group.key)} strokeWidth="14" strokeDasharray={`${group.length} ${circumference}`} strokeDashoffset={-group.start} transform="rotate(-90 50 50)" />)}</svg><div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-[#20352c]"><span className="text-xl font-bold tabular-nums">{new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(period.total)}</span><span className="text-xs text-[#52665b]">{t(mode === 'annual' ? 'VND / year' : 'VND / month')}</span></div></div>
      <div className={`min-w-0 [overflow-wrap:anywhere] ${dual ? 'flex flex-1 flex-col' : ''}`}><p id={unitsId} className="mb-2 text-xs text-[#52665b]">{t('All amounts in VND')}</p>{period.total === 0 && <p className="mb-3 text-sm text-[#52665b]">{showingIncome ? t(period.groups.length ? 'No positive income for this period.' : 'No income estimated for this period.') : mode === 'annual' ? t('No planned expenses.') : t('No planned expenses for {month} yet.').replace('{month}', t(annualMonths[currentMonth - 1]))}</p>}<AnalysisTable period={period} mode={mode} showingIncome={showingIncome} colors={colors} unitsId={unitsId} dual={dual} showMonthlyAverages={showMonthlyAverages} /></div>
    </div> : <p className="mt-4 text-sm text-[#84500d]">{t('Analysis is unavailable because totals exceed the supported range.')}</p>}
  </div>
}

export function AnnualExpenseAnalysis({ analysis, incomeAnalysis = null, incomePreview = null, lastEditorMonth, showMonthlyAverages: controlledAverages, onShowMonthlyAveragesChange }: { analysis: ExpenseAnalysis | null; incomeAnalysis?: ExpenseAnalysis | null; incomePreview?: IncomePlanPreview | null; lastEditorMonth: number | null; showMonthlyAverages?: boolean; onShowMonthlyAveragesChange?: (value: boolean) => void }) {
  const { t } = useLanguage()
  const [mode, setMode] = useState<'annual' | 'monthly'>('annual')
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null)
  const [localAverages, setLocalAverages] = useState(false)
  const showMonthlyAverages = controlledAverages ?? localAverages
  const setShowMonthlyAverages = onShowMonthlyAveragesChange ?? setLocalAverages
  const currentMonth = selectedMonth ?? lastEditorMonth ?? 1
  const setMonthly = () => { setSelectedMonth(current => current ?? lastEditorMonth ?? 1); setMode('monthly') }
  return <section aria-labelledby="annual-analysis-heading" className="@container/analysis rounded-2xl border border-[#dce7d8] bg-white p-4 sm:p-6">
    <h2 id="annual-analysis-heading" className={`text-xl font-semibold ${incomePreview ? '' : `rounded-lg px-3 py-2 ${annualEditorStyles.expenseHeader}`}`}>{t(incomePreview ? 'Financial analysis' : 'Expense analysis')}</h2>
    <div className="mt-4 inline-flex max-w-full flex-wrap rounded-xl border border-[#d5e0d4] bg-[#f6f7f3] p-1" role="group" aria-label={t('Analysis period')}><button type="button" aria-pressed={mode === 'annual'} onClick={() => setMode('annual')} className={`min-h-11 rounded-lg px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#244638] ${mode === 'annual' ? 'bg-white font-semibold text-[#244c3b] shadow-sm' : 'text-[#52665b]'}`}>{t('Annual breakdown')}</button><button type="button" aria-pressed={mode === 'monthly'} onClick={setMonthly} className={`min-h-11 rounded-lg px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#244638] ${mode === 'monthly' ? 'bg-white font-semibold text-[#244c3b] shadow-sm' : 'text-[#52665b]'}`}>{t('Monthly breakdown')}</button></div>
    {mode === 'annual' && <div className="mt-3"><label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={showMonthlyAverages} onChange={event => setShowMonthlyAverages(event.target.checked)} />{t('Show monthly averages')}</label>{showMonthlyAverages && <p className="text-sm text-[#52665b]">{t('Monthly averages are annual estimates divided by 12, not the actual cash flow of each month.')}</p>}</div>}
    {mode === 'monthly' && <label className="mt-4 block text-sm font-medium">{t('Analysis month')}<select className="ml-2 min-h-11 max-w-full rounded-lg border border-[#d5e0d4] bg-white px-3" value={currentMonth} onChange={event => setSelectedMonth(Number(event.target.value))}>{annualMonths.map((month, index) => <option key={month} value={index + 1}>{t(month)}</option>)}</select></label>}
    {analysis?.state === 'partial' && <p className="mt-2 text-sm text-[#84500d]">{t('Analysis excludes incomplete or invalid expenses.')}</p>}
    {incomePreview && incomePreview.coverage < 12 && <p className="mt-2 text-sm text-[#84500d]">{t('Income analysis uses entered estimates for {count} of 12 months.').replace('{count}', String(incomePreview.coverage))}</p>}
    {incomePreview?.rows.some(row => row.status !== 'complete') && <p className="mt-2 text-sm text-[#84500d]">{t('Incomplete or invalid income entries are excluded from the estimate.')}</p>}
    <div className={incomePreview ? 'mt-4 grid min-w-0 items-start gap-4 @min-[740px]/analysis:grid-cols-2 @min-[740px]/analysis:items-stretch' : ''}>
      <AnalysisCard analysis={analysis} showingIncome={false} mode={mode} currentMonth={currentMonth} dual={!!incomePreview} showMonthlyAverages={showMonthlyAverages} />
      {incomePreview && <AnalysisCard analysis={incomeAnalysis} showingIncome mode={mode} currentMonth={currentMonth} dual showMonthlyAverages={showMonthlyAverages} />}
    </div>
  </section>
}
