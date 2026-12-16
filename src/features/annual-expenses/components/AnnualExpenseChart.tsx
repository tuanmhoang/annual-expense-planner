'use client'

import { useState } from 'react'
import { useLanguage } from '../../../components/LanguageProvider'
import { formatVndNumber } from '../lib/money'
import type { AnnualExpensePreview } from '../lib/model'
import type { MonthlyForecast } from '../lib/forecast'
import { annualMonths } from '../lib/months'
import { chartScale } from '../lib/chart-scale'

export { annualMonths }
const compact = (value: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
const money = (value: number) => formatVndNumber(value, true)
const compactAverage = (value: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(value)
const plotWidthClass = 'min-w-[600px]'
const monthGridClass = 'grid h-full grid-cols-12 gap-1 px-1'
type AverageControls = { showExpenseAverage: boolean; setShowExpenseAverage: (show: boolean) => void; showIncomeAverage: boolean; setShowIncomeAverage: (show: boolean) => void }
function GroupedForecast({ forecast, hasExpenseData, onSelectMonth, showExpenseAverage, setShowExpenseAverage, showIncomeAverage, setShowIncomeAverage }: { forecast: Extract<MonthlyForecast, { mode: 'income' }>; hasExpenseData: boolean; onSelectMonth: (month: number) => void } & AverageControls) {
  const { language, t } = useLanguage()
  const average = forecast.averageExpense ?? 0
  const hasIncomeData = forecast.months.some(month => month.incomeEstimated === true)
  const incomeAverage = forecast.months.reduce((sum, month) => sum + (month.income ?? 0), 0) / 12
  const maximum = Math.max(average, ...forecast.months.map(month => Math.max(month.income ?? 0, month.expense ?? 0)))
  const axis = chartScale(maximum)
  const scale = axis.max
  const incomeMaximum = Math.max(0, ...forecast.months.map(month => month.income ?? 0))
  const incomePeakCount = forecast.months.filter(month => month.income !== null && month.income > 0 && month.income === incomeMaximum).length
  const hasIncomePeak = incomePeakCount > 0 && incomePeakCount < 12
  const averageLines = [showExpenseAverage && hasExpenseData ? average / scale * 100 : null, showIncomeAverage && hasIncomeData ? incomeAverage / scale * 100 : null].filter((value): value is number => value !== null).sort((a, b) => a - b)
  const aboveLines = (position: number) => { for (const line of averageLines) if (line >= position && line <= position + 7) position = line + 1; return position }
  return <section aria-labelledby="annual-chart-heading" className="min-w-0 rounded-2xl border border-[#dfe5dd] bg-white p-4 sm:p-6">
    <h2 id="annual-chart-heading" className="text-xl font-semibold">{t('Monthly income & expense forecast')}</h2>
    {!forecast.scale ? <p className="mt-3 text-sm text-[#9a302b]">{t('The forecast is unavailable because totals exceed the supported range.')}</p> : <>
      {(forecast.incomeState === 'partial' || forecast.expenseState === 'partial') && <p className="mt-2 text-sm text-[#84500d]">{t('Forecast uses incomplete income or expense estimates.')}</p>}
      {maximum === 0 && <p className="mt-2 text-sm text-[#718378]">{t('No positive income or expenses to chart yet.')}</p>}
      <p className="mt-2 text-sm text-[#526f60]">{t('Select a month to edit its plan.')}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#40584a]" aria-label={t('Chart legend')}><span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-sm bg-[#50977c]" />{t('Income')}</span><span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-sm bg-[#c98272]" />{t('Expenses')}</span>{hasIncomePeak && <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-sm border-2 border-[#244c3b] bg-[#50977c]" />{t('Highest income month')}</span>}{forecast.expensePeakMonths.length > 0 && <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-sm border-2 border-[#76591f] bg-[#c98272]" />{t('Highest spending month')}</span>}<label className="inline-flex min-h-11 items-center gap-1.5"><input type="checkbox" aria-label={t('Show average expense line')} checked={showExpenseAverage} onChange={event => setShowExpenseAverage(event.target.checked)} /><span aria-hidden="true" className="w-5 border-t-2 border-dashed border-[#a75341]" /><span aria-label={`${t('Average monthly expenses')}: ${hasExpenseData ? money(forecast.roundedAverageExpense ?? 0) : t('Not estimated')}`}>{t('Avg. expenses')}: {hasExpenseData ? `${compactAverage(average)} VND` : t('Not estimated')}</span></label><label className="inline-flex min-h-11 items-center gap-1.5"><input type="checkbox" aria-label={t('Show average income line')} checked={showIncomeAverage} onChange={event => setShowIncomeAverage(event.target.checked)} /><span aria-hidden="true" className="w-5 border-t-2 border-dashed border-[#397557]" /><span aria-label={`${t('Average monthly income')}: ${hasIncomeData ? money(Math.round(incomeAverage)) : t('Not estimated')}`}>{t('Avg. income')}: {hasIncomeData ? `${compactAverage(incomeAverage)} VND` : t('Not estimated')}</span></label></div>
      {hasIncomeData && (forecast.incomeCoverage < 12 || forecast.months.some(month => month.incomeIncomplete > 0 || month.incomeInvalid > 0)) && <p className="text-xs text-[#526f60]">{t('Income average uses entered estimates divided by 12 months.')}</p>}
      <div className="mt-4 overflow-x-auto"><div className={`${plotWidthClass} pt-8`}><div className="flex gap-2"><div aria-hidden="true" className="flex h-48 w-16 shrink-0 flex-col justify-between text-right text-xs text-[#66796b]">{[...axis.ticks].reverse().map(tick => <span key={tick}>{compact(tick)}</span>)}</div><div className="relative h-48 flex-1 border-b border-l border-[#c7d7c7]">
        {axis.ticks.slice(1).map(tick => <div key={tick} aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-[#e9eee9]" style={{ bottom: `${tick / scale * 100}%` }} />)}
        {showExpenseAverage && hasExpenseData && <div data-forecast-average="expense" aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-[#a75341]" style={{ bottom: `${average / scale * 100}%` }} />}
        {showIncomeAverage && hasIncomeData && <div data-forecast-average="income" aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-[#397557]" style={{ bottom: `${incomeAverage / scale * 100}%` }} />}
        <div className={monthGridClass}>{forecast.months.map((item, index) => {
          const name = t(annualMonths[index])
          const income = item.income === null ? t('Not estimated') : money(item.income)
          const expense = item.expense === null ? '—' : money(item.expense)
          const remaining = item.remaining === null ? '—' : money(item.remaining)
          const ratio = item.expenseToIncomePercent === null ? '—' : `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(item.expenseToIncomePercent)}%`
          const details = `${name} · ${t('Income')}: ${income} · ${t('Expenses')}: ${expense} · ${t('Estimated remaining')}: ${remaining} · ${t('Expense-to-income ratio')}: ${ratio}${item.partial ? ` · ${t('Estimate based on incomplete data.')}` : ''}`
          let incomePosition = aboveLines((item.income ?? 0) / scale * 100 + 1)
          let expensePosition = aboveLines((item.expense ?? 0) / scale * 100 + 1)
          if ((item.income ?? 0) > 0 && (item.expense ?? 0) > 0 && Math.abs(incomePosition - expensePosition) < 8) {
            if (incomePosition >= expensePosition) incomePosition = aboveLines(expensePosition + 8)
            else expensePosition = aboveLines(incomePosition + 8)
          }
          return <div key={item.month} className="grid h-full min-w-0 grid-cols-2 gap-[2px] px-1">{(['income', 'expense'] as const).map(kind => {
            const value = kind === 'income' ? item.income : item.expense
            const height = scale && value !== null ? value / scale * 100 : 0
            const peak = kind === 'income' ? hasIncomePeak && value !== null && value > 0 && value === incomeMaximum : item.expensePeak
            const peakText = t(kind === 'income' ? 'Highest income month' : 'Highest spending month')
            const label = `${t(kind === 'income' ? 'Income' : 'Expenses')} · ${details}${peak ? ` · ${peakText}` : ''} · ${t('Open month')}`
            const valuePosition = kind === 'income' ? incomePosition : expensePosition
            const valueLabel = value !== null ? compact(value) : ''
            return <button key={kind} type="button" aria-label={label} title={details} className="group relative h-full min-w-0 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244638]" onClick={() => onSelectMonth(item.month)}><span aria-hidden="true" className={`absolute inset-x-0 bottom-0 rounded-t ${kind === 'income' ? `${peak ? 'border-2 border-[#244c3b] ' : ''}bg-[#50977c]` : `${peak ? 'border-2 border-[#76591f] ' : ''}bg-[#c98272]`} group-hover:opacity-80`} style={{ height: `${height}%` }} />{value !== null && value > 0 && <span aria-hidden="true" className={`pointer-events-none absolute left-1/2 z-20 hidden w-max -translate-x-1/2 text-center text-[9px] font-medium leading-3 text-[#20352c] ${valueLabel.length > 5 ? '2xl:block' : 'lg:block'}`} style={{ bottom: `${valuePosition}%` }}>{valueLabel}</span>}<span aria-hidden="true" className={`pointer-events-none absolute top-1 z-30 hidden w-max max-w-60 whitespace-normal rounded-lg bg-[#20352c] px-2 py-1 text-left text-xs font-medium text-white shadow-lg group-hover:block group-focus-visible:block ${index < 2 ? 'left-0' : index > 9 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}>{details}</span></button>
          })}</div>
        })}</div>
      </div></div><div aria-hidden="true" className="ml-[4.5rem] grid grid-cols-12 gap-1 px-1 pt-2 text-center text-xs text-[#526f60]">{annualMonths.map((month, index) => <span key={month}>{language === 'vi' ? `T${index + 1}` : month.slice(0, 3)}</span>)}</div></div></div>
    </>}
  </section>
}

export function AnnualExpenseChart({ preview, forecast, onSelectMonth }: { preview: AnnualExpensePreview; forecast?: MonthlyForecast; onSelectMonth: (month: number) => void }) {
  const { language, t } = useLanguage()
  const [showExpenseAverage, setShowExpenseAverage] = useState(true)
  const [showIncomeAverage, setShowIncomeAverage] = useState(true)
  const hasExpenseData = preview.rows.some(row => row.status === 'complete')
  if (forecast?.mode === 'income') return <GroupedForecast forecast={forecast} hasExpenseData={hasExpenseData} onSelectMonth={onSelectMonth} showExpenseAverage={showExpenseAverage} setShowExpenseAverage={setShowExpenseAverage} showIncomeAverage={showIncomeAverage} setShowIncomeAverage={setShowIncomeAverage} />
  const totals = preview.totals
  const maximum = totals ? Math.max(...totals.monthly) : 0
  const axis = chartScale(Math.max(maximum, totals?.monthlyAverage ?? 0))
  const scale = axis.max
  const hasPeak = !!totals && totals.peakMonths.length > 0 && totals.peakMonths.length < 12
  return <section aria-labelledby="annual-chart-heading" className="min-w-0 rounded-2xl border border-[#dfe5dd] bg-white p-4 sm:p-6">
    <h2 id="annual-chart-heading" className="text-xl font-semibold">{t('Monthly expense forecast')}</h2>
    {!totals ? <p className="mt-3 text-sm text-[#9a302b]">{t('The chart is unavailable because annual expenses exceed the supported range.')}</p> : <>
      {preview.state === 'partial' && <p className="mt-2 text-sm text-[#84500d]">{t('Chart preview excludes incomplete or invalid expenses.')}</p>}
      {maximum === 0 && <p className="mt-2 text-sm text-[#718378]">{t('No positive expenses to chart yet.')}</p>}
      <p className="mt-2 text-sm text-[#526f60]">{t('Select a month to edit its expenses.')}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#40584a]" aria-label={t('Chart legend')}><span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-sm bg-[#c98272]" />{t('Expenses')}</span>{hasPeak && <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-sm border-2 border-[#76591f] bg-[#c98272]" />{t('Peak month')}</span>}<label className="inline-flex min-h-11 items-center gap-1.5"><input type="checkbox" aria-label={t('Show average expense line')} checked={showExpenseAverage} onChange={event => setShowExpenseAverage(event.target.checked)} /><span aria-hidden="true" className="w-5 border-t-2 border-dashed border-[#a75341]" /><span title={`${t('Monthly average')}: ${hasExpenseData ? money(totals.roundedMonthlyAverage) : t('Not estimated')}`} aria-label={`${t('Monthly average')}: ${hasExpenseData ? money(totals.roundedMonthlyAverage) : t('Not estimated')}`}>{t('Avg.')}: {hasExpenseData ? `${compactAverage(totals.monthlyAverage)} VND` : t('Not estimated')}</span></label></div>
      <div className="mt-4 overflow-x-auto"><div className={plotWidthClass}>
        <div className="flex gap-2"><div aria-hidden="true" className="flex h-48 w-16 shrink-0 flex-col justify-between text-right text-xs text-[#66796b]">{[...axis.ticks].reverse().map(tick => <span key={tick}>{compact(tick)}</span>)}</div>
          <div className="relative h-48 flex-1 border-b border-l border-[#c7d7c7]">
            {axis.ticks.slice(1).map(tick => <div key={tick} aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-[#e9eee9]" style={{ bottom: `${tick / scale * 100}%` }} />)}
            {showExpenseAverage && hasExpenseData && <div data-forecast-average="expense" aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-[#a75341]" style={{ bottom: `${totals.monthlyAverage / scale * 100}%` }} />}
            <div className={monthGridClass}>{totals.monthly.map((amount, index) => {
              const peak = hasPeak && totals.peakMonths.includes(index + 1)
              const name = t(annualMonths[index])
              const label = `${name}: ${money(amount)}${peak ? ` · ${t('Highest spending month')}` : ''} · ${t('Open month')}`
              const valueLabel = compact(amount)
              const barPosition = scale ? amount / scale * 100 : 0
              const averagePosition = scale ? totals.monthlyAverage / scale * 100 : 0
              const nearAverage = Math.abs(barPosition - averagePosition) < 11
              const showValue = amount > 0
              return <button key={index} type="button" aria-label={label} title={label} className="group relative h-full min-w-0 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244638]" onClick={() => onSelectMonth(index + 1)}><span aria-hidden="true" className={`absolute inset-x-1 bottom-0 rounded-t ${peak ? 'border-2 border-[#76591f] bg-[#c98272]' : 'bg-[#c98272]'} group-hover:opacity-80`} style={{ height: `${barPosition}%` }} />{showValue && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 hidden pb-1 text-center text-[10px] font-medium text-[#20352c] lg:block" style={{ bottom: `${nearAverage && barPosition >= 30 ? barPosition / 2 : barPosition}%` }}>{valueLabel}</span>}<span aria-hidden="true" className={`pointer-events-none absolute top-1 z-30 hidden w-max max-w-48 rounded-lg bg-[#20352c] px-2 py-1 text-left text-xs font-medium text-white shadow-lg group-hover:block group-focus-visible:block ${index < 2 ? 'left-0' : index > 9 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}>{name}<br />{money(amount)}</span></button>
            })}</div>
          </div>
        </div>
        <div aria-hidden="true" className="ml-[4.5rem] grid grid-cols-12 gap-1 px-1 pt-2 text-center text-xs text-[#526f60]">{annualMonths.map((month, index) => <span key={month}>{language === 'vi' ? `T${index + 1}` : month.slice(0, 3)}</span>)}</div>
      </div></div>
    </>}
  </section>
}
