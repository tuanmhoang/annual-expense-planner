import { jsPDF } from 'jspdf'
import { translate } from '../../../lib/language'
import { formatVndNumber } from './money'
import { chartScale } from './chart-scale'
import { analysisColors, colorRgb } from './analysis-colors'
import type { AnnualExpenseGroup } from './analysis'
import type { AnnualReport } from './report'
import { pdfLayout, pdfColors, measurePdfText, fitsPdfPage, pdfColumns, drawPdfCell } from './pdf-layout'
import { planDetailPages } from './detail-page-plan'
import { placeChartLabels, type ChartLabel } from './chart-label-layout'

export async function exportAnnualPdf(report: AnnualReport, { showMonthlyAverages = false }: { showMonthlyAverages?: boolean } = {}): Promise<void> {
  const t = (text: string) => translate(report.language, text)
  const money = (amount: number) => formatVndNumber(amount, true)
  const response = await fetch('/fonts/NotoSans-Regular.ttf')
  if (!response.ok) throw new Error('Could not load the PDF font.')
  const boldResponse = await fetch('/fonts/NotoSans-Bold.ttf')
  if (!boldResponse.ok) throw new Error('Could not load the PDF font.')
  const bytes = new Uint8Array(await response.arrayBuffer())
  const boldBytes = new Uint8Array(await boldResponse.arrayBuffer())
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
  let boldBinary = ''
  for (let offset = 0; offset < boldBytes.length; offset += 8192) boldBinary += String.fromCharCode(...boldBytes.subarray(offset, offset + 8192))
  const doc = new jsPDF({ format: 'a4', unit: 'mm', putOnlyUsedFonts: true })
  doc.addFileToVFS('NotoSans-Regular.ttf', binary)
  doc.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal')
  doc.addFileToVFS('NotoSans-Bold.ttf', boldBinary)
  doc.addFont('NotoSans-Bold.ttf', 'NotoSans', 'bold')
  doc.setFont('NotoSans', 'normal')
  const { bottom, left, right, contentTop, width } = pdfLayout
  let y: number = contentTop
  const newPage = () => { doc.addPage(); y = contentTop }
  const ensure = (height: number) => { if (!fitsPdfPage(y, height)) newPage() }
  const block = (text: string, size = 10) => {
    const lineHeight = size >= pdfLayout.titleSize ? 7 : pdfLayout.lineHeight
    const { lines } = measurePdfText(doc, text, width, size, lineHeight)
    for (const line of lines) { ensure(lineHeight + 1); doc.text(line, left, y); y += lineHeight }
  }
  doc.setFont('NotoSans', 'bold')
  block(report.title, pdfLayout.titleSize)
  doc.setFont('NotoSans', 'normal')
  block(`${t(report.income ? 'Annual plan report' : 'Annual expense report')} · ${t('Generated')}: ${report.generated}`, 9)
  y += 3
  block(t('Annual summary'), 12)
  const roundedAverage = (value: number) => { const amount = BigInt(value); return Number(amount < 0n ? -((-amount + 6n) / 12n) : (amount + 6n) / 12n) }
  const display = (value: number | null) => value === null ? '—' : formatVndNumber(value)
  const metrics = report.income ? [
    { label: 'Estimated annual income', value: report.income.annual, missing: report.income.coverage === 0 && report.income.annual !== null, color: pdfColors.incomeBackground },
    { label: 'Total annual expenses', value: report.annual, missing: false, color: pdfColors.expenseBackground },
    { label: 'Estimated annual remaining', value: report.income.remaining, missing: false, color: pdfColors.neutralBackground },
  ] : [{ label: 'Total annual expenses', value: report.annual, missing: false, color: pdfColors.expenseBackground }]
  const cardWidth = (width - (metrics.length - 1) * 3) / metrics.length
  const cardText = metrics.map(metric => {
    doc.setFont('NotoSans', 'normal')
    const labelLines = measurePdfText(doc, t(metric.label), cardWidth - 6, 8, 4.5).lines
    doc.setFont('NotoSans', 'bold')
    const valueLines = measurePdfText(doc, metric.missing ? t('Not estimated') : display(metric.value), cardWidth - 6, 11, 5).lines
    doc.setFont('NotoSans', 'normal')
    const averageLines = measurePdfText(doc, `${t('Monthly average')}: ${metric.missing ? t('Not estimated') : metric.value === null ? '\u2014' : display(roundedAverage(metric.value))}`, cardWidth - 6, 8, 4.5).lines
    return { ...metric, labelLines, valueLines, averageLines }
  })
  const labelHeight = Math.max(...cardText.map(metric => metric.labelLines.length)) * 4.5
  const valueHeight = Math.max(...cardText.map(metric => metric.valueLines.length)) * 5
  const averageHeight = Math.max(...cardText.map(metric => metric.averageLines.length)) * 4.5
  const cardHeight = labelHeight + valueHeight + averageHeight + 7
  ensure(cardHeight + 5)
  cardText.forEach((metric, index) => {
    const x = left + index * (cardWidth + 3)
    doc.setFillColor(metric.color[0], metric.color[1], metric.color[2]); doc.rect(x, y, cardWidth, cardHeight, 'F')
    doc.setFont('NotoSans', 'normal'); doc.setFontSize(8)
    metric.labelLines.forEach((line, lineIndex) => doc.text(line, x + 3, y + 4 + lineIndex * 4.5))
    doc.setFont('NotoSans', 'bold'); doc.setFontSize(11)
    const valueColor = metric.label === 'Estimated annual remaining' && metric.value !== null ? metric.value < 0 ? pdfColors.negative : metric.value > 0 ? pdfColors.positive : pdfColors.text : pdfColors.text
    doc.setTextColor(valueColor[0], valueColor[1], valueColor[2])
    metric.valueLines.forEach((line, lineIndex) => doc.text(line, x + 3, y + 4 + labelHeight + lineIndex * 5))
    doc.setTextColor(...pdfColors.text); doc.setFont('NotoSans', 'normal'); doc.setFontSize(8)
    metric.averageLines.forEach((line, lineIndex) => doc.text(line, x + 3, y + 4 + labelHeight + valueHeight + lineIndex * 4.5))
  })
  y += cardHeight + 4
  block(`${t('All amounts in VND')}`, 8)
  if (report.income) {
    if (report.income.coverage < 12) block(report.income.coverage === 0 ? t('No income estimates entered yet. Remaining is based on entered amounts.') : t('Income entered for {count} of 12 months. Remaining is based on entered amounts.').replace('{count}', String(report.income.coverage)), 8)
    if (report.income.hasIncompleteRows) block(t('Incomplete or invalid income entries are excluded from the estimate.'), 8)
    if (report.income.state === 'unavailable') block(t('Income or expense totals exceed the supported range.'), 8)
    const incomeAmounts = report.income.months.map(month => month.income ?? 0)
    const highest = report.income.annual === null ? null : Math.max(...incomeAmounts)
    const peak = highest === null ? '—' : highest === 0 ? t(report.income.coverage === 0 ? 'No income estimated' : report.income.coverage === 12 && !report.income.hasIncompleteRows ? 'No planned income' : 'No positive income entered') : `${incomeAmounts.flatMap((value, index) => value === highest ? [report.monthly[index].name] : []).join(', ')} · ${money(highest)}`
    block(`${t('Highest income month')}: ${peak}`, 9)
  }
  block(`${t('Highest spending month')}: ${report.peakAmount === null ? t('No positive expenses yet.') : `${report.peakMonths.map(month => report.monthly[month - 1].name).join(', ')} · ${money(report.peakAmount)}`}`, 9)
  block(t('Monthly averages are annual estimates divided by 12, not actual monthly cash flow, and do not guarantee funds are available before an expense.'), 8)

  ensure(100)
  y += 3
  block(t(report.forecast.mode === 'income' ? 'Monthly income & expense forecast' : 'Monthly expense forecast'), 12)
  const forecast = report.forecast
  const chartTop = y + 9, chartHeight = 42, chartLeft = 25, chartWidth = 171
  const maximum = forecast.scale === null ? null : Math.max(...forecast.months.map(month => Math.max(month.expense ?? 0, 'income' in month ? month.income ?? 0 : 0)))
  if (maximum === null) {
    block(t('The forecast is unavailable because totals exceed the supported range.'), 8)
  } else {
  const axis = chartScale(maximum)
  const domain = axis.max
  doc.setDrawColor(...pdfColors.rule)
  doc.line(chartLeft, chartTop, chartLeft, chartTop + chartHeight)
  doc.line(chartLeft, chartTop + chartHeight, chartLeft + chartWidth, chartTop + chartHeight)
  doc.setFontSize(7)
  const compact = (amount: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(amount)
  axis.ticks.forEach(tick => {
    const tickY = chartTop + chartHeight - tick / domain * chartHeight
    doc.setDrawColor(...pdfColors.rule)
    doc.line(chartLeft, tickY, chartLeft + chartWidth, tickY)
    doc.text(compact(tick), chartLeft - 2, tickY + 1, { align: 'right' })
  })
  const incomePeak = forecast.mode === 'income' ? Math.max(0, ...forecast.months.map(month => month.income ?? 0)) : 0
  const incomePeakCount = forecast.mode === 'income' ? forecast.months.filter(month => month.income !== null && month.income > 0 && month.income === incomePeak).length : 0
  const chartLabels: ChartLabel[] = []
  const chartLabelSize = 6
  const label = (amount: number, center: number, top: number) => {
    if (amount <= 0) return
    const text = compact(amount)
    doc.setFontSize(chartLabelSize)
    chartLabels.push({ text, center, baseline: top - 1, width: doc.getTextWidth(text) })
  }
  report.monthly.forEach((month, index) => {
    const x = chartLeft + index * (chartWidth / 12) + 2
    const height = month.total / domain * chartHeight
    const peak = forecast.expensePeakMonths.includes(month.month)
    if (forecast.mode === 'income') {
      const amount = forecast.months[index].income
      const incomeHeight = amount !== null ? amount / domain * chartHeight : 0
      if (incomeHeight > 0) { doc.setFillColor(...pdfColors.income); doc.rect(x, chartTop + chartHeight - incomeHeight, 4, incomeHeight, 'F') }
      if (height > 0) { doc.setFillColor(...pdfColors.expense); doc.rect(x + 5, chartTop + chartHeight - height, 4, height, 'F'); if (peak) { doc.setDrawColor(118, 89, 31); doc.rect(x + 5, chartTop + chartHeight - height, 4, height, 'S') } }
      if (incomeHeight > 0 && incomePeakCount > 0 && incomePeakCount < 12 && amount === incomePeak) { doc.setDrawColor(36, 76, 59); doc.rect(x, chartTop + chartHeight - incomeHeight, 4, incomeHeight, 'S') }
      if (amount !== null) label(amount, x + 2, chartTop + chartHeight - incomeHeight)
      label(month.total, x + 7, chartTop + chartHeight - height)
    } else if (height > 0) { doc.setFillColor(...pdfColors.expense); doc.rect(x, chartTop + chartHeight - height, 9, height, 'F'); if (peak) { doc.setDrawColor(118, 89, 31); doc.rect(x, chartTop + chartHeight - height, 9, height, 'S') }; label(month.total, x + 4.5, chartTop + chartHeight - height) }
    doc.setFontSize(7)
    doc.text(String(month.month), x + 3, chartTop + chartHeight + 4)
  })
  const averageLines: number[] = []
  const line = (value: number, color: readonly [number, number, number]) => {
    const averageY = chartTop + chartHeight - (value / domain * chartHeight)
    averageLines.push(averageY)
    doc.setDrawColor(...color)
    doc.setLineDashPattern([1, 1], 0)
    doc.line(chartLeft, averageY, chartLeft + chartWidth, averageY)
    doc.setLineDashPattern([], 0)
  }
  if (report.monthly.some(month => month.expenses.length > 0)) line(report.annual / 12, pdfColors.expenseAverage)
  if (report.income?.annual !== null && report.income?.annual !== undefined && report.income.coverage > 0) line(report.income.annual / 12, pdfColors.incomeAverage)
  const labels = placeChartLabels(chartLabels, { left: chartLeft, right: chartLeft + chartWidth, top: chartTop - 5, bottom: chartTop + chartHeight }, averageLines, chartLabelSize / 72 * 25.4 * 1.2)
  doc.setFontSize(chartLabelSize)
  labels.placed.forEach(item => doc.text(item.text, item.center, item.baseline, { align: 'center' }))
  y = chartTop + chartHeight + 10
  type LegendItem = { label: string; color: readonly [number, number, number]; kind: 'fill' | 'average' | 'outline' }
  const legend: LegendItem[] = []
  if (forecast.mode === 'income') legend.push({ label: t('Income'), color: pdfColors.income, kind: 'fill' })
  legend.push({ label: t('Expenses'), color: pdfColors.expense, kind: 'fill' })
  if (forecast.expensePeakMonths.length > 0 || (incomePeakCount > 0 && incomePeakCount < 12)) legend.push({ label: t('Peak month'), color: pdfColors.peak, kind: 'outline' })
  if (report.income?.annual !== null && report.income?.annual !== undefined && report.income.coverage > 0) legend.push({ label: `${t('Avg. income')}: ${money(roundedAverage(report.income.annual))}`, color: pdfColors.incomeAverage, kind: 'average' })
  if (report.monthly.some(month => month.expenses.length > 0)) legend.push({ label: `${t('Avg. expenses')}: ${money(roundedAverage(report.annual))}`, color: pdfColors.expenseAverage, kind: 'average' })
  const legendWidth = width / 3
  for (let start = 0; start < legend.length; start += 3) {
    const items = legend.slice(start, start + 3).map(item => ({ ...item, lines: measurePdfText(doc, item.label, legendWidth - 8, 8, 4.5).lines }))
    const rowHeight = Math.max(...items.map(item => item.lines.length)) * 4.5 + 2
    ensure(rowHeight)
    items.forEach((item, index) => {
      const x = left + index * legendWidth
      if (item.kind === 'fill') { doc.setFillColor(...item.color); doc.rect(x, y - 3, 3, 3, 'F') }
      else if (item.kind === 'outline') { doc.setDrawColor(...item.color); doc.rect(x, y - 3, 3, 3, 'S') }
      else { doc.setDrawColor(...item.color); doc.setLineDashPattern([1, 1], 0); doc.line(x, y - 1, x + 5, y - 1); doc.setLineDashPattern([], 0) }
      item.lines.forEach((text, lineIndex) => doc.text(text, x + 7, y + lineIndex * 4.5))
    })
    y += rowHeight
  }
  if (report.income && report.income.coverage > 0 && (report.income.coverage < 12 || report.income.hasIncompleteRows)) block(t('Income average uses entered estimates divided by 12 months.'), 8)
  if (labels.omitted) block(t('Some chart labels are omitted; see the monthly summary for exact amounts.'), 8)
  if (maximum === 0) block(t(forecast.mode === 'income' ? 'No positive income or expenses to chart yet.' : 'No positive expenses to chart yet.'), 8)
  }
  y += 3

  const analysisTable = (section: string, tint: readonly [number, number, number], headings: string[], columns: ReturnType<typeof pdfColumns>, rows: string[][], swatches: (string | null)[]) => {
    const lineHeight = 4.5
    doc.setFont('NotoSans', 'bold')
    const headerCells = headings.map((heading, index) => measurePdfText(doc, t(heading), columns[index].width, 8, lineHeight).lines)
    const headerHeight = Math.max(...headerCells.map(cell => cell.length)) * lineHeight + 5
    const sectionLines = measurePdfText(doc, t(section), width, 12, pdfLayout.lineHeight).lines
    const contextHeight = sectionLines.length * pdfLayout.lineHeight + headerHeight
    const rowCells = rows.map((row, rowIndex) => {
      doc.setFont('NotoSans', rowIndex === rows.length - 1 ? 'bold' : 'normal')
      return row.map((value, index) => measurePdfText(doc, value || ' ', columns[index].width - (index === 0 && swatches[rowIndex] ? 4 : 0), 8, lineHeight).lines)
    })
    const lineCounts = rowCells.map(cells => Math.max(1, ...cells.map(cell => cell.length)))
    const rowHeight = (index: number) => lineCounts[index] * lineHeight + 2
    const freshCapacity = bottom - contentTop - contextHeight
    const header = () => {
      doc.setFont('NotoSans', 'bold'); doc.setFontSize(8)
      for (let line = 0; line < Math.max(...headerCells.map(cell => cell.length)); line++) {
        headerCells.forEach((cell, index) => { if (cell[line]) drawPdfCell(doc, cell[line], columns[index], y) })
        y += lineHeight
      }
      doc.line(left, y, right, y); y += 5
      doc.setFont('NotoSans', 'normal')
    }
    const continuation = () => {
      newPage()
      doc.setFont('NotoSans', 'bold'); doc.setFontSize(12)
      sectionLines.forEach(line => { doc.text(line, left, y); y += pdfLayout.lineHeight })
      header()
    }
    if (!fitsPdfPage(y, headerHeight + lineHeight + 1)) continuation()
    else header()
    rowCells.forEach((cells, rowIndex) => {
      const isTotal = rowIndex === rows.length - 1
      const isLastData = rowIndex === rows.length - 2
      const height = rowHeight(rowIndex)
      const pairHeight = isLastData ? height + rowHeight(rowIndex + 1) : height
      const wanted = pairHeight <= freshCapacity ? pairHeight : height
      if (wanted <= freshCapacity && !fitsPdfPage(y, wanted)) continuation()
      doc.setFont('NotoSans', isTotal ? 'bold' : 'normal'); doc.setFontSize(8)
      for (let line = 0; line < lineCounts[rowIndex]; line++) {
        if (!fitsPdfPage(y, lineHeight + 1)) { continuation(); doc.setFont('NotoSans', isTotal ? 'bold' : 'normal') }
        if (isTotal) { doc.setFillColor(...tint); doc.rect(left, y - 3, width, lineHeight, 'F') }
        const color = swatches[rowIndex]
        if (line === 0 && color) { doc.setFillColor(...colorRgb(color)); doc.rect(columns[0].left, y - 2.5, 2, 2, 'F') }
        cells.forEach((cell, index) => {
          if (!cell[line]) return
          drawPdfCell(doc, cell[line], columns[index], y, index === 0 && color ? 4 : 0)
        })
        y += lineHeight
      }
      y += 2
    })
    doc.setFont('NotoSans', 'normal')
  }
  // Measure exactly the same wrapped cells used to render the monthly summary.
  const monthlySummary = (headings: string[], columns: ReturnType<typeof pdfColumns>, rows: string[][]) => {
    const lineHeight = 4.5
    const headingLines = measurePdfText(doc, t('Monthly summary'), width, 12, pdfLayout.lineHeight).lines
    const headerCells = headings.map((heading, index) => measurePdfText(doc, t(heading), columns[index].width, 8, lineHeight).lines)
    const headerLines = Math.max(...headerCells.map(cell => cell.length))
    const rowCells = rows.map(row => row.map((value, index) => measurePdfText(doc, value || ' ', columns[index].width, 8, lineHeight).lines))
    const rowLines = rowCells.map(cells => Math.max(1, ...cells.map(cell => cell.length)))
    const contextHeight = headingLines.length * pdfLayout.lineHeight + headerLines * lineHeight + 5
    const rowHeight = (index: number) => rowLines[index] * lineHeight + 2
    const totalHeight = contextHeight + rowLines.reduce((sum, _, index) => sum + rowHeight(index), 0)
    const freshCapacity = bottom - contentTop
    y += 4
    // A fitting table is atomic; a taller one starts where it can show context and at least one line.
    if (totalHeight <= freshCapacity ? !fitsPdfPage(y, totalHeight) : !fitsPdfPage(y, contextHeight + lineHeight + 1)) newPage()
    const context = () => {
      doc.setFontSize(12)
      for (const line of headingLines) { doc.text(line, left, y); y += pdfLayout.lineHeight }
      doc.setFontSize(8)
      for (let line = 0; line < headerLines; line++) {
        headerCells.forEach((cell, index) => { if (cell[line]) drawPdfCell(doc, cell[line], columns[index], y) })
        y += lineHeight
      }
      doc.line(left, y, right, y); y += 5
    }
    const continueOnNewPage = () => { newPage(); context() }
    context()
    rowCells.forEach((cells, rowIndex) => {
      const height = rowHeight(rowIndex)
      const lastDataRow = rowIndex === rowCells.length - 2
      const pairHeight = lastDataRow ? height + rowHeight(rowIndex + 1) : height
      const desiredHeight = pairHeight <= freshCapacity - contextHeight ? pairHeight : height
      if (desiredHeight <= freshCapacity - contextHeight && !fitsPdfPage(y, desiredHeight)) continueOnNewPage()
      for (let line = 0; line < rowLines[rowIndex]; line++) {
        if (!fitsPdfPage(y, lineHeight + 1)) continueOnNewPage()
        cells.forEach((cell, index) => { if (cell[line]) drawPdfCell(doc, cell[line], columns[index], y) })
        y += lineHeight
      }
      y += 2
    })
  }
  if (report.income) {
    const income = report.income
    monthlySummary(['Month', 'Estimated income', 'Estimated expenses', 'Estimated remaining'], pdfColumns([14, 48, 97, 146], [31, 46, 46, 50]), [...report.monthly.map((month, index) => {
      const values = income.months[index]
      return [`${month.name}${values.partial && income.state !== 'unavailable' ? ' *' : ''}`, values.income === null ? '—' : values.estimated ? money(values.income) : t('Not estimated'), money(month.total), values.remaining === null || !values.estimated ? '—' : money(values.remaining)]
    }), [t('Annual total'), income.annual === null ? '—' : income.coverage ? money(income.annual) : t('Not estimated'), money(report.annual), income.remaining === null ? '—' : money(income.remaining)]])
    if (income.state === 'partial') block(`* ${t('Estimate based on incomplete data.')}`, 8)
  } else monthlySummary(['Month', 'Amount (VND)'], pdfColumns([14, 120], [100, 72]), [...report.monthly.map(month => [month.name, money(month.total)]), [t('Annual total'), money(report.annual)]])

  const donut = (groups: AnnualExpenseGroup[], total: number, colors: Map<string, string>) => {
    ensure(44)
    const x = 105, centerY = y + 19, radius = 14, circumference = 2 * Math.PI * radius
    doc.setLineWidth(7)
    doc.setDrawColor(232, 237, 231)
    doc.setLineDashPattern([], 0)
    doc.circle(x, centerY, radius, 'S')
    if (total > 0) {
      let offset = 0
      for (const group of groups) {
        if (group.amount <= 0) continue
        const length = group.amount / total * circumference
        doc.setDrawColor(...colorRgb(colors.get(group.key)!))
        doc.setLineDashPattern([length, Math.max(0, circumference - length)], (circumference - offset) % circumference)
        doc.circle(x, centerY, radius, 'S')
        offset += length
      }
    }
    doc.setLineDashPattern([], 0)
    doc.setLineWidth(0.2)
    doc.setDrawColor(...pdfColors.rule)
    doc.setFont('NotoSans', 'bold'); doc.setFontSize(12)
    doc.text(new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(total), x, centerY, { align: 'center' })
    doc.setFont('NotoSans', 'normal'); doc.setFontSize(8)
    doc.text(t('VND / year'), x, centerY + 4, { align: 'center' })
    y += 42
  }
  ensure(95)
  doc.setFont('NotoSans', 'bold'); block(t('Annual expense breakdown'), 12); doc.setFont('NotoSans', 'normal')
  if (showMonthlyAverages) block(t('Monthly averages are annual estimates divided by 12, not the actual cash flow of each month.'), 8)
  const percent = (value: number | null) => value === null ? '—' : `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value)}%`
  const breakdownColumns = showMonthlyAverages ? pdfColumns([14, 71, 120, 169], [54, 46, 46, 26]) : pdfColumns([14, 71, 169], [54, 95, 26])
  const breakdownHeaders = (name: string) => showMonthlyAverages ? [name, 'Annual total', 'Monthly average', 'Share of year'] : [name, 'Annual total', 'Share of year']
  const breakdownRow = (name: string, annual: number, average: number, share: number | null) => showMonthlyAverages ? [name, money(annual), money(average), percent(share)] : [name, money(annual), percent(share)]
  const expenseColors = analysisColors(report.breakdown, 'expense')
  donut(report.breakdown, report.annual, expenseColors)
  analysisTable('Annual expense breakdown', pdfColors.expenseBackground, breakdownHeaders('Expense'), breakdownColumns, [
    ...report.breakdown.map(group => breakdownRow(group.name, group.amount, group.roundedMonthlyAverage, group.share)),
    breakdownRow(t('Total'), report.annual, report.average, report.annual > 0 ? 100 : null),
  ], [...report.breakdown.map(group => expenseColors.get(group.key)!), null])
  if (report.income) {
    y += 4
    ensure(80)
    doc.setFont('NotoSans', 'bold'); block(t('Annual income breakdown'), 12); doc.setFont('NotoSans', 'normal')
    if (report.income.breakdown === null || report.income.annual === null) block(t('Analysis is unavailable because totals exceed the supported range.'), 8)
    else {
      const incomeColors = analysisColors(report.income.breakdown, 'income')
      donut(report.income.breakdown, report.income.annual, incomeColors)
      analysisTable('Annual income breakdown', pdfColors.incomeBackground, breakdownHeaders('Source'), breakdownColumns, [
        ...report.income.breakdown.map(group => breakdownRow(group.name, group.amount, group.roundedMonthlyAverage, group.share)),
        breakdownRow(t('Total'), report.income.annual, Number((BigInt(report.income.annual) + 6n) / 12n), report.income.annual > 0 ? 100 : null),
      ], [...report.income.breakdown.map(group => incomeColors.get(group.key)!), null])
    }
  }
  y += 4
  type DetailLine = { name?: string; amount?: string }
  const detailColumns = (columnWidth: number) => pdfColumns([0, columnWidth - 34], [columnWidth - 38, 34])
  const details = (items: { name: string; amount: number; notes?: string }[], columnWidth: number, empty: string): DetailLine[][] => {
    const columns = detailColumns(columnWidth)
    if (!items.length) return [measurePdfText(doc, t(empty), columnWidth, 8, 4.5).lines.map(name => ({ name }))]
    return items.map(item => {
      const names = measurePdfText(doc, item.name, columns[0].width, 8, 4.5).lines
      const amounts = measurePdfText(doc, money(item.amount), columns[1].width, 8, 4.5).lines
      const lines: DetailLine[] = Array.from({ length: Math.max(names.length, amounts.length) }, (_, index) => ({ name: names[index], amount: amounts[index] }))
      if (item.notes) lines.push(...measurePdfText(doc, `${t('Notes')}: ${item.notes}`, columnWidth, 8, 4.5).lines.map(name => ({ name })))
      return lines
    })
  }
  const cards = report.monthly.map(month => {
    const income = report.income?.months[month.month - 1]
    const columnWidth = income ? 88 : width
    const expenseX = income ? 108 : left
    const expenses = details(month.expenses, columnWidth, 'No expenses in this month yet.')
    const incomes = income ? details(income.items, columnWidth, 'No complete income estimates for this month.') : []
    const metrics = income ? [
      `${t('Estimated income')}: ${income.income === null ? '\u2014' : income.estimated ? money(income.income) : t('Not estimated')}`,
      `${t('Estimated expenses')}: ${money(month.total)}`,
      `${t('Estimated remaining')}: ${income.remaining === null || !income.estimated ? '\u2014' : money(income.remaining)}`,
    ] : [`${t('Estimated expenses')}: ${money(month.total)}`]
    const metricWidth = width / metrics.length
    const metricCells = metrics.map(value => measurePdfText(doc, value, metricWidth - 3, 8, 4.5).lines)
    const metricLines = Math.max(...metricCells.map(cell => cell.length))
    const note = income && report.income?.state === 'unavailable' ? t('Income or expense totals exceed the supported range.') : income?.partial ? t('Estimate based on incomplete data.') : null
    const noteLines = note ? measurePdfText(doc, note, width, 8, 5).lines : []
    const titleLines = (continued: boolean) => {
      doc.setFont('NotoSans', 'bold')
      const lines = measurePdfText(doc, `${month.name}${continued ? ` (${t('continued')})` : ''}`, width, 11, 5).lines
      doc.setFont('NotoSans', 'normal')
      return lines
    }
    const headerHeight = (continued: boolean) => titleLines(continued).length * 5 + metricLines * 4.5 + noteLines.length * 5 + 10
    doc.setFont('NotoSans', 'bold')
    const panelColumns = detailColumns(columnWidth)
    const expenseLabel = measurePdfText(doc, `${t('Expense subtotal')}:`, panelColumns[0].width, 8, 4.5).lines
    const expenseAmount = measurePdfText(doc, money(month.total), panelColumns[1].width, 8, 4.5).lines
    const incomeLabel = income ? measurePdfText(doc, `${t('Income subtotal')}:`, panelColumns[0].width, 8, 4.5).lines : []
    const incomeAmount = income ? measurePdfText(doc, income.income === null ? '\u2014' : income.estimated ? money(income.income) : t('Not estimated'), panelColumns[1].width, 8, 4.5).lines : []
    doc.setFont('NotoSans', 'normal')
    const subtotalLines = Math.max(expenseLabel.length, expenseAmount.length, incomeLabel.length, incomeAmount.length)
    const subtotalHeight = subtotalLines * 4.5 + 5
    const groupCount = Math.max(incomes.length, expenses.length)
    const groupHeight = (index: number) => Math.max(incomes[index]?.length ?? 0, expenses[index]?.length ?? 0) * 4.5
    const cardHeight = headerHeight(false) + Array.from({ length: groupCount }, (_, index) => groupHeight(index)).reduce((sum, height) => sum + height, 0) + subtotalHeight
    return { month, income, columnWidth, expenseX, panelColumns, expenses, incomes, metricWidth, metricCells, metricLines, noteLines, titleLines, headerHeight, expenseLabel, expenseAmount, incomeLabel, incomeAmount, subtotalLines, subtotalHeight, groupCount, groupHeight, cardHeight }
  })
  const detailTitle = t(report.income ? 'Monthly plan details' : 'Expense details')
  const detailTitleHeight = measurePdfText(doc, detailTitle, width, 12, pdfLayout.lineHeight).height
  const fullPageHeight = bottom - contentTop - detailTitleHeight
  const newDetailPage = () => { newPage(); block(detailTitle, 12) }
  // Begin the section only where its first card (or part of an oversized card) can follow.
  const planningHeight = (index: number) => cards[index].cardHeight + (index === cards.length - 1 && cards[index].cardHeight + 10 <= fullPageHeight ? 10 : 0)
  const firstCard = cards[0]
  if (firstCard) {
    const minimum = firstCard.cardHeight <= fullPageHeight ? planningHeight(0) : firstCard.headerHeight(false) + 5
    if (!fitsPdfPage(y, detailTitleHeight + minimum)) newPage()
  }
  block(detailTitle, 12)
  let breaks = new Set<number>()
  for (let cardIndex = 0; cardIndex < cards.length; cardIndex++) {
    const { month, income, columnWidth, expenseX, panelColumns, expenses, incomes, metricWidth, metricCells, metricLines, noteLines, titleLines, headerHeight, expenseLabel, expenseAmount, incomeLabel, incomeAmount, subtotalLines, subtotalHeight, groupCount, groupHeight, cardHeight } = cards[cardIndex]
    if (cardIndex === 0 || cards[cardIndex - 1].cardHeight > fullPageHeight) {
      const run: number[] = []
      for (let index = cardIndex; index < cards.length; index++) { if (cards[index].cardHeight > fullPageHeight) break; run.push(planningHeight(index)) }
      breaks = new Set(planDetailPages(run, bottom - y, fullPageHeight).map(index => cardIndex + index))
    }
    const firstGroupHeight = groupHeight(0)
    const minimum = headerHeight(false) + Math.min(firstGroupHeight, 5)
    if (breaks.has(cardIndex) || (cardHeight > fullPageHeight && !fitsPdfPage(y, minimum))) newDetailPage()
    const monthHeader = (continued: boolean) => {
      const lines = titleLines(continued)
      doc.setFont('NotoSans', 'bold'); doc.setFontSize(11)
      lines.forEach(line => { doc.text(line, left, y); y += 5 })
      doc.setFont('NotoSans', 'normal'); doc.setFontSize(8)
      for (let line = 0; line < metricLines; line++) {
        metricCells.forEach((cell, index) => { if (cell[line]) doc.text(cell[line], left + index * metricWidth, y) })
        y += 4.5
      }
      noteLines.forEach(line => { doc.text(line, left, y); y += 5 })
      doc.setFont('NotoSans', 'bold')
      if (income) { doc.setFillColor(...pdfColors.incomeBackground); doc.rect(left, y, columnWidth, 6, 'F'); doc.text(t('Estimated income'), left + 2, y + 4) }
      doc.setFillColor(...pdfColors.expenseBackground); doc.rect(expenseX, y, columnWidth, 6, 'F'); doc.text(t('Estimated expenses'), expenseX + 2, y + 4)
      doc.setFont('NotoSans', 'normal'); y += 10
    }
    const continuation = () => { newDetailPage(); monthHeader(true) }
    const drawLine = (line: DetailLine | undefined, x: number) => {
      if (!line) return
      if (line.name) drawPdfCell(doc, line.name, { ...panelColumns[0], left: x + panelColumns[0].left }, y)
      if (line.amount) drawPdfCell(doc, line.amount, { ...panelColumns[1], left: x + panelColumns[1].left }, y)
    }
    monthHeader(false)
    for (let group = 0; group < groupCount; group++) {
      const groupLines = Math.max(incomes[group]?.length ?? 0, expenses[group]?.length ?? 0)
      const finalGroup = group === groupCount - 1
      const freshBody = fullPageHeight - headerHeight(true)
      const pairHeight = groupHeight(group) + (finalGroup ? subtotalHeight : 0)
      const wanted = pairHeight <= freshBody ? pairHeight : groupHeight(group)
      if (wanted <= freshBody && !fitsPdfPage(y, wanted)) continuation()
      for (let line = 0; line < groupLines; line++) {
        const lastLineWithSubtotal = finalGroup && line === groupLines - 1 && 4.5 + subtotalHeight <= freshBody
        if (!fitsPdfPage(y, lastLineWithSubtotal ? 4.5 + subtotalHeight : 5)) continuation()
        doc.setFontSize(8)
        drawLine(incomes[group]?.[line], left)
        drawLine(expenses[group]?.[line], expenseX)
        y += 4.5
      }
    }
    if (!fitsPdfPage(y, subtotalHeight)) continuation()
    doc.setFont('NotoSans', 'bold'); doc.setFontSize(8)
    doc.line(left, y - 1, right, y - 1)
    for (let line = 0; line < subtotalLines; line++) {
      if (incomeLabel[line]) drawPdfCell(doc, incomeLabel[line], { ...panelColumns[0], left: left + panelColumns[0].left }, y + 3)
      if (incomeAmount[line]) drawPdfCell(doc, incomeAmount[line], { ...panelColumns[1], left: left + panelColumns[1].left }, y + 3)
      if (expenseLabel[line]) drawPdfCell(doc, expenseLabel[line], { ...panelColumns[0], left: expenseX + panelColumns[0].left }, y + 3)
      if (expenseAmount[line]) drawPdfCell(doc, expenseAmount[line], { ...panelColumns[1], left: expenseX + panelColumns[1].left }, y + 3)
      y += 4.5
    }
    doc.setFont('NotoSans', 'normal')
    y += 5
  }
  ensure(10)
  block(`${t('Annual grand total')}: ${money(report.annual)}`, 12)
  const count = doc.getNumberOfPages()
  for (let page = 1; page <= count; page++) {
    doc.setPage(page)
    doc.setFont('NotoSans', 'normal')
    doc.setFontSize(pdfLayout.runningSize)
    doc.text(t(report.income ? 'Annual plan report' : 'Annual expense report'), left, pdfLayout.headerY)
    doc.setDrawColor(...pdfColors.rule)
    doc.line(left, pdfLayout.headerRuleY, right, pdfLayout.headerRuleY)
    doc.text(`${t('Page')} ${page} / ${count}`, right, pdfLayout.footerY, { align: 'right' })
  }
  const url = URL.createObjectURL(doc.output('blob'))
  try {
    const link = document.createElement('a'); link.href = url; link.download = report.filename; document.body.appendChild(link)
    try { link.click() } finally { link.remove() }
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) { URL.revokeObjectURL(url); throw error }
}
