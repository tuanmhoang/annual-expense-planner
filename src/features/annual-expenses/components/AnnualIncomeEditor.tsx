'use client'

import { useEffect, useRef, useState } from 'react'
import { Copy, Trash2 } from 'lucide-react'
import { useLanguage } from '../../../components/LanguageProvider'
import { VndInput } from './VndInput'
import { AnnualEditorHeader } from './AnnualEditorHeader'
import { annualEditorStyles } from './annual-editor-styles'
import { AnnualEntryColumnHeaders, annualEntryActions, annualEntryGrid, annualEntryShare } from './AnnualEntryLayout'
import { formatVndNumber } from '../lib/money'
import type { IncomeDraft } from '../lib/storage'
import type { IncomeAssessment } from '../lib/income'
import type { CopyPolicy, CopyPreview } from '../lib/copy-preview'
import { AnnualCopyPanel } from './AnnualCopyPanel'

type Props = { copySource: string | null; onCopySourceChange: (id: string | null) => void; month: number; monthName: string; clearCopyMessageVersion: number; rows: IncomeDraft[]; allRows: IncomeDraft[]; assessments: IncomeAssessment[]; rowShares: Map<string, number | null> | null; invalidAmounts: Record<string, boolean>; subtotal: number | null; estimated: boolean; onAdd: (month: number) => void; onUpdate: (id: string, change: Partial<IncomeDraft>) => void; onAmountChange: (id: string, value: string, invalid: boolean) => void; onRemove: (id: string) => void; onCopy: (id: string, preview: CopyPreview, selected: number[], policy: CopyPolicy) => boolean }
const inputClass = 'mt-1 min-h-11 w-full min-w-0 rounded-lg border border-[#d5e0d4] bg-[#fafcf9] px-3 text-base text-[#1e3029] focus-visible:outline-2 focus-visible:outline-[#315d43]'

