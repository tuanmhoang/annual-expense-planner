import { ArrowRight, CalendarRange, ChartPie, ClipboardList, Download, GitFork, Info, ShieldCheck, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from './components/LanguageProvider'
import { formatVndNumber } from './features/annual-expenses/lib/money'
import { previewAnnualExpenses } from './features/annual-expenses/lib/model'
import { previewIncomePlan } from './features/annual-expenses/lib/income'
import { AnnualPlanSummary } from './features/annual-expenses/components/AnnualPlanSummary'

type ExampleItem = { name: string; detail: string; monthly: number[] }
const everyMonth = (amount: number) => Array<number>(12).fill(amount)
const specificMonths = (february: number, july: number) => Array.from({ length: 12 }, (_, i) => i === 1 ? february : i === 6 ? july : 0)
const income: ExampleItem[] = [{ name: 'Salary', detail: '20 million/month after deductions', monthly: everyMonth(20000000) }, { name: 'Business income', detail: 'February: 20 million; July: 10 million (after business expenses).', monthly: specificMonths(20000000, 10000000) }]
const expenses: ExampleItem[] = [{ name: 'Food and groceries', detail: '7 million/month', monthly: everyMonth(7000000) }, { name: 'Education costs', detail: '3 million/month', monthly: everyMonth(3000000) }, { name: 'Tet expenses', detail: 'February (illustrative).', monthly: specificMonths(12000000, 0) }, { name: 'Travel', detail: 'July', monthly: specificMonths(0, 12000000) }]
const itemTotal = (item: ExampleItem) => item.monthly.reduce((total, amount) => total + amount, 0)
const sum = (items: ExampleItem[]) => items.reduce((total, item) => total + itemTotal(item), 0)
const exampleDraft = { title: '', expenses: expenses.flatMap((item, itemIndex) => item.monthly.flatMap((amount, monthIndex) => amount ? [{ id: `expense-${itemIndex}-${monthIndex}`, month: monthIndex + 1, name: item.name, amount: String(amount), notes: '' }] : [])) }
const exampleIncome = income.flatMap((item, itemIndex) => item.monthly.flatMap((amount, monthIndex) => amount ? [{ id: `income-${itemIndex}-${monthIndex}`, month: monthIndex + 1, name: item.name, amount: String(amount) }] : []))
const exampleExpensePreview = previewAnnualExpenses(exampleDraft)
const exampleIncomePreview = previewIncomePlan(exampleDraft, exampleExpensePreview, exampleIncome, {})
const features = [
  { icon: ClipboardList, title: 'Plan your expenses', text: 'Record expected expenses for each month of the year.' },
  { icon: ChartPie, title: 'Understand your spending', text: 'See total expenses, monthly averages, and months with higher expenses.' },
  { icon: Wallet, title: 'Estimate your income', text: 'Optionally add income to calculate the estimated amount remaining.' },
  { icon: Download, title: 'Save and share your plan', text: 'Export PDF or CSV for reference, sharing, and spreadsheet use.' },
]

export function About({ repositoryUrl }: { repositoryUrl: string | null }) {
  const { t } = useLanguage()
  return <article className="mx-auto max-w-[760px] space-y-8 text-sm leading-relaxed text-[#42564a]">
    <header className="text-center"><span className="mx-auto flex h-[60px] w-[60px] items-center justify-center rounded-2xl bg-[#e8f1ea] text-[#37614b]"><CalendarRange size={30} aria-hidden="true" /></span><h1 className="mt-4 text-3xl font-medium text-[#28513d]">{t('Annual Expense Planner')}</h1><p className="mt-2 text-[#516b5c]">{t('Prepare for your expenses throughout the year.')}</p></header>
    <section><h2 className="text-xl font-semibold text-[#28513d]">{t('Why was this tool created?')}</h2><p className="mt-3">{t('Beyond monthly expenses, many costs arise at different times of the year, such as Tet, school fees, travel, insurance, or special family occasions.')}</p><p className="mt-3">{t('This tool was created to meet a simple need: recording expected income and expenses to get a clearer picture of the year ahead and prepare a budget early.')}</p></section>
    <section><h2 className="text-xl font-semibold text-[#28513d]">{t('A simple example')}</h2><p className="mt-2">{t('Imagine you have the following expected income and expenses for the year:')}</p><div className="mt-4 space-y-4 rounded-xl border border-[#d4e4d8] bg-white p-4 sm:p-6"><ExampleTable title="Estimated income" items={income} totalLabel="Total income" optional /><ExampleTable title="Estimated expenses" items={expenses} totalLabel="Total expenses" /></div>
      <div className="mt-4"><AnnualPlanSummary expenses={exampleExpensePreview} income={exampleIncomePreview} footerNote="Based on the income and expenses in this illustrative example." /></div>
      <p className="mt-4">{t('By recording a few expected income and expense items, you can see your estimated annual budget, average monthly expenses, and prepare for periods with higher spending needs.')}</p><p className="mt-2 text-xs text-[#516b5c]">{t('These figures are illustrative only and do not represent a complete budget or recommended spending levels.')}</p></section>
    <section><h2 className="text-xl font-semibold text-[#28513d]">{t('What you can do')}</h2><ul className="mt-4 space-y-4">{features.map(({ icon: Icon, title, text }) => <li key={title} className="flex gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e8f1ea] text-[#37614b]"><Icon size={19} aria-hidden="true" /></span><div><h3 className="font-semibold text-[#28513d]">{t(title)}</h3><p>{t(text)}</p></div></li>)}</ul></section>
    <section className="rounded-xl border border-[#d4e4d8] bg-white p-4"><h2 className="flex items-center gap-2 text-xl font-semibold text-[#28513d]"><ShieldCheck size={20} aria-hidden="true" />{t('Your data belongs to you')}</h2><p className="mt-3">{t('No account is required. Your plan data is stored in the browser on your device.')}</p><p className="mt-3">{t('You can download a JSON backup to restore your plan or transfer it to another device. Back up regularly to avoid losing your data when clearing browser storage.')}</p></section>
    <section><h2 className="text-xl font-semibold text-[#28513d]">{t('About the project')}</h2><p className="mt-3">{t('This is a free, independently developed tool designed to simplify personal and family expense planning.')}</p><p className="mt-3">{t('Rather than building a complex financial management system, the tool focuses on recording, calculating, and visualizing expected income and expenses.')}</p>{repositoryUrl && <a className="mt-3 inline-flex min-h-11 items-center gap-2 text-[#37614b] underline-offset-2 hover:underline focus-visible:outline-2" href={repositoryUrl} target="_blank" rel="noopener noreferrer"><GitFork size={16} aria-hidden="true" />{t('View source code on GitHub')}</a>}</section>
    <section className="rounded-lg bg-[#edf1ec] p-4"><h2 className="flex items-center gap-2 font-semibold text-[#28513d]"><Info size={18} aria-hidden="true" />{t('A note on using this tool')}</h2><p className="mt-2">{t('This tool is designed to help you record and plan your finances, not to provide professional financial advice. Its calculations are estimates based on the data you enter and may differ from actual outcomes.')}</p></section>
    <div className="text-center"><Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#28513d] px-4 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28513d]">{t('Start planning')}<ArrowRight size={16} aria-hidden="true" /></Link></div>
  </article>
}

function ExampleTable({ title, items, totalLabel, optional = false }: { title: string; items: ExampleItem[]; totalLabel: string; optional?: boolean }) {
  const { t } = useLanguage()
  return <div><h3 className={`rounded-lg px-3 py-2 font-semibold ${optional ? 'bg-[#e8f1ea] text-[#28513d]' : 'bg-[#f6e9e6] text-[#925442]'}`}>{t(title)}</h3><table className="mt-2 w-full text-left"><thead><tr><th scope="col" className="py-2">{t(optional ? 'Income source' : 'Expense')}</th><th scope="col" className="py-2 text-right">{t('Annual total (VND)')}</th></tr></thead><tbody>{items.map(item => <tr key={item.name} className="border-t border-[#edf1eb]"><th scope="row" className="py-2 pr-2 font-medium">{t(item.name)}<span className="block text-xs font-normal text-[#516b5c]">{t(item.detail)}</span></th><td className="py-2 text-right tabular-nums">{formatVndNumber(itemTotal(item))}</td></tr>)}</tbody><tfoot><tr className="border-t border-[#d4e4d8] font-semibold"><th scope="row" className="py-2">{t(totalLabel)}</th><td className="py-2 text-right tabular-nums">{formatVndNumber(sum(items))}</td></tr></tfoot></table></div>
}
