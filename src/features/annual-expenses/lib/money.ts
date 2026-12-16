const groupedVnd = /^(\d+|\d{1,3}(,\d{3})+)$/

export function parseVnd(value: string): number | null {
  if (!groupedVnd.test(value)) return null
  const amount = Number(value.replaceAll(',', ''))
  return Number.isSafeInteger(amount) ? amount : null
}

export function formatVndDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function formatVndNumber(value: number, withCurrency = false): string {
  const formatted = new Intl.NumberFormat('en-US').format(value)
  return withCurrency ? `${formatted} VND` : formatted
}

export function caretAfterDigits(value: string, count: number): number {
  if (count === 0) return 0
  let seen = 0
  for (let i = 0; i < value.length; i++) if (/\d/.test(value[i]) && ++seen === count) return i + 1
  return value.length
}