export function AnnualIncomeEditor({ copySource, onCopySourceChange, month, monthName, clearCopyMessageVersion, rows, allRows, assessments, rowShares, invalidAmounts, subtotal, estimated, onAdd, onUpdate, onAmountChange, onRemove, onCopy }: Props) {
  const { t } = useLanguage()
  const [restoreId, setRestoreId] = useState<string | null>(null)
  const [copied, setCopied] = useState<{ count: number; conflicts: number; policy: CopyPolicy; version: number } | null>(null)
  const copyLock = useRef(false)
  useEffect(() => { if (restoreId && !copySource) { document.getElementById(`annual-income-copy-${restoreId}`)?.focus(); setRestoreId(null) } }, [restoreId, copySource])
  const hasIncomplete = rows.some(row => assessments.find(item => item.id === row.id)?.status !== 'complete')
  return <section aria-label={`${t(monthName)} ${t('Estimated income')}`} className="border-b border-[#dfe5dd] pb-4 pt-3">
    <AnnualEditorHeader kind="income" amount={subtotal === null ? '—' : estimated ? formatVndNumber(subtotal, true) : t('Not estimated')} />
    {subtotal === null && <p className="mt-2 text-sm text-[#84500d]">{t('Income subtotal is unavailable because plan totals exceed the supported range.')}</p>}
    {hasIncomplete && <p className="mt-2 text-sm text-[#84500d]">{t('Incomplete or invalid income entries are excluded from the estimate.')}</p>}
    {!rows.length && <p className="py-3 text-sm text-[#52665b]">{t('No income estimates yet.')}</p>}
    {rows.length > 0 && <AnnualEntryColumnHeaders kind="income" />}
    <div className="divide-y divide-[#edf1eb]">{rows.map((row, index) => {
      const prefix = `${t(monthName)} ${t('income')} ${index + 1}`
      const assessment = assessments.find(item => item.id === row.id)
      const invalidAmount = Object.hasOwn(invalidAmounts, row.id) && invalidAmounts[row.id] === true
      const share = rowShares?.get(row.id) ?? null
      return <div key={row.id} className={`${annualEntryGrid} py-2`}>
        <label className="min-w-0 text-xs text-[#526f60]"><span className="lg:sr-only">{t('Income name')}</span><input id={`annual-income-name-${row.id}`} aria-label={`${prefix} ${t('name')}`} className={inputClass} value={row.name} onChange={event => onUpdate(row.id, { name: event.target.value })} /></label>
        <label className="min-w-0 text-xs text-[#526f60]"><span className="lg:sr-only">{t('Amount (VND)')}</span><VndInput aria-label={`${prefix} ${t('amount')} (VND)`} className={`${inputClass} text-right tabular-nums`} value={row.amount} invalid={invalidAmount} aria-invalid={assessment?.status === 'invalid'} onValueChange={(value, invalid) => onAmountChange(row.id, value, invalid)} /></label>
        <div className={`${annualEntryShare} ${annualEditorStyles.incomeShare}`} role="group" aria-label={`${prefix} ${t('Share of month')}`} aria-describedby="annual-income-share-help"><span className="lg:sr-only">{t('Share of month')}</span><div className="w-20 max-w-full text-right"><span className="text-sm font-medium tabular-nums">{share === null ? '—' : `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(share)}%`}</span><div aria-hidden="true" className={`mt-1 h-1 overflow-hidden rounded-full ${annualEditorStyles.incomeTrack}`}>{share !== null && Number.isFinite(share) && <div className={`h-full rounded-full ${annualEditorStyles.incomeFill}`} style={{ width: `${Math.min(100, Math.max(0, share))}%` }} />}</div></div></div>
        <div className={annualEntryActions}><button id={`annual-income-copy-${row.id}`} type="button" className={`inline-flex h-11 w-11 items-center justify-center rounded-lg focus-visible:outline-2 ${annualEditorStyles.copyAction}`} title={`${t('Copy')} ${prefix}`} aria-label={`${t('Copy')} ${prefix}`} aria-expanded={copySource === row.id} onClick={() => { copyLock.current = false; setCopied(null); onCopySourceChange(row.id) }}><Copy aria-hidden="true" size={18} /></button><button id={`annual-income-remove-${row.id}`} type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#52665b] hover:bg-[#fcedeb] hover:text-[#9a302b] focus-visible:outline-2 focus-visible:outline-[#9a302b]" title={`${t('Remove')} ${prefix}`} aria-label={`${t('Remove')} ${prefix}`} onClick={() => { if (copySource === row.id) { onCopySourceChange(null) } onRemove(row.id) }}><Trash2 aria-hidden="true" size={18} /></button></div>
        {assessment?.status !== 'complete' && (row.name.trim() || row.amount.trim() || invalidAmount) && <p className="text-sm text-[#84500d] sm:col-span-full">{t(assessment?.status === 'invalid' ? 'Invalid income amount.' : 'Incomplete income; enter a name and amount.')}</p>}
        {copySource === row.id && <AnnualCopyPanel kind="income" key={row.id} source={row} rows={allRows} status={assessment?.status ?? 'invalid'} invalidAmounts={invalidAmounts} onCancel={() => { onCopySourceChange(null); setRestoreId(row.id) }} onApply={(preview, selected, policy) => { if (copyLock.current) return false; copyLock.current = true; if (!onCopy(row.id, preview, selected, policy)) { copyLock.current = false; return false } setCopied({ count: preview.copyCount, conflicts: preview.conflicts.length, policy, version: clearCopyMessageVersion }); onCopySourceChange(null); setRestoreId(row.id); return true }} />}
      </div>
    })}</div>
    {copied && copied.version === clearCopyMessageVersion && <p role="status" className="text-sm text-[#315d43]">{t('Income copied to')} {copied.count} {t(copied.count === 1 ? 'month' : 'months')}.{copied.conflicts > 0 && <> {t(copied.policy === 'skip' ? copied.conflicts === 1 ? 'Skipped {count} duplicate month.' : 'Skipped {count} duplicate months.' : copied.conflicts === 1 ? 'Included {count} duplicate month.' : 'Included {count} duplicate months.').replace('{count}', String(copied.conflicts))}</>}</p>}
    <button id={`annual-add-income-${month}`} type="button" className={`mt-2 min-h-11 rounded-lg px-3 text-sm font-medium focus-visible:outline-2 ${annualEditorStyles.addIncome}`} aria-label={`${t('Add income')} ${t(monthName)}`} onClick={() => onAdd(month)}>+ {t('Add income')}</button>
  </section>
}
