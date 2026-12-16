'use client'

import { useEffect, useRef } from 'react'
import { useLanguage } from '../../../components/LanguageProvider'

type Props = { title: string; count: number; total: string; partial: boolean; hasIncome: boolean; error: string; backupMessage: string; onBackup: () => void; onReset: () => void; onClose: () => void; onRestoreFocus: () => void }

export function AnnualExpenseResetDialog({ title, count, total, partial, hasIncome, error, backupMessage, onBackup, onReset, onClose, onRestoreFocus }: Props) {
  const { t } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const restore = useRef(onRestoreFocus)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    cancel.current?.focus()
    return () => { if (element?.open) element.close(); restore.current() }
  }, [])

  return <dialog ref={dialog} aria-labelledby="annual-reset-title" aria-describedby="annual-reset-description" onCancel={event => { event.preventDefault(); onClose() }} className="m-auto max-h-[90vh] w-[min(90vw,30rem)] overflow-y-auto rounded-2xl border border-[#dce7d8] bg-white p-6 text-[#1e3029] shadow-xl backdrop:bg-black/40">
    <h2 id="annual-reset-title" className="text-xl font-semibold">{t('Reset plan?')}</h2>
    <p id="annual-reset-description" className="mt-2 text-sm">{t(hasIncome ? 'Reset the title, all expenses and income, including hidden income? This cannot be undone.' : 'Reset the title and all expenses? This cannot be undone.')}</p>
    <dl className="mt-4 space-y-2 text-sm"><div><dt className="font-semibold">{t('Plan title')}</dt><dd className="break-words">{title.trim() || t('Untitled plan')}</dd></div><div><dt className="font-semibold">{t('Expense count')}</dt><dd>{count}</dd></div><div><dt className="font-semibold">{t('Total annual expenses')}{partial && ` (${t('preview')})`}</dt><dd>{total}</dd></div></dl>
    <p className="mt-4 text-sm text-[#526f60]">{t('Export a JSON backup first if you want to restore this plan later.')}</p>
    <button type="button" onClick={onBackup} className="mt-2 min-h-11 rounded-lg border border-[#63896b] px-3 text-sm">{t('Export JSON backup')}</button>
    {backupMessage && <p role="status" className="mt-2 text-sm">{t(backupMessage)}</p>}
    {error && <p role="alert" className="mt-2 text-sm text-[#9a302b]">{t(error)}</p>}
    <div className="mt-5 flex flex-wrap justify-end gap-2"><button ref={cancel} type="button" onClick={onClose} className="min-h-11 rounded-lg border border-[#63896b] px-3 text-sm">{t('Cancel')}</button><button type="button" onClick={onReset} className="min-h-11 rounded-lg bg-[#9a302b] px-3 text-sm font-semibold text-white">{t('Confirm reset')}</button></div>
  </dialog>
}
