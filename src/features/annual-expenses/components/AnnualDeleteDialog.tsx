'use client'

import { useEffect, useRef, useState } from 'react'
import { monthCheckbox, monthControl, monthDialog, monthFooter, monthGrid, monthImpact, monthTile } from './annual-month-dialog-styles'
import { useLanguage } from '../../../components/LanguageProvider'
import { annualMonths } from '../lib/months'
import { parseVnd } from '../lib/money'
import { initialDeleteSelection, previewDelete, selectAllDeleteMatches, selectDeleteMonth, type DeletePreview, type DeletePreviewInput } from '../lib/delete-preview'

type Props = { input: DeletePreviewInput; error?: string; onConfirm: (preview: DeletePreview) => boolean; onClose: () => void; onRestoreFocus: () => void }
const format = (value: number | bigint | null) => value === null ? '—' : `${new Intl.NumberFormat('en-US').format(value)} VND`

export function AnnualDeleteDialog({ input, error, onConfirm, onClose, onRestoreFocus }: Props) {
  const { t } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const restore = useRef(onRestoreFocus)
  const [snapshot, setSnapshot] = useState(input)
  const [selected, setSelected] = useState(() => initialDeleteSelection(input.sourceId))
  const [stale, setStale] = useState(false)
  const preview = previewDelete({ ...snapshot, selectedIds: selected })
  const source = snapshot.rows.find(row => row.id === snapshot.sourceId)
  const matchingCount = preview?.months.reduce((sum, month) => sum + month.count, 0) ?? 0
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    cancel.current?.focus()
    return () => { if (element?.open) element.close(); restore.current() }
  }, [])
  const changeSelection = (next: string[]) => { setSelected(next); setStale(false) }
  return <dialog ref={dialog} aria-labelledby="annual-delete-title" onCancel={event => { event.preventDefault(); onClose() }} className={monthDialog}>
    <h2 id="annual-delete-title" className="text-xl font-semibold">{t(input.kind === 'income' ? 'Delete income' : 'Delete expense')}</h2>
    {source && <p className="mt-2 break-words text-sm">{source.name.trim() || '—'} · {format(parseVnd(source.amount))} · {t(annualMonths[source.month - 1])}</p>}
    {preview && matchingCount > 1 && <fieldset className="mt-4"><legend className="font-semibold">{t('Select months')}</legend>
      <p className="mt-1 text-sm text-[#526f60]">{t('Only entries with the same name and amount can be selected.')}</p>
      <div className="mt-2 flex flex-wrap gap-2"><button type="button" className={monthControl} onClick={() => changeSelection(selectAllDeleteMatches(preview))}>{t('Select all months')}</button><button type="button" className={monthControl} onClick={() => changeSelection([])}>{t('Clear selection')}</button></div>
      <div className={monthGrid}>{preview.months.map(month => {
        const checked = month.selectedIds.length > 0
        const partial = checked && month.selectedIds.length < month.count
        return <div key={month.month} className={`${monthTile} ${checked ? 'border-[#b56c5f] bg-[#fbf1ee]' : 'border-[#dce7d8]'} ${month.count === 0 ? 'text-[#718378]' : ''}`}><label className="flex min-h-11 items-start gap-2"><input type="checkbox" className={`${monthCheckbox} mt-1 accent-[#9a302b]`} checked={checked} disabled={month.count === 0} onChange={event => changeSelection(selectDeleteMonth(preview, month.month, event.target.checked))} /><span className="min-w-0 break-words">{t(annualMonths[month.month - 1])}<span className="block text-xs">{month.count ? `${month.count} ${t(month.count === 1 ? 'matching entry' : 'matching entries')} · ${format(month.amount)}` : t(month.status === 'different-amount' ? 'Different amount' : 'No match')}{partial && ` · ${t('{selected} of {total} selected').replace('{selected}', String(month.selectedIds.length)).replace('{total}', String(month.count))}`}</span></span></label>{partial && <button type="button" className="min-h-11 text-left text-xs font-semibold underline" onClick={() => changeSelection(selectDeleteMonth(preview, month.month, true))}>{t('Select all matches in {month}').replace('{month}', t(annualMonths[month.month - 1]))}</button>}</div>
      })}</div>
    </fieldset>}
    {preview && <div className={monthImpact}><p>{t('Selected')}: {preview.months.filter(month => month.selectedIds.length > 0).length}</p><p>{t('Entries to delete')}: {preview.count}</p><p>{t(input.kind === 'income' ? 'Annual income decreases by' : 'Annual expenses decrease by')}: {format(preview.annualImpact)}</p></div>}
    {stale && <p role="alert" className="mt-3 text-sm text-[#9a302b]">{t('The delete preview changed. Review it and try again.')}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-[#9a302b]">{t(error)}</p>}
    {!preview && <p role="alert" className="mt-3 text-sm text-[#9a302b]">{t('This entry is no longer available.')}</p>}
    <div className={monthFooter}><button ref={cancel} type="button" onClick={onClose} className={monthControl}>{t('Cancel')}</button><button type="button" disabled={!preview || preview.count === 0} onClick={() => { if (preview && !onConfirm(preview)) { setSnapshot(input); setSelected(previewDelete({ ...input, selectedIds: selected })?.selectedIds ?? []); setStale(true) } }} className="min-h-11 rounded-lg bg-[#9a302b] px-3 text-sm font-semibold text-white disabled:opacity-50">{t(preview?.count === 1 ? 'Delete {count} entry' : 'Delete {count} entries').replace('{count}', String(preview?.count ?? 0))}</button></div>
  </dialog>
}
