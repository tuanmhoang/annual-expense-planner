import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { useLanguage } from '../../../components/LanguageProvider'
import { annualEditorStyles } from './annual-editor-styles'

export function AnnualEditorHeader({ kind, amount }: { kind: 'income' | 'expense'; amount: string }) {
  const { t } = useLanguage()
  const income = kind === 'income'
  const Icon = income ? ArrowDownLeft : ArrowUpRight
  return <div className={`flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg px-3 py-2 ${income ? annualEditorStyles.incomeHeader : annualEditorStyles.expenseHeader}`}>
    <h3 className="inline-flex items-center gap-2 font-semibold"><Icon aria-hidden="true" size={18} />{t(income ? 'Estimated income' : 'Estimated expenses')}</h3>
    <p className="min-w-0 break-all text-right text-sm font-semibold tabular-nums"><span className="sr-only">{t(income ? 'Income subtotal' : 'Expense subtotal')}: </span><span>{amount}</span></p>
  </div>
}
