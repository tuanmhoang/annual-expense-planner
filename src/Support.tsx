import { useState } from 'react'
import { ArrowLeft, Coffee, Copy } from 'lucide-react'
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
  const transfer = validTransfer(bankTransfer) ? bankTransfer : null
  async function copyAccount() {
    if (!transfer) return
    try { await navigator.clipboard.writeText(transfer.accountNumber); setCopyStatus('Copied') }
    catch { setCopyStatus('Could not copy. Please copy the account number manually.') }
  }
  return <div className="mx-auto w-full max-w-[520px] pt-2 text-center sm:pt-6">
    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#e8f1ea] text-[#37614b]"><Coffee size={32} aria-hidden="true" /></span>
    <h1 className="mt-5 text-3xl font-medium tracking-tight text-[#28513d]">{t('Buy me a coffee')}</h1>
    <p className="mx-auto mt-4 max-w-[460px] text-sm leading-relaxed text-[#516b5c]">{t('This tool is independently developed and completely free to use. If you find it useful, buying me a coffee helps encourage me to keep building free tools.')}</p>
    {transfer && <div className="mx-auto mt-6 w-full max-w-[300px] rounded-2xl border border-[#d4e4d8] bg-white p-5">
      <img src={transfer.qrImage} alt={t('Bank transfer QR code')} className="mx-auto h-auto w-full max-w-[200px]" />
      <p className="mt-4 text-sm font-medium text-[#28513d]">{t('Scan to support')}</p><p className="mt-1 text-[13px] text-[#516b5c]">{t('Any amount is appreciated')}</p>
      <dl className="mt-4 space-y-2 break-words text-sm text-[#516b5c]"><div><dt className="font-medium">{t('Bank')}</dt><dd>{transfer.bank}</dd></div><div><dt className="font-medium">{t('Account holder')}</dt><dd>{transfer.accountHolder}</dd></div><div><dt className="font-medium">{t('Account number')}</dt><dd>{transfer.accountNumber}</dd></div></dl>
      <button type="button" onClick={copyAccount} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-[#37614b] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28513d]"><Copy size={16} aria-hidden="true" />{t('Copy')}</button><p role="status" className="text-sm text-[#516b5c]">{copyStatus && t(copyStatus)}</p>
    </div>}
    <p className="mt-6 text-sm text-[#516b5c]">{t('Thank you for using this tool!')}</p>
    <Link to="/" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-[#37614b] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28513d]"><ArrowLeft size={16} aria-hidden="true" />{t('Back to planner')}</Link>
  </div>
}
