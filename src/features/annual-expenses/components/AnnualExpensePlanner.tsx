'use client'

import { useEffect, useRef, useState } from 'react'
import { CalendarPlus, ChevronDown, Copy, Download, FileDown, FileSpreadsheet, FileUp, History, Plus, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react'
import { useLanguage } from '../../../components/LanguageProvider'
import { VndInput } from './VndInput'
import { AnnualExpenseChart, annualMonths as months } from './AnnualExpenseChart'
import { AnnualPlanSummary } from './AnnualPlanSummary'
import { AnnualExpenseAnalysis } from './AnnualExpenseAnalysis'
import { AnnualBackToTop } from './AnnualBackToTop'
import { AnnualExpenseResetDialog } from './AnnualExpenseResetDialog'
import { AnnualDeleteDialog } from './AnnualDeleteDialog'
import { AnnualIncomeEditor } from './AnnualIncomeEditor'
import { AnnualEditorHeader } from './AnnualEditorHeader'
import { annualEditorStyles } from './annual-editor-styles'
import { AnnualEntryColumnHeaders, annualEntryActions, annualEntryGrid, annualEntryShare } from './AnnualEntryLayout'
import { AnnualCopyPanel } from './AnnualCopyPanel'
import { previewAnnualExpenses, type AnnualExpenseDraft, type ExpenseDraft } from '../lib/model'
import { analyzeAnnualExpenses, analyzeAnnualIncome } from '../lib/analysis'
import { previewIncomePlan } from '../lib/income'
import { deriveMonthlyForecast } from '../lib/forecast'
import { ANNUAL_DRAFT_KEY, emptyAnnualDraft, loadAnnualDraft, saveAnnualDraft, type IncomeDraft, type StoredAnnualDraft } from '../lib/storage'
import { exportAnnualJson, importAnnualJson } from '../lib/json-backup'
import { exportAnnualCsv, importAnnualCsv, type CsvError, type CsvExpense } from '../lib/csv'
import { createAnnualReport } from '../lib/report'
import { isCopyPreviewCurrent, previewCopy, type CopyPolicy, type CopyPreview } from '../lib/copy-preview'
import { initialDeleteSelection, isDeletePreviewCurrent, type DeletePreview, type DeletePreviewInput } from '../lib/delete-preview'
import { captureDeletedEntries, restoreDeletedEntries, type DeletedEntries } from '../lib/delete-undo'
import { removeUnchangedCopies } from '../lib/copy-undo'
import { formatVndNumber } from '../lib/money'

const inputClass = 'mt-1 min-h-11 w-full min-w-0 rounded-lg border border-[#d5e0d4] bg-[#fafcf9] px-3 text-base text-[#1e3029] focus-visible:outline-2 focus-visible:outline-[#315d43]'
const buttonClass = 'min-h-11 rounded-lg border border-[#63896b] px-3 text-sm font-medium text-[#315d43] focus-visible:outline-2 focus-visible:outline-[#244638]'
const pdfButtonClass = 'inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#315d43] px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244638] disabled:opacity-50'
const money = (amount: number) => formatVndNumber(amount, true)
const detailMoney = (amount: number) => <>{formatVndNumber(amount)}<span className="md:sr-only"> VND</span></>
const monthColumns = 'md:grid-cols-[minmax(0,1.25fr)_repeat(3,minmax(0,1fr))]'
const monthExpenseColor = 'text-[#92513f]'
const monthIncomeColor = 'text-[#397557]'
const monthRemainingColor = (amount: number | null | undefined, partial: boolean) => amount === null || amount === undefined || partial || amount === 0 ? 'text-[#20352c]' : amount < 0 ? 'text-[#9a302b]' : 'text-[#416b55]'
type PendingUndo = { operation: 'delete'; kind: 'income'; entries: DeletedEntries<IncomeDraft> } | { operation: 'delete'; kind: 'expense'; entries: DeletedEntries<ExpenseDraft> } | { operation: 'copy'; kind: 'income'; copies: IncomeDraft[] } | { operation: 'copy'; kind: 'expense'; copies: ExpenseDraft[] }

export function AnnualExpensePlanner() {
  const { t, language } = useLanguage()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [draft, setDraft] = useState<AnnualExpenseDraft>({ title: '', expenses: [] })
  const [open, setOpen] = useState<number[]>([])
  const [invalidAmounts, setInvalidAmounts] = useState<Record<string, boolean>>({})
  const [includeEstimatedIncome, setIncludeEstimatedIncome] = useState(false)
  const [incomeItems, setIncomeItems] = useState<IncomeDraft[]>([])
  const [invalidIncomeAmounts, setInvalidIncomeAmounts] = useState<Record<string, boolean>>({})
  const [focusId, setFocusId] = useState<string | null>(null)
  const [focusMonth, setFocusMonth] = useState<number | null>(null)
  const [incomeFocus, setIncomeFocus] = useState<{ month: number; id: string | null } | null>(null)
  const [incomeEditorRevision, setIncomeEditorRevision] = useState(0)
  const [incomeCopyMessageRevision, setIncomeCopyMessageRevision] = useState(0)
  const [lastEditorMonth, setLastEditorMonth] = useState<number | null>(null)
  const [showMonthlyAverages, setShowMonthlyAverages] = useState(false)
  const [storageState, setStorageState] = useState<'loading' | 'ready' | 'blocked'>('loading')
  const [storageMessage, setStorageMessage] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'income' | 'expense'; id: string; month: number } | null>(null)
  const deleteLock = useRef(false)
  const [pendingUndo, setPendingUndo] = useState<PendingUndo | null>(null)
  const [undoMessage, setUndoMessage] = useState('')
  const undoLock = useRef(false)
  const [copySource, setCopySource] = useState<string | null>(null)
  const [incomeCopySource, setIncomeCopySource] = useState<string | null>(null)
  const [copyFocusId, setCopyFocusId] = useState<string | null>(null)
  const copyLock = useRef(false)
  const [copyMessage, setCopyMessage] = useState<{ count: number; conflicts: number; policy: CopyPolicy } | null>(null)
  const [pendingImport, setPendingImport] = useState<StoredAnnualDraft | null>(null)
  const [pendingCsv, setPendingCsv] = useState<CsvExpense[] | null>(null)
  const [csvErrors, setCsvErrors] = useState<CsvError[]>([])
  const [csvExcluded, setCsvExcluded] = useState(0)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [pdfMessage, setPdfMessage] = useState('')
  const pdfLock = useRef(false)
  const pdfNoticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [fileMessage, setFileMessage] = useState('')
  const readSequence = useRef(0)
  const manageMenu = useRef<HTMLDetailsElement>(null)
  const manageSummary = useRef<HTMLElement>(null)
  const resetTrigger = useRef<HTMLButtonElement>(null)
  const savedRaw = useRef<string | null>(null)
  const lastSaved = useRef('')
  const counter = useRef(0)
  const incomeCounter = useRef(0)
  useEffect(() => () => { if (pdfNoticeTimer.current !== null) clearTimeout(pdfNoticeTimer.current) }, [])
  useEffect(() => { if (!pendingUndo) return; const timer = setTimeout(() => setPendingUndo(null), 15000); return () => clearTimeout(timer) }, [pendingUndo])
  useEffect(() => { if (!undoMessage) return; const timer = setTimeout(() => setUndoMessage(''), 5000); return () => clearTimeout(timer) }, [undoMessage])
  useEffect(() => {
    function onKey(event: KeyboardEvent) { if (event.key === 'Escape' && manageMenu.current?.open) { manageMenu.current.open = false; manageSummary.current?.focus() } }
    function onPointer(event: PointerEvent) { if (manageMenu.current?.open && !manageMenu.current.contains(event.target as Node)) manageMenu.current.open = false }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer) }
  }, [])
  useEffect(() => { if (focusId && open.some(month => draft.expenses.some(row => row.id === focusId && row.month === month))) { const target = document.getElementById(`annual-name-${focusId}`); target?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); target?.focus({ preventScroll: true }); setFocusId(null) } }, [focusId, draft, open])
  useEffect(() => { if (copyFocusId && !copySource) { document.getElementById(`annual-expense-copy-${copyFocusId}`)?.focus(); setCopyFocusId(null) } }, [copyFocusId, copySource])
  useEffect(() => { if (incomeFocus && includeEstimatedIncome && open.includes(incomeFocus.month)) { const target = document.getElementById(incomeFocus.id === null ? `annual-add-income-${incomeFocus.month}` : `annual-income-name-${incomeFocus.id}`); if (target) { target.focus(); setIncomeFocus(null) } } }, [incomeFocus, includeEstimatedIncome, open, incomeItems])
  useEffect(() => { if (focusMonth !== null && open.includes(focusMonth)) { const target = document.getElementById(`annual-month-toggle-${focusMonth}`); target?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); target?.focus({ preventScroll: true }); setFocusMonth(null) } }, [focusMonth, open])
  useEffect(() => {
    try {
      const loaded = loadAnnualDraft(window.localStorage)
      if (!loaded.ok) { setStorageState('blocked'); setStorageMessage('Could not read the local plan. Existing data was not changed.'); return }
      savedRaw.current = loaded.raw
      lastSaved.current = JSON.stringify(loaded.value)
      setDraft(loaded.value.draft)
      setInvalidAmounts(loaded.value.invalidAmounts)
      setIncludeEstimatedIncome(loaded.value.includeEstimatedIncome)
      setIncomeItems(loaded.value.incomeItems)
      setInvalidIncomeAmounts(loaded.value.invalidIncomeAmounts)
      setStorageState('ready')
    } catch { setStorageState('blocked'); setStorageMessage('Could not read the local plan. Existing data was not changed.') }
  }, [])
  useEffect(() => {
    if (storageState !== 'ready') return
    const value: StoredAnnualDraft = { version: 2, draft, invalidAmounts, includeEstimatedIncome, incomeItems, invalidIncomeAmounts }
    if (JSON.stringify(value) === lastSaved.current) return
    try {
      const result = saveAnnualDraft(window.localStorage, value, savedRaw.current)
      if (!result.ok) { setStorageMessage(result.reason === 'changed' ? 'The local plan changed in another tab. Reload before saving; existing data was not changed.' : 'Could not save the local plan. Storage may be unavailable or full.'); return }
      savedRaw.current = result.raw
      lastSaved.current = result.raw
      setStorageMessage('Saved locally on this browser.')
    } catch { setStorageMessage('Could not save the local plan. Storage may be unavailable or full.') }
  }, [draft, invalidAmounts, includeEstimatedIncome, incomeItems, invalidIncomeAmounts, storageState])

  // Preserve malformed input in the editor while preventing transient invalid input from contributing to totals.
  const preview = previewAnnualExpenses({ ...draft, expenses: draft.expenses.map(row => invalidAmounts[row.id] ? { ...row, amount: '-' } : row) })
  const totals = preview.totals
  const analysis = analyzeAnnualExpenses(preview)
  const incomePreview = includeEstimatedIncome ? previewIncomePlan(draft, preview, incomeItems, invalidIncomeAmounts) : null
  const hasExpenses = preview.rows.some(row => row.status === 'complete')
  const hasIncome = !!incomePreview?.rows.some(row => row.status === 'complete')
  const hasVisibleData = hasExpenses || hasIncome
  const showDashboard = hasVisibleData || preview.state === 'unavailable' || incomePreview?.state === 'unavailable'
  const canExportPdf = preview.canExport && hasVisibleData && storageState !== 'loading'
  const canExportCsv = hasExpenses && storageState !== 'loading'
  const incomeAnalysis = incomePreview ? analyzeAnnualIncome(incomeItems, incomePreview) : null
  const incomeCopyState = useRef({ incomeItems, invalidIncomeAmounts, incomePreview, includeEstimatedIncome })
  incomeCopyState.current = { incomeItems, invalidIncomeAmounts, incomePreview, includeEstimatedIncome }
  const expenseCopyState = useRef({ draft, invalidAmounts, preview, copySource })
  expenseCopyState.current = { draft, invalidAmounts, preview, copySource }
  const storageError = storageMessage && storageMessage !== 'Saved locally on this browser.'
  const draftIsSaved = JSON.stringify({ version: 2, draft, invalidAmounts, includeEstimatedIncome, incomeItems, invalidIncomeAmounts }) === lastSaved.current
  const storageStatus = storageState === 'loading' ? 'Loading local plan' : storageError || storageState === 'blocked' ? 'Changes not saved' : !draftIsSaved ? 'Saving…' : savedRaw.current === null ? 'Not saved yet' : 'Saved on this device'
  function update(id: string, change: Partial<ExpenseDraft>) { setDraft(current => ({ ...current, expenses: current.expenses.map(row => row.id === id ? { ...row, ...change } : row) })) }
  function addIncome(month: number) {
    let id: string
    do { id = `annual-income-${++incomeCounter.current}` } while (incomeItems.some(row => row.id === id))
    setIncomeItems(current => [...current, { id, month, name: '', amount: '' }])
    setLastEditorMonth(month)
    setIncomeFocus({ month, id })
  }
  function copyIncome(id: string, expected: CopyPreview, selected: number[], policy: CopyPolicy): boolean {
    const current = incomeCopyState.current
    const source = current.incomeItems.find(row => row.id === id)
    if (!current.includeEstimatedIncome || !source) return false
    const input = { kind: 'income' as const, source, rows: current.incomeItems, sourceStatus: current.incomePreview?.rows.find(row => row.id === id)?.status ?? 'invalid' as const, invalidAmounts: current.invalidIncomeAmounts, selected, policy }
    if (!isCopyPreviewCurrent(expected, input)) return false
    const verified = previewCopy(input)
    if (!verified.validSource || !verified.copyCount) return false
    const ids = new Set(current.incomeItems.map(row => row.id))
    const copies = verified.effectiveMonths.map(month => {
      let nextId: string
      do { nextId = `annual-income-${++incomeCounter.current}` } while (ids.has(nextId))
      ids.add(nextId)
      return { ...source, id: nextId, month }
    })
    incomeCopyState.current = { ...current, incomeItems: [...current.incomeItems, ...copies] }
    setPendingUndo({ operation: 'copy', kind: 'income', copies: copies.map(row => ({ ...row })) })
    undoLock.current = false
    setUndoMessage('')
    setIncomeItems(currentRows => [...currentRows, ...copies])
    return true
  }
  function openDelete(kind: 'income' | 'expense', id: string) {
    const row = (kind === 'income' ? incomeItems : draft.expenses).find(item => item.id === id)
    if (row) { setCopySource(null); setIncomeCopySource(null); deleteLock.current = false; setDeleteTarget({ kind, id, month: row.month }) }
  }
  function confirmDelete(expected: DeletePreview): boolean {
    if (!deleteTarget || deleteLock.current || storageState !== 'ready') return false
    const selectedIds = expected.selectedIds
    const input: DeletePreviewInput = deleteTarget.kind === 'income'
      ? { kind: 'income', sourceId: deleteTarget.id, rows: incomeCopyState.current.incomeItems, invalidAmounts: incomeCopyState.current.invalidIncomeAmounts, selectedIds }
      : { kind: 'expense', sourceId: deleteTarget.id, rows: expenseCopyState.current.draft.expenses, invalidAmounts: expenseCopyState.current.invalidAmounts, selectedIds }
    if (!selectedIds.length || !isDeletePreviewCurrent(expected, input)) return false
    try {
      if (window.localStorage.getItem(ANNUAL_DRAFT_KEY) !== savedRaw.current) {
        setStorageMessage('The local plan changed in another tab. Reload before saving; existing data was not changed.')
        return false
      }
    } catch { setStorageMessage('Could not read the local plan. Existing data was not changed.'); return false }
    deleteLock.current = true
    const ids = new Set(selectedIds)
    if (deleteTarget.kind === 'income') {
      setPendingUndo({ operation: 'delete', kind: 'income', entries: captureDeletedEntries(incomeCopyState.current.incomeItems, incomeCopyState.current.invalidIncomeAmounts, ids) })
      setIncomeItems(current => current.filter(row => !ids.has(row.id)))
      setInvalidIncomeAmounts(current => Object.fromEntries(Object.entries(current).filter(([id]) => !ids.has(id))))
    } else {
      setPendingUndo({ operation: 'delete', kind: 'expense', entries: captureDeletedEntries(expenseCopyState.current.draft.expenses, expenseCopyState.current.invalidAmounts, ids) })
      setDraft(current => ({ ...current, expenses: current.expenses.filter(row => !ids.has(row.id)) }))
      setInvalidAmounts(current => Object.fromEntries(Object.entries(current).filter(([id]) => !ids.has(id))))
      if (copySource && ids.has(copySource)) setCopySource(null)
    }
    undoLock.current = false
    setUndoMessage('')
    setDeleteTarget(null)
    return true
  }
  function undoOperation() {
    if (!pendingUndo || undoLock.current || storageState !== 'ready') return
    undoLock.current = true
    try {
      if (window.localStorage.getItem(ANNUAL_DRAFT_KEY) !== savedRaw.current) {
        setPendingUndo(null)
        setUndoMessage('Could not undo because the saved plan changed. Reload the plan.')
        return
      }
      if (pendingUndo.operation === 'copy') {
        if (pendingUndo.kind === 'income') {
          const remaining = removeUnchangedCopies(incomeCopyState.current.incomeItems, incomeCopyState.current.invalidIncomeAmounts, pendingUndo.copies)
          if (!remaining) { setPendingUndo(null); setUndoMessage('Could not undo because copied entries changed.'); return }
          const ids = new Set(pendingUndo.copies.map(row => row.id))
          setIncomeItems(remaining)
          setInvalidIncomeAmounts(current => Object.fromEntries(Object.entries(current).filter(([id]) => !ids.has(id))))
          setIncomeCopyMessageRevision(current => current + 1)
        } else {
          const remaining = removeUnchangedCopies(expenseCopyState.current.draft.expenses, expenseCopyState.current.invalidAmounts, pendingUndo.copies)
          if (!remaining) { setPendingUndo(null); setUndoMessage('Could not undo because copied entries changed.'); return }
          const ids = new Set(pendingUndo.copies.map(row => row.id))
          setDraft(current => ({ ...current, expenses: remaining }))
          setInvalidAmounts(current => Object.fromEntries(Object.entries(current).filter(([id]) => !ids.has(id))))
          setCopyMessage(null)
        }
        setPendingUndo(null)
        setUndoMessage('Copied entries removed.')
        return
      }
      if (pendingUndo.kind === 'income') {
        const restored = restoreDeletedEntries(incomeCopyState.current.incomeItems, incomeCopyState.current.invalidIncomeAmounts, pendingUndo.entries)
        if (!restored) { setPendingUndo(null); setUndoMessage('Could not undo because an entry ID is already in use.'); return }
        setIncomeItems(restored.rows)
        setInvalidIncomeAmounts(restored.invalidAmounts)
      } else {
        const restored = restoreDeletedEntries(expenseCopyState.current.draft.expenses, expenseCopyState.current.invalidAmounts, pendingUndo.entries)
        if (!restored) { setPendingUndo(null); setUndoMessage('Could not undo because an entry ID is already in use.'); return }
        setDraft(current => ({ ...current, expenses: restored.rows }))
        setInvalidAmounts(restored.invalidAmounts)
      }
      setPendingUndo(null)
      setUndoMessage('Deleted entries restored.')
    } catch { setPendingUndo(null); setUndoMessage('Could not undo because the saved plan is unavailable.') }
  }
  function add(month: number) {
    setLastEditorMonth(month)
    let id: string
    do { id = `annual-expense-${++counter.current}` } while (draft.expenses.some(row => row.id === id))
    setDraft(current => ({ ...current, expenses: [...current.expenses, { id, month, name: '', amount: '', notes: '' }] }))
    setOpen(current => current.includes(month) ? current : [...current, month])
    setFocusId(id)
  }
  function addFirstExpense() {
    setLastEditorMonth(1)
    const unfinished = draft.expenses.find((row, index) => row.month === 1 && preview.rows[index]?.status !== 'complete')
    if (!unfinished) { add(1); return }
    setOpen(current => current.includes(1) ? current : [...current, 1])
    setFocusId(unfinished.id)
  }
  function loadExamplePlan() {
    if (storageState !== 'ready' || draft.title !== '' || draft.expenses.length || includeEstimatedIncome || incomeItems.length) return
    const value: StoredAnnualDraft = { version: 2, draft: { title: t('Example plan'), expenses: [
      { id: 'example-1', month: 1, name: t('Example: Food'), amount: '5000000', notes: '' },
      { id: 'example-2', month: 2, name: t('Example: Holiday'), amount: '10000000', notes: '' },
      { id: 'example-3', month: 7, name: t('Example: Travel'), amount: '7000000', notes: '' },
    ] }, invalidAmounts: {}, includeEstimatedIncome, incomeItems, invalidIncomeAmounts }
    try {
      const result = saveAnnualDraft(window.localStorage, value, savedRaw.current)
      if (!result.ok) { setStorageMessage(result.reason === 'changed' ? 'The local plan changed in another tab. Reload before saving; existing data was not changed.' : 'Could not save the local plan. Storage may be unavailable or full.'); return }
      savedRaw.current = result.raw
      lastSaved.current = result.raw
      setPendingUndo(null)
      setUndoMessage('')
      setDraft(value.draft)
      setInvalidAmounts(value.invalidAmounts)
      setStorageMessage('Saved locally on this browser.')
    } catch { setStorageMessage('Could not save the local plan. Storage may be unavailable or full.') }
  }
  function copyExpense(id: string, expected: CopyPreview, selected: number[], policy: CopyPolicy): boolean {
    const current = expenseCopyState.current
    const source = current.draft.expenses.find(row => row.id === id)
    if (copyLock.current || current.copySource !== id || !source) return false
    const input = { kind: 'expense' as const, source, rows: current.draft.expenses, sourceStatus: current.preview.rows.find(row => row.id === id)?.status ?? 'invalid' as const, invalidAmounts: current.invalidAmounts, selected, policy }
    if (!isCopyPreviewCurrent(expected, input)) return false
    const verified = previewCopy(input)
    if (!verified.validSource || !verified.copyCount) return false
    copyLock.current = true
    const ids = new Set(current.draft.expenses.map(row => row.id))
    const copies = verified.effectiveMonths.map(month => {
      let id: string
      do { id = `annual-expense-${++counter.current}` } while (ids.has(id))
      ids.add(id)
      return { ...source, id, month }
    })
    setPendingUndo({ operation: 'copy', kind: 'expense', copies: copies.map(row => ({ ...row })) })
    undoLock.current = false
    setUndoMessage('')
    expenseCopyState.current = { ...current, draft: { ...current.draft, expenses: [...current.draft.expenses, ...copies] } }
    setDraft(value => ({ ...value, expenses: [...value.expenses, ...copies] }))
    setCopySource(null)
    setCopyFocusId(id)
    setCopyMessage({ count: copies.length, conflicts: verified.conflicts.length, policy })
    return true
  }
  function exportJson() {
    try {
      const blob = new Blob([exportAnnualJson({ version: 2, draft, invalidAmounts, includeEstimatedIncome, incomeItems, invalidIncomeAmounts })], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      try {
        const link = document.createElement('a')
        link.href = url
        link.download = 'annual-expense-plan.json'
        link.click()
      } finally { URL.revokeObjectURL(url) }
      setFileMessage('JSON backup download started.')
    } catch { setFileMessage('Could not create the JSON backup.') }
  }
  async function exportPdf() {
    if (!canExportPdf) return
    const report = createAnnualReport(draft, preview, language, new Date(), includeEstimatedIncome && incomePreview ? { items: incomeItems, preview: incomePreview } : undefined)
    if (!report || pdfLock.current) return
    pdfLock.current = true
    if (pdfNoticeTimer.current !== null) { clearTimeout(pdfNoticeTimer.current); pdfNoticeTimer.current = null }
    setExportingPdf(true)
    setPdfMessage('Preparing PDF…')
    try { const { exportAnnualPdf } = await import('../lib/export-pdf'); await exportAnnualPdf(report, { showMonthlyAverages }); setPdfMessage('PDF download started.'); pdfNoticeTimer.current = setTimeout(() => { setPdfMessage(''); pdfNoticeTimer.current = null }, 4000) }
    catch { setPdfMessage('Could not create the PDF. Please try again.') }
    finally { pdfLock.current = false; setExportingPdf(false) }
  }
  function downloadCsv(template: boolean) {
    if (!template && !canExportCsv) return
    try {
      const blob = new Blob([exportAnnualCsv(template ? [] : preview.expenses)], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      try { const link = document.createElement('a'); link.href = url; link.download = template ? 'annual-expense-template.csv' : 'annual-expenses.csv'; link.click() } finally { URL.revokeObjectURL(url) }
      setCsvExcluded(template ? 0 : preview.excluded.incomplete + preview.excluded.invalid)
      setFileMessage(template ? 'CSV template download started.' : 'CSV export download started.')
    } catch { setFileMessage('Could not create the CSV file.'); setCsvExcluded(0) }
  }
  function readCsv(file: File) {
    const sequence = ++readSequence.current
    setPendingImport(null)
    setPendingCsv(null)
    setCsvErrors([])
    setCsvExcluded(0)
    setFileMessage('')
    const reader = new FileReader()
    reader.onload = () => {
      if (sequence !== readSequence.current) return
      const result = typeof reader.result === 'string' ? importAnnualCsv(reader.result) : { ok: false as const, errors: [{ line: 1, message: 'Could not read the CSV file.' }] }
      if (!result.ok) { setCsvErrors(result.errors); return }
      setPendingCsv(result.expenses)
    }
    reader.onerror = () => { if (sequence === readSequence.current) setFileMessage('Could not read the CSV file.') }
    reader.readAsText(file, 'utf-8')
  }
  function applyCsv() {
    if (!pendingCsv || storageState !== 'ready') return
    const value: StoredAnnualDraft = { version: 2, draft: { title: draft.title, expenses: pendingCsv.map((row, index) => ({ ...row, amount: String(row.amount), id: `annual-expense-${index + 1}` })) }, invalidAmounts: {}, includeEstimatedIncome, incomeItems, invalidIncomeAmounts }
    try {
      const result = saveAnnualDraft(window.localStorage, value, savedRaw.current)
      if (!result.ok) { setStorageMessage(result.reason === 'changed' ? 'The local plan changed in another tab. Reload before saving; existing data was not changed.' : 'Could not save the local plan. Storage may be unavailable or full.'); return }
      savedRaw.current = result.raw
      lastSaved.current = result.raw
      setPendingUndo(null)
      setUndoMessage('')
      setDraft(value.draft)
      setInvalidAmounts(value.invalidAmounts)
      setOpen([])
      setCopySource(null)
      setIncomeCopySource(null)
      setPendingCsv(null)
      setConfirmReset(false)
      setStorageMessage('Saved locally on this browser.')
      setFileMessage('CSV expenses imported.')
    } catch { setStorageMessage('Could not save the local plan. Storage may be unavailable or full.') }
  }
  function readJson(file: File) {
    const sequence = ++readSequence.current
    setPendingImport(null)
    setPendingCsv(null)
    setCsvErrors([])
    setCsvExcluded(0)
    setFileMessage('')
    const reader = new FileReader()
    reader.onload = () => {
      if (sequence !== readSequence.current) return
      const result = typeof reader.result === 'string' ? importAnnualJson(reader.result) : { ok: false as const }
      if (!result.ok) { setFileMessage('Invalid or unsupported JSON backup. The current plan was not changed.'); return }
      setPendingImport(result.value)
    }
    reader.onerror = () => { if (sequence === readSequence.current) setFileMessage('Could not read the JSON backup. The current plan was not changed.') }
    reader.readAsText(file, 'utf-8')
  }
  function applyImport() {
    if (!pendingImport || storageState !== 'ready') return
    try {
      const result = saveAnnualDraft(window.localStorage, pendingImport, savedRaw.current)
      if (!result.ok) { setStorageMessage(result.reason === 'changed' ? 'The local plan changed in another tab. Reload before saving; existing data was not changed.' : 'Could not save the local plan. Storage may be unavailable or full.'); return }
      savedRaw.current = result.raw
      lastSaved.current = result.raw
      setPendingUndo(null)
      setUndoMessage('')
      setDraft(pendingImport.draft)
      setInvalidAmounts(pendingImport.invalidAmounts)
      setIncludeEstimatedIncome(pendingImport.includeEstimatedIncome)
      setIncomeItems(pendingImport.incomeItems)
      setInvalidIncomeAmounts(pendingImport.invalidIncomeAmounts)
      setIncomeEditorRevision(current => current + 1)
      setOpen([])
      setCopySource(null)
      setIncomeCopySource(null)
      setPendingImport(null)
      setConfirmReset(false)
      setStorageMessage('Saved locally on this browser.')
      setFileMessage('JSON backup restored.')
    } catch { setStorageMessage('Could not save the local plan. Storage may be unavailable or full.') }
  }
  function reset() {
    if (storageState !== 'ready') return
    const value = emptyAnnualDraft()
    try {
      const result = saveAnnualDraft(window.localStorage, value, savedRaw.current)
      if (!result.ok) { setStorageMessage(result.reason === 'changed' ? 'The local plan changed in another tab. Reload before saving; existing data was not changed.' : 'Could not save the local plan. Storage may be unavailable or full.'); return }
      savedRaw.current = result.raw
      lastSaved.current = result.raw
      setPendingUndo(null)
      setUndoMessage('')
      setDraft(value.draft)
      setInvalidAmounts(value.invalidAmounts)
      setIncludeEstimatedIncome(value.includeEstimatedIncome)
      setIncomeItems(value.incomeItems)
      setInvalidIncomeAmounts(value.invalidIncomeAmounts)
      setOpen([])
      setCopySource(null)
      setIncomeCopySource(null)
      setConfirmReset(false)
      setStorageMessage('Saved locally on this browser.')
    } catch { setStorageMessage('Could not save the local plan. Storage may be unavailable or full.') }
  }

  const deleteInput: DeletePreviewInput | null = deleteTarget ? deleteTarget.kind === 'income' ? { kind: 'income', sourceId: deleteTarget.id, rows: incomeItems, invalidAmounts: invalidIncomeAmounts, selectedIds: initialDeleteSelection(deleteTarget.id) } : { kind: 'expense', sourceId: deleteTarget.id, rows: draft.expenses, invalidAmounts, selectedIds: initialDeleteSelection(deleteTarget.id) } : null
  return <div className="mt-5 space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 ref={headingRef} tabIndex={-1} className="text-3xl font-medium tracking-tight">{t('Annual expense planner')}</h1><p className="mt-2 text-sm text-[#687970]">{t('Estimate your income and expenses to prepare for the year.')}</p><AnnualBackToTop headingRef={headingRef} /></div>
      <div className="flex flex-wrap items-start gap-2"><button type="button" className={pdfButtonClass} disabled={!canExportPdf || exportingPdf} aria-describedby={!canExportPdf ? 'annual-pdf-reason' : undefined} onClick={exportPdf}><Download aria-hidden="true" size={16} />{t(exportingPdf ? 'Preparing PDF…' : 'Export PDF')}</button>
      <details ref={manageMenu} className="relative"><summary ref={manageSummary} className={`${buttonClass} flex cursor-pointer list-none items-center gap-2`}>{t('Manage plan')} <span aria-hidden="true">▾</span></summary><div aria-label={t('Manage plan actions')} className="absolute right-0 z-20 mt-2 w-[280px] max-w-[calc(100vw-3rem)] rounded-xl border border-[#dce7d8] bg-white p-2 shadow-lg"><p className="px-3 py-2 text-xs font-semibold text-[#526f60]">{t('Backup & restore')}</p><button type="button" className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-[#f5f8f3]" onClick={exportJson}><Download size={16} aria-hidden="true" className="shrink-0 text-[#516b5c]" />{t('Download backup (JSON)')}</button><label className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm hover:bg-[#f5f8f3] focus-within:outline-2 ${storageState !== 'ready' ? 'opacity-50' : ''}`}><History size={16} aria-hidden="true" className="shrink-0 text-[#516b5c]" />{t('Restore from backup')}<input className="sr-only" type="file" accept=".json,application/json" disabled={storageState !== 'ready'} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) readJson(file) }} /></label><p className="border-t border-[#e1e9df] px-3 py-2 text-xs font-semibold text-[#526f60]">{t('Spreadsheet')}</p><button type="button" className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-[#f5f8f3]" onClick={() => downloadCsv(true)}><FileSpreadsheet size={16} aria-hidden="true" className="shrink-0 text-[#516b5c]" />{t('Download CSV template')}</button><button type="button" className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-[#f5f8f3]" disabled={!canExportCsv} aria-describedby={!canExportCsv ? 'annual-csv-reason' : undefined} onClick={() => downloadCsv(false)}><FileDown size={16} aria-hidden="true" className="shrink-0 text-[#516b5c]" />{t('Export CSV')}</button>{!canExportCsv && <p id="annual-csv-reason" className="px-3 text-xs text-[#52665b]">{t('Add a complete expense before exporting CSV.')}</p>}<label className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm hover:bg-[#f5f8f3] focus-within:outline-2 ${storageState !== 'ready' ? 'opacity-50' : ''}`}><FileUp size={16} aria-hidden="true" className="shrink-0 text-[#516b5c]" />{t('Import CSV')}<input className="sr-only" type="file" accept=".csv,text/csv" disabled={storageState !== 'ready'} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) readCsv(file) }} /></label><div className="border-t border-[#e1e9df] pt-1"><button ref={resetTrigger} type="button" className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-[#9a302b] hover:bg-[#fcedeb] disabled:opacity-50" disabled={storageState !== 'ready'} onClick={() => { setFileMessage(''); setConfirmReset(true); if (manageMenu.current) manageMenu.current.open = false }}><RotateCcw size={16} aria-hidden="true" className="shrink-0" />{t('Reset plan')}</button></div></div></details>
      </div>
    </div>
    {!canExportPdf && <p id="annual-pdf-reason" className="text-sm text-[#52665b]">{t(preview.state === 'unavailable' ? 'Resolve the annual total before exporting PDF.' : !preview.canExport ? 'Complete all expenses before exporting PDF.' : 'Add a complete expense or income entry before exporting a PDF.')}</p>}
    <div role="status" aria-atomic="true" className="pointer-events-none fixed bottom-4 left-4 z-40 max-w-[min(20rem,calc(100vw-2rem))]">{pdfMessage && <p className="rounded-xl bg-[#20352c] px-4 py-3 text-sm text-white shadow-lg">{t(pdfMessage)}</p>}</div>
    <div className="space-y-3"><div className="w-full"><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><label htmlFor="annual-plan-title" className="text-sm font-medium text-[#526f60]">{t('Plan title')}</label><p role="status" aria-describedby="annual-local-help" className="text-sm text-[#526f60]">{t(storageStatus)}</p></div><input id="annual-plan-title" className={inputClass} value={draft.title} placeholder={t('e.g. Family Expense Plan 2027')} onChange={event => setDraft(current => ({ ...current, title: event.target.value }))} /></div>
    <details className="group w-full rounded-lg border border-[#d4e4d8] bg-[#e8f1ea] text-[#385544]"><summary className="flex cursor-pointer list-none items-start gap-3 rounded-lg p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28513d] [&::-webkit-details-marker]:hidden"><ShieldCheck aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-[#37614b]" /><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-[#28513d]">{t('Your data is stored on this device')}</span><span className="mt-1 block text-[13px] text-[#516b5c]">{t('Back up your plan to avoid losing your data.')}</span></span><ChevronDown aria-hidden="true" size={16} className="mt-1 shrink-0 text-[#37614b] transition-transform group-open:rotate-180" /></summary><div className="mx-3 border-t border-[#c8dace] py-3 text-[13px] leading-relaxed"><p>{t('Your plan is stored only in your current browser. Clearing browser data or switching browsers, devices, or website addresses may make your plan unavailable.')}</p><p className="mt-2">{t('A JSON backup lets you restore your entire plan. PDF and CSV files are for sharing or spreadsheet use and are not complete backups.')}</p></div></details></div>
    <div><label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#20352c]"><input type="checkbox" className="h-4 w-4 accent-[#315d43]" checked={includeEstimatedIncome} disabled={storageState !== 'ready'} onChange={event => { setIncludeEstimatedIncome(event.target.checked); if (!event.target.checked) setIncomeCopySource(null) }} />{t('Include estimated income')}</label><p className="text-sm text-[#52665b]">{t('Estimate how much you may have left after your planned expenses.')}</p>{includeEstimatedIncome && <p className="mt-1 text-sm text-[#52665b]">{t('Use income expected after taxes and deductions; for business income, use the amount available after relevant business costs.')}</p>}</div>
    {deleteTarget && deleteInput && <AnnualDeleteDialog input={deleteInput} error={storageError ? storageMessage : ''} onConfirm={confirmDelete} onClose={() => setDeleteTarget(null)} onRestoreFocus={() => { const prefix = deleteTarget.kind === 'income' ? 'annual-income-name-' : 'annual-name-'; const target = document.getElementById(`annual-${deleteTarget.kind}-remove-${deleteTarget.id}`) ?? document.getElementById(`annual-month-${deleteTarget.month}`)?.querySelector<HTMLElement>(`input[id^="${prefix}"]`) ?? (deleteTarget.kind === 'income' ? document.getElementById(`annual-add-income-${deleteTarget.month}`) : null) ?? document.getElementById(`annual-month-toggle-${deleteTarget.month}`); target?.focus({ preventScroll: true }) }} />}
    <div role="status" aria-atomic="true" className="pointer-events-none fixed bottom-20 left-4 z-40 max-w-[min(22rem,calc(100vw-2rem))]">{pendingUndo ? <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl bg-[#20352c] px-4 py-3 text-sm text-white shadow-lg"><span>{pendingUndo.operation === 'delete' ? t(pendingUndo.entries.removed.length === 1 ? '{count} entry deleted.' : '{count} entries deleted.').replace('{count}', String(pendingUndo.entries.removed.length)) : t(pendingUndo.kind === 'income' ? pendingUndo.copies.length === 1 ? 'Copied {count} income entry.' : 'Copied {count} income entries.' : pendingUndo.copies.length === 1 ? 'Copied {count} expense entry.' : 'Copied {count} expense entries.').replace('{count}', String(pendingUndo.copies.length))}</span><button type="button" onClick={undoOperation} className="min-h-11 rounded-lg px-2 font-semibold underline focus-visible:outline-2 focus-visible:outline-white">{t('Undo')}</button></div> : undoMessage && <p className="rounded-xl bg-[#20352c] px-4 py-3 text-sm text-white shadow-lg">{t(undoMessage)}</p>}</div>
    {confirmReset && <AnnualExpenseResetDialog hasIncome={incomeItems.length > 0} title={draft.title} count={draft.expenses.length} total={totals ? money(totals.annual) : '—'} partial={preview.state === 'partial'} error={storageMessage === 'Saved locally on this browser.' ? '' : storageMessage} backupMessage={fileMessage} onBackup={exportJson} onReset={reset} onClose={() => setConfirmReset(false)} onRestoreFocus={() => { if (manageMenu.current) manageMenu.current.open = true; resetTrigger.current?.focus() }} />}
    {fileMessage && <p role="status" className="text-sm text-[#526f60]">{t(fileMessage)}</p>}
    {csvExcluded > 0 && <p className="text-sm text-[#84500d]">{t('Incomplete or invalid expenses excluded from CSV')}: {csvExcluded}</p>}
    {csvErrors.length > 0 && <div role="alert" className="rounded-xl bg-[#fcedeb] p-4 text-sm text-[#9a302b]"><p>{t('CSV import failed. The current plan was not changed.')}</p><ul className="mt-2 list-inside list-disc">{csvErrors.map((error, index) => <li key={index}>{t('Line')} {error.line}: {t(error.message)}</li>)}</ul></div>}
    {pendingCsv && <div className="rounded-xl border border-[#e5c9a0] bg-[#fff8ee] p-4"><p className="text-sm">{t('Replace all expenses with this CSV? The plan title will stay unchanged.')}</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" className={buttonClass} onClick={applyCsv}>{t('Confirm CSV import')}</button><button type="button" className={buttonClass} onClick={() => { readSequence.current++; setPendingCsv(null) }}>{t('Cancel import')}</button></div></div>}
    {pendingImport && <div className="rounded-xl border border-[#e5c9a0] bg-[#fff8ee] p-4"><p className="text-sm">{t(incomeItems.length || pendingImport.incomeItems.length || includeEstimatedIncome || pendingImport.includeEstimatedIncome ? 'Replace the current plan, including income, with this JSON backup?' : 'Replace the current title and expenses with this JSON backup?')}</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" className={buttonClass} onClick={applyImport}>{t('Confirm import')}</button><button type="button" className={buttonClass} onClick={() => { readSequence.current++; setPendingImport(null) }}>{t('Cancel import')}</button></div></div>}
    <p id="annual-local-help" className="sr-only">{t('Your plan stays in this browser and is not synced across devices.')}</p>
    {storageMessage && storageMessage !== 'Saved locally on this browser.' && <p role="alert" className="text-sm text-[#9a302b]">{t(storageMessage)}</p>}
    {preview.state === 'partial' && <p role="status" className="rounded-lg bg-[#fff3e3] p-3 text-sm text-[#84500d]">{t('Preview totals exclude incomplete or invalid expenses.').replace(/\.$/, '')}: {preview.excluded.incomplete + preview.excluded.invalid}</p>}
    {preview.state === 'unavailable' && <p role="alert" className="rounded-lg bg-[#fcedeb] p-3 text-sm text-[#9a302b]">{t('Annual expenses exceed the supported VND range.')}</p>}
    <AnnualPlanSummary expenses={preview} income={incomePreview} />
    {!showDashboard ? <section aria-labelledby="annual-start-heading" className="rounded-2xl border border-[#dce7d8] bg-white p-4 text-center sm:p-6"><CalendarPlus aria-hidden="true" className="mx-auto text-[#315d43]" size={28} /><h2 id="annual-start-heading" className="mt-3 text-xl font-semibold">{t('Start your plan')}</h2><p className="mt-2 text-sm text-[#526f60]">{t(includeEstimatedIncome ? 'Add expected expenses and income to plan for the year.' : 'Add your expected expenses to see how much to prepare for the year.')}</p><div className="mt-4 flex flex-wrap justify-center gap-2"><button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#315d43] px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244638]" onClick={addFirstExpense}><Plus aria-hidden="true" size={16} />{t('Add your first expense')}</button>{storageState === 'ready' && draft.title === '' && draft.expenses.length === 0 && !includeEstimatedIncome && incomeItems.length === 0 && <button type="button" className={buttonClass} onClick={loadExamplePlan}>{t('Try a sample plan')}</button>}</div></section> : <AnnualExpenseChart preview={preview} forecast={incomePreview ? deriveMonthlyForecast(draft, preview, { preview: incomePreview, items: incomeItems }) : undefined} onSelectMonth={month => { setLastEditorMonth(month); setOpen(current => current.includes(month) ? current : [...current, month]); setFocusMonth(month) }} />}
    {showDashboard && <AnnualExpenseAnalysis analysis={analysis} incomePreview={incomePreview} incomeAnalysis={incomeAnalysis} lastEditorMonth={lastEditorMonth} showMonthlyAverages={showMonthlyAverages} onShowMonthlyAveragesChange={setShowMonthlyAverages} />}
    <section aria-labelledby="annual-expenses-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="annual-expenses-heading" className="text-xl font-semibold">{t(includeEstimatedIncome ? 'Monthly plan details' : 'Expense details')}</h2><div className="flex flex-wrap gap-2"><button type="button" className={buttonClass} onClick={() => setOpen(months.map((_, index) => index + 1))}>{t('Expand all')}</button><button type="button" className={buttonClass} onClick={() => setOpen([])}>{t('Collapse all')}</button></div></div>
      <p className="text-xs text-[#52665b]">{t('All amounts in VND')}</p>
      <p id="annual-share-help" className="sr-only">{t('Share is the expense amount divided by the total valid expenses for that month.')}</p>
      <p id="annual-income-share-help" className="sr-only">{t('Share is the income amount divided by the total valid income for that month.')}</p>
      {copyMessage && <p role="status" className="text-sm text-[#315d43]">{t('Expense copied to')} {copyMessage.count} {t(copyMessage.count === 1 ? 'month' : 'months')}.{copyMessage.conflicts > 0 && <> {t(copyMessage.policy === 'skip' ? copyMessage.conflicts === 1 ? 'Skipped {count} duplicate month.' : 'Skipped {count} duplicate months.' : copyMessage.conflicts === 1 ? 'Included {count} duplicate month.' : 'Included {count} duplicate months.').replace('{count}', String(copyMessage.conflicts))}</>}</p>}
      {includeEstimatedIncome && <div aria-hidden="true" className={`hidden ${monthColumns} gap-2 px-4 text-xs font-medium text-[#52665b] md:grid`}><span>{t('Month')}</span><span className="text-right">{t('Income')}</span><span className="text-right">{t('Expenses')}</span><span className="text-right">{t('Remaining')}</span></div>}
      {months.map((month, index) => {
        const monthNumber = index + 1
        const rows = draft.expenses.filter(row => row.month === monthNumber)
        const expanded = open.includes(monthNumber)
        const monthPlan = incomePreview?.totals?.months[index]
        const incomeCount = incomeItems.filter(row => row.month === monthNumber).length
        return <section key={month} className="min-w-0 rounded-xl border border-[#dfe5dd] bg-white" aria-label={t(month)}>
          <button id={`annual-month-toggle-${monthNumber}`} type="button" className={`grid w-full min-w-0 items-center gap-2 rounded-t-xl px-4 py-3 text-left text-[#20352c] focus-visible:outline-2 focus-visible:outline-[#244638] ${includeEstimatedIncome ? `grid-cols-1 ${monthColumns}` : 'grid-cols-[minmax(0,1fr)_auto]'} ${expanded ? 'bg-[#f6f8f4]' : ''}`} aria-label={`${t(month)} ${rows.length} ${t(rows.length === 1 ? 'expense' : 'expenses')}${includeEstimatedIncome ? ` · ${incomeCount} ${t(incomeCount === 1 ? 'income entry' : 'income entries')} · ${t('Estimated income')}: ${monthPlan ? monthPlan.estimated ? money(monthPlan.income) : t('Not estimated') : '—'} · ${t('Estimated expenses')}: ${totals ? money(totals.monthly[index]) : '—'} · ${t('Estimated remaining')}: ${monthPlan ? money(monthPlan.remaining) : '—'}${monthPlan?.partial ? ` · ${t('Estimate based on incomplete data.')}` : !monthPlan ? ` · ${t('Monthly totals are unavailable.')}` : ''}` : ` · ${t('Estimated expenses')}: ${totals ? money(totals.monthly[index]) : '—'}`}`} aria-expanded={expanded} aria-controls={`annual-month-${monthNumber}`} onClick={() => { setLastEditorMonth(monthNumber); setOpen(current => expanded ? current.filter(value => value !== monthNumber) : [...current, monthNumber]) }}>
            <span className="min-w-0"><span className="block font-semibold"><span aria-hidden="true">{expanded ? '▾' : '▸'}</span> {t(month)}</span><span aria-hidden="true" className="block break-words text-sm text-[#52665b]">{includeEstimatedIncome && <>{incomeCount ? <>{incomeCount} {t(incomeCount === 1 ? 'income' : 'incomes')}</> : t('No income yet')} · </>}{rows.length ? <>{rows.length} {t(rows.length === 1 ? 'expense' : 'expenses')}</> : t('No expenses yet')}</span>{includeEstimatedIncome && monthPlan?.partial && <span className="block text-xs text-[#84500d]">{t('Estimate based on incomplete data.')}</span>}{includeEstimatedIncome && !monthPlan && <span className="block text-xs text-[#84500d]">{t('Monthly totals are unavailable.')}</span>}</span>
            {includeEstimatedIncome ? <span className="grid min-w-0 grid-cols-1 gap-1 text-sm min-[480px]:grid-cols-3 md:contents"><span className={`min-w-0 break-words font-semibold tabular-nums ${monthIncomeColor} md:text-right`}><span className="font-normal text-[#52665b] md:sr-only">{t('Estimated income')}: </span>{monthPlan ? monthPlan.estimated ? detailMoney(monthPlan.income) : t('Not estimated') : '—'}</span><span className={`min-w-0 break-words font-semibold tabular-nums ${monthExpenseColor} md:text-right`}><span className="font-normal text-[#52665b] md:sr-only">{t('Estimated expenses')}: </span>{totals ? detailMoney(totals.monthly[index]) : '—'}</span><span className={`min-w-0 break-words font-semibold tabular-nums md:text-right ${monthRemainingColor(monthPlan?.remaining, !monthPlan || monthPlan.partial)}`}><span className="font-normal text-[#52665b] md:sr-only">{t('Estimated remaining')}: </span>{monthPlan ? detailMoney(monthPlan.remaining) : '—'}</span></span> : rows.length > 0 ? <span className={`min-w-0 break-all text-right font-semibold tabular-nums ${monthExpenseColor}`}>{totals ? detailMoney(totals.monthly[index]) : '—'}</span> : null}
          </button>
          <div id={`annual-month-${monthNumber}`} hidden={!expanded} className="border-t border-[#e1e9df] px-4 pb-3">
            {includeEstimatedIncome && <AnnualIncomeEditor copySource={incomeCopySource} onCopySourceChange={id => { if (id) { setCopySource(null); setDeleteTarget(null) }; setIncomeCopySource(id) }} key={`${monthNumber}-${incomeEditorRevision}`} month={monthNumber} monthName={month} clearCopyMessageVersion={incomeCopyMessageRevision} rows={incomeItems.filter(item => item.month === monthNumber)} allRows={incomeItems} assessments={incomePreview?.rows ?? []} rowShares={incomeAnalysis?.rowShares ?? null} invalidAmounts={invalidIncomeAmounts} subtotal={incomePreview?.totals?.months[index].income ?? null} estimated={incomePreview?.totals?.months[index].estimated ?? false} onAdd={addIncome} onUpdate={(id, change) => setIncomeItems(current => current.map(item => item.id === id ? { ...item, ...change } : item))} onAmountChange={(id, value, invalid) => { setIncomeItems(current => current.map(item => item.id === id ? { ...item, amount: value } : item)); setInvalidIncomeAmounts(current => ({ ...current, [id]: invalid })) }} onRemove={id => openDelete('income', id)} onCopy={copyIncome} />}
            <div className="pt-4"><AnnualEditorHeader kind="expense" amount={totals ? money(totals.monthly[index]) : '—'} /></div>
            {!rows.length && <p className="py-3 text-sm text-[#52665b]">{t('No expenses in this month yet.')}</p>}
            {rows.length > 0 && <AnnualEntryColumnHeaders kind="expense" />}
            <div className="divide-y divide-[#edf1eb]">{rows.map((row, rowIndex) => {
              const assessment = preview.rows.find(item => item.id === row.id)!
              const prefix = `${t(month)} ${t('expense')} ${rowIndex + 1}`
              const rowShare = analysis?.rowShares.get(row.id) ?? null
              return <div key={row.id} className={`${annualEntryGrid} py-2`}>
                <label className="min-w-0 text-xs text-[#526f60]"><span className="lg:sr-only">{t('Expense name')}</span><input id={`annual-name-${row.id}`} aria-label={`${prefix} ${t('name')}`} className={inputClass} value={row.name} onChange={event => update(row.id, { name: event.target.value })} /></label>
                <label className="min-w-0 text-xs text-[#526f60]"><span className="lg:sr-only">{t('Amount (VND)')}</span><VndInput aria-label={`${prefix} ${t('amount')} (VND)`} className={`${inputClass} text-right tabular-nums`} value={row.amount} invalid={!!invalidAmounts[row.id]} aria-invalid={assessment.errors.includes('amount')} onValueChange={(value, invalid) => { update(row.id, { amount: value }); setInvalidAmounts(current => ({ ...current, [row.id]: invalid })) }} /></label>
                <div className={`${annualEntryShare} ${annualEditorStyles.expenseShare}`} role="group" aria-label={`${prefix} ${t('Share of month')}`} aria-describedby="annual-share-help" title={t('Share is the expense amount divided by the total valid expenses for that month.')}><span className="lg:sr-only">{t('Share of month')}</span><div className="w-20 max-w-full text-right"><span className="text-sm font-medium tabular-nums">{rowShare === null ? '—' : `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(rowShare)}%`}</span><div aria-hidden="true" className={`mt-1 h-1 overflow-hidden rounded-full ${annualEditorStyles.expenseTrack}`}>{rowShare !== null && Number.isFinite(rowShare) && <div className={`h-full rounded-full ${annualEditorStyles.expenseFill}`} style={{ width: `${Math.min(100, Math.max(0, rowShare))}%` }} />}</div></div></div>
                <div className={annualEntryActions}><button id={`annual-expense-copy-${row.id}`} type="button" className={`inline-flex h-11 w-11 items-center justify-center rounded-lg focus-visible:outline-2 ${annualEditorStyles.copyAction}`} title={`${t('Copy')} ${prefix}`} aria-label={`${t('Copy')} ${prefix}`} aria-expanded={copySource === row.id} onClick={() => { copyLock.current = false; setCopyMessage(null); setDeleteTarget(null); setIncomeCopySource(null); setCopySource(row.id) }}><Copy aria-hidden="true" size={18} /></button><button id={`annual-expense-remove-${row.id}`} type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#52665b] hover:bg-[#fcedeb] hover:text-[#9a302b] focus-visible:outline-2 focus-visible:outline-[#9a302b]" title={`${t('Remove')} ${prefix}`} aria-label={`${t('Remove')} ${prefix}`} onClick={() => openDelete('expense', row.id)}><Trash2 aria-hidden="true" size={18} /></button></div>
                {assessment.status !== 'complete' && (row.name.trim() || row.amount.trim() || row.notes.trim() || invalidAmounts[row.id]) && <p className="text-sm text-[#84500d] sm:col-span-full">{t(assessment.status === 'invalid' ? 'Invalid expense; check the amount.' : 'Incomplete expense; enter a name and amount.')}</p>}
                {copySource === row.id && <AnnualCopyPanel kind="expense" key={row.id} source={row} rows={draft.expenses} status={assessment.status} invalidAmounts={invalidAmounts} onCancel={() => { setCopySource(null); setCopyFocusId(row.id) }} onApply={(expected, selected, policy) => copyExpense(row.id, expected, selected, policy)} />}
              </div>
            })}</div>
            <button type="button" className={`mt-2 min-h-11 rounded-lg px-3 text-sm font-medium focus-visible:outline-2 ${annualEditorStyles.addExpense}`} aria-label={`${t('Add expense')} ${t(month)}`} title={`${t('Add expense')} ${t(month)}`} onClick={() => add(monthNumber)}>+ {t('Add expense')}</button>
            {includeEstimatedIncome && <div className="mt-4 border-t border-[#e1e9df] pt-3"><p className={`break-words font-semibold tabular-nums ${monthPlan && !monthPlan.partial && monthPlan.remaining < 0 ? 'text-[#9a302b]' : monthPlan && !monthPlan.partial && monthPlan.remaining > 0 ? 'text-[#315d43]' : 'text-[#20352c]'}`}>{t('Estimated remaining')}: {monthPlan ? money(monthPlan.remaining) : '—'}</p>{monthPlan?.partial && <p className="mt-1 text-sm text-[#84500d]">{t('Estimate based on incomplete data.')}</p>}{!monthPlan && <p className="mt-1 text-sm text-[#84500d]">{t('Monthly totals are unavailable.')}</p>}</div>}
          </div>
        </section>
      })}
      <div role="group" aria-label={t('Annual total')} className={`grid items-start gap-2 rounded-xl border border-[#dfe5dd] bg-[#f6f8f4] px-4 py-3 font-semibold text-[#20352c] ${includeEstimatedIncome ? `grid-cols-1 ${monthColumns}` : 'grid-cols-[minmax(0,1fr)_auto]'}`}><span>{t('Annual total')}{includeEstimatedIncome && incomePreview?.state === 'partial' && <span className="block text-xs font-normal text-[#84500d]">{t('Estimate based on incomplete data.')}</span>}{includeEstimatedIncome && incomePreview?.state === 'unavailable' && <span className="block text-xs font-normal text-[#84500d]">{t('Income or expense totals exceed the supported range.')}</span>}</span>{includeEstimatedIncome ? <span className="grid min-w-0 gap-1 text-sm min-[480px]:grid-cols-3 md:contents"><span className={`break-words tabular-nums md:text-right ${monthIncomeColor}`}><span className="font-normal md:sr-only">{t('Estimated income')}: </span>{incomePreview?.totals ? incomePreview.coverage ? detailMoney(incomePreview.totals.annualIncome) : t('Not estimated') : '—'}</span><span className={`break-words tabular-nums md:text-right ${monthExpenseColor}`}><span className="font-normal md:sr-only">{t('Estimated expenses')}: </span>{totals ? detailMoney(totals.annual) : '—'}</span><span className={`break-words tabular-nums md:text-right ${monthRemainingColor(incomePreview?.totals?.annualRemaining, incomePreview?.state !== 'complete')}`}><span className="font-normal md:sr-only">{t('Estimated remaining')}: </span>{incomePreview?.totals ? detailMoney(incomePreview.totals.annualRemaining) : '—'}</span></span> : <span className={`break-all text-right tabular-nums ${monthExpenseColor}`}>{totals ? detailMoney(totals.annual) : '—'}</span>}</div>
    </section>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dce7d8] pt-4"><p className="font-semibold">{t('Share your annual plan')}</p><button type="button" className={pdfButtonClass} disabled={!canExportPdf || exportingPdf} aria-describedby={!canExportPdf ? 'annual-pdf-reason' : undefined} onClick={exportPdf}><Download aria-hidden="true" size={16} />{t(exportingPdf ? 'Preparing PDF…' : 'Export PDF')}</button></div>
  </div>
}
