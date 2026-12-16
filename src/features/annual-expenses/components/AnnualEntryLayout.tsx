import { useLanguage } from '../../../components/LanguageProvider'

const columns = 'min-w-0 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5rem_6rem] lg:items-start'
export const annualEntryGrid = `grid ${columns}`
export const annualEntryActions = 'flex min-w-0 flex-wrap gap-1 sm:col-span-2 lg:col-span-1 lg:mt-1'
export const annualEntryShare = 'flex min-h-11 items-center justify-between gap-2 text-xs lg:mt-1 lg:flex-col lg:items-end lg:justify-center'

export function AnnualEntryColumnHeaders({ kind }: { kind: 'income' | 'expense' }) {
  const { t } = useLanguage()
  return <div aria-hidden="true" className={`${columns} hidden pt-2 text-xs font-medium text-[#526f60] lg:grid`}><span>{t(kind === 'income' ? 'Income name' : 'Expense name')}</span><span className="text-right">{t('Amount (VND)')}</span><span className="text-right">{t('Share of month')}</span><span>{t('Actions')}</span></div>
}
