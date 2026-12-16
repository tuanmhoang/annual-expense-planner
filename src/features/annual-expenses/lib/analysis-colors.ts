import type { ExpenseGroup } from './analysis'

const expensePalette = ['#c98272', '#d2aa64', '#8d79ab', '#6488ac', '#bd9d91', '#7cb5b5', '#b4be78', '#c28eac', '#8d9daf', '#c5a18b', '#4c8073', '#d2bdb0']
const incomePalette = ['#50977c', '#d2aa64', '#83b5c2', '#6488ac', '#8d79ab', '#ce8b7d', '#b4be78', '#c28eac', '#8d9daf', '#c5a18b', '#4c8073', '#d2bdb0']

export function analysisColors(groups: ExpenseGroup[], kind: 'income' | 'expense'): Map<string, string> {
  const palette = kind === 'income' ? incomePalette : expensePalette
  const keys = [...groups.filter(group => group.amount > 0).map(group => group.key).sort(), ...groups.filter(group => group.amount === 0).map(group => group.key).sort()]
  return new Map(keys.map((key, index) => [key, palette[index % palette.length]]))
}

export function colorRgb(color: string): [number, number, number] {
  return [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16)) as [number, number, number]
}
