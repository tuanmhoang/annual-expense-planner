import type { jsPDF } from 'jspdf'

// Geometry and styling apply only to the generated annual planner PDF.
export const pdfLayout = { left: 14, right: 196, width: 182, contentTop: 21, bottom: 278, headerY: 9, headerRuleY: 12, footerY: 289, titleSize: 16, runningSize: 8, lineHeight: 5 } as const

export const pdfColors = {
  incomeBackground: [232, 242, 233],
  expenseBackground: [248, 236, 232],
  neutralBackground: [242, 245, 241],
  income: [80, 151, 124],
  expense: [201, 130, 114],
  rule: [180, 193, 181],
  text: [38, 45, 40],
  positive: [65, 107, 85],
  negative: [184, 77, 77],
  peak: [118, 89, 31],
  incomeAverage: [57, 117, 87],
  expenseAverage: [167, 83, 65],
} as const

export function measurePdfText(doc: Pick<jsPDF, 'setFontSize' | 'splitTextToSize'>, text: string, width: number, size: number, lineHeight: number) {
  doc.setFontSize(size)
  const lines = doc.splitTextToSize(text, width) as string[]
  return { lines, height: lines.length * lineHeight }
}

export function fitsPdfPage(y: number, height: number): boolean {
  return y + height <= pdfLayout.bottom
}

export type PdfColumn = { left: number; width: number; align: 'left' | 'right' }

export function pdfColumns(positions: number[], widths: number[]): PdfColumn[] {
  return positions.map((left, index) => ({ left, width: widths[index], align: index === 0 ? 'left' : 'right' }))
}

export function drawPdfCell(doc: Pick<jsPDF, 'text'>, text: string, column: PdfColumn, y: number, inset = 0): void {
  if (column.align === 'right') doc.text(text, column.left + column.width - inset, y, { align: 'right' })
  else doc.text(text, column.left + inset, y)
}
