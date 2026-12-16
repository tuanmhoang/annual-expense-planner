'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { monthCheckbox, monthControl, monthDialog, monthFooter, monthGrid, monthImpact, monthTile } from './annual-month-dialog-styles'
import { useLanguage } from '../../../components/LanguageProvider'
import { formatVndNumber, parseVnd } from '../lib/money'
import { annualMonths } from '../lib/months'
import { previewCopy, type CopyPolicy, type CopyPreview } from '../lib/copy-preview'
import type { ExpenseDraft, ExpenseStatus } from '../lib/model'
import type { IncomeDraft } from '../lib/storage'

type Props = { status: ExpenseStatus; invalidAmounts: Record<string, boolean>; onApply: (preview: CopyPreview, selected: number[], policy: CopyPolicy) => boolean; onCancel: () => void } & ({ kind: 'income'; source: IncomeDraft; rows: IncomeDraft[] } | { kind: 'expense'; source: ExpenseDraft; rows: ExpenseDraft[] })

export function AnnualCopyPanel(props: Props) {
  const { source, rows, status, invalidAmounts, onApply, onCancel, kind } = props
  const { t } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    cancel.current?.focus()
    return () => { if (element?.open) element.close() }
  }, [])
  const [selected, setSelected] = useState<number[]>([])
  const [policy, setPolicy] = useState<CopyPolicy>('skip')
  const [stale, setStale] = useState(false)
  const input = kind === 'income' ? { kind, source: props.source, rows: props.rows, sourceStatus: status, invalidAmounts, selected } : { kind: 'expense' as const, source: props.source as ExpenseDraft, rows: props.rows as ExpenseDraft[], sourceStatus: status, invalidAmounts, selected }
  const base = previewCopy({ ...input, policy: 'skip' })
  const effectivePolicy = base.conflicts.length ? policy : 'skip'
  const preview = effectivePolicy === 'skip' ? base : previewCopy({ ...input, policy: effectivePolicy })
  useEffect(() => { if (!preview.conflicts.length) setPolicy('skip') }, [preview.conflicts.length])
  const amount = status === 'complete' ? parseVnd(source.amount) : null
  const impact = preview.additionalAnnualAmount === null ? '—' : `${preview.additionalAnnualAmount > 0n ? '+' : ''}${new Intl.NumberFormat('en-US').format(preview.additionalAnnualAmount)} VND`
  return <dialog ref={dialog} aria-labelledby="annual-copy-title" onCancel={event => { event.preventDefault(); onCancel() }} className={monthDialog}><h2 id="annual-copy-title" className="text-xl font-semibold">{t(kind === 'income' ? 'Copy income to months' : 'Copy expense to months')}</h2><fieldset><legend className="sr-only">{t(kind === 'income' ? 'Copy income to months' : 'Copy expense to months')}</legend>
    <p className="mt-2 break-words text-sm">{source.name.trim() || '—'} · {t('From')} {t(annualMonths[source.month - 1])} · {amount === null ? '—' : formatVndNumber(amount, true)}</p>
    <p className="mt-1 text-sm text-[#526f60]">{t(kind === 'income' ? 'Copies are independent income entries.' : 'Copies are independent expenses, not recurring rules.')}</p>
    <div className="mt-2 flex flex-wrap gap-2"><button type="button" className={monthControl} onClick={() => setSelected(annualMonths.map((_, i) => i + 1).filter(value => value !== source.month))}>{t('Select all months')}</button><button type="button" className={monthControl} onClick={() => setSelected([])}>{t('Clear selection')}</button></div>
    <div className={monthGrid}>{annualMonths.map((name, index) => {
      const value = index + 1, isSource = value === source.month, duplicate = preview.duplicateMonths.includes(value), checked = selected.includes(value)
      return <label key={name} className={`${monthTile} flex flex-wrap items-center gap-2 ${isSource ? 'border-[#dce7d8] text-[#718378]' : duplicate ? 'border-[#a87829] bg-[#fbf2de]' : checked ? 'border-[#315d43] bg-[#e5f1e5]' : 'border-[#dce7d8] bg-white'}`}><input type="checkbox" className={`${monthCheckbox} accent-[#315d43]`} aria-label={`${t(name)}${isSource ? ` (${t('Source')})` : duplicate ? ` ${t('Duplicate')}` : ''}`} disabled={isSource} checked={!isSource && checked} onChange={event => { setSelected(current => event.target.checked ? [...current, value] : current.filter(item => item !== value)); setStale(false) }} />{t(name)}{isSource && ` (${t('Source')})`}{duplicate && <span className="inline-flex items-center gap-1 text-[#78500d]"><AlertTriangle aria-hidden="true" size={14} />{t('Duplicate')}</span>}</label>
    })}</div>
    {!preview.validSource && <p className="mt-2 text-sm text-[#84500d]">{t(kind === 'income' ? 'Complete the income entry before copying.' : 'Complete the expense before copying.')}</p>}
    {preview.conflicts.length > 0 && <fieldset className="mt-3 space-y-1 text-sm"><legend className="font-semibold text-[#78500d]">{t(kind === 'income' ? 'Identical income entries detected' : 'Identical expense entries detected')}</legend><label className="flex min-h-11 items-center gap-2"><input type="radio" name={`${kind}-copy-policy-${source.id}`} checked={effectivePolicy === 'skip'} onChange={() => setPolicy('skip')} />{t('Skip duplicates (recommended)')}</label><label className="flex min-h-11 items-center gap-2"><input type="radio" name={`${kind}-copy-policy-${source.id}`} checked={effectivePolicy === 'include'} onChange={() => setPolicy('include')} />{t('Include duplicates')}</label></fieldset>}
    <div className={monthImpact}><p>{t('Selected')}: {preview.selected.length} · {t('New')}: {preview.newMonths.length} · {t('Duplicates')}: {preview.conflicts.length}</p><p className="mt-2">{t(kind === 'income' ? 'New income entries' : 'New expense entries')}: {preview.copyCount}</p><p className="text-sm">{t(kind === 'income' ? 'Additional annual income' : 'Additional annual expenses')}: {impact}</p></div>
    {preview.validSource && preview.selected.length > 0 && preview.copyCount === 0 && <p className="mt-2 text-sm text-[#84500d]">{t('Nothing to copy. Select another month or include duplicates.')}</p>}
    {stale && <p role="alert" className="mt-2 text-sm text-[#84500d]">{t('The copy preview changed. Review it and try again.')}</p>}
    </fieldset><div className={monthFooter}><button ref={cancel} type="button" className={monthControl} onClick={onCancel}>{t('Cancel copy')}</button><button type="button" className="min-h-11 rounded-lg border border-[#315d43] bg-[#315d43] px-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315d43] disabled:opacity-50" disabled={!preview.validSource || preview.copyCount === 0} onClick={() => { if (!onApply(preview, preview.selected, effectivePolicy)) setStale(true) }}>{t(preview.copyCount === 1 ? 'Copy to {count} month' : 'Copy to {count} months').replace('{count}', String(preview.copyCount))}{effectivePolicy === 'include' && preview.conflicts.length > 0 && ` (${t('include duplicates')})`}</button></div>
  </dialog>
}
