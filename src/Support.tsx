import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Coffee, Copy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from './components/LanguageProvider'
import type { BankTransfer } from './config'

function validTransfer(value: BankTransfer | null): value is BankTransfer {
  if (!value || ![value.qrImage, value.bank, value.accountHolder, value.accountNumber].every(item => typeof item === 'string' && item.trim())) return false
  return (value.qrImage.startsWith('/') && !value.qrImage.startsWith('//')) || /^https:\/\//i.test(value.qrImage)
}

export function Support({ bankTransfer }: { bankTransfer: BankTransfer | null }) {
  const { t } = useLanguage()
  const [copyStatus, setCopyStatus] = useState('')
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current) }, [])
  const transfer = validTransfer(bankTransfer) ? bankTransfer : null
  async function copyAccount() {
    if (!transfer) return
    if (copyTimer.current) clearTimeout(copyTimer.current)
    try { await navigator.clipboard.writeText(transfer.accountNumber); setCopyStatus('Copied'); copyTimer.current = setTimeout(() => setCopyStatus(''), 2000) }
    catch { setCopyStatus('Could not copy. Please copy the account number manually.') }
  }
  return <div className="mx-auto w-full max-w-[520px] pt-2 text-center sm:pt-6">
    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#e8f1ea] text-[#37614b]"><Coffee size={32} aria-hidden="true" /></span>
    <h1 className="mt-5 text-3xl font-medium tracking-tight text-[#28513d]">{t('Buy me a coffee')}</h1>
    <p className="mx-auto mt-4 max-w-[460px] text-sm leading-relaxed text-[#516b5c]">{t('This tool is independently developed and completely free to use. If you find it useful, buying me a coffee helps encourage me to keep building free tools.')}</p>
    {transfer && <div className="mx-auto mt-6 w-full max-w-[300px] rounded-2xl border border-[#d4e4d8] bg-white p-5">
      <img src={transfer.qrImage} alt={t('Bank transfer QR code')} className="mx-auto h-auto w-full max-w-[200px]" />
      <p className="mt-4 text-sm font-medium text-[#28513d]">{t('Scan to support')}</p><p className="mt-1 text-[13px] text-[#516b5c]">{t('Any amount is appreciated')}</p>
      <div className="mt-4 border-t border-[#e0e7e1] pt-4 text-sm text-[#516b5c]"><p className="font-medium text-[#28513d]">{transfer.bank}</p><p className="mt-1 break-words">{transfer.accountHolder}</p><div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-[#f0f5f1] px-3"><span className="min-w-0 break-all font-medium tabular-nums" aria-label={`${t('Account number')}: ${transfer.accountNumber}`}>{transfer.accountNumber}</span><button type="button" onClick={copyAccount} aria-label={t('Copy account number')} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#37614b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28513d]">{copyStatus === 'Copied' ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}</button></div></div><p role="status" className={copyStatus === 'Copied' ? 'sr-only' : 'mt-2 text-sm text-[#9a302b]'}>{copyStatus && t(copyStatus)}</p>
    </div>}
    <p className="mt-6 text-sm text-[#516b5c]">{t('Thank you for using this tool!')}</p>
    <Link to="/" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-[#37614b] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28513d]"><ArrowLeft size={16} aria-hidden="true" />{t('Back to planner')}</Link>
  </div>
}
