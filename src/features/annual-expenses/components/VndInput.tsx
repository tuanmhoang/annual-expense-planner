'use client'

import { useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react'
import { caretAfterDigits, formatVndDigits, parseVnd } from '../lib/money'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode'> & {
  value: string
  invalid: boolean
  onValueChange: (value: string, invalid: boolean) => void
}

function digitCount(value: string): number { return (value.match(/\d/g) ?? []).length }

export function VndInput({ value, invalid, onValueChange, ...props }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const composing = useRef(false)
  const [composed, setComposed] = useState('')
  const [selection, setSelection] = useState<{ start: number; end: number; revision: number } | null>(null)
  const display = composing.current ? composed : !invalid && parseVnd(value) !== null ? formatVndDigits(value.replaceAll(',', '')) : value

  useLayoutEffect(() => {
    const input = ref.current
    if (selection && input && input === document.activeElement) input.setSelectionRange(selection.start, selection.end)
  }, [selection, display])

  function commit(raw: string, start: number, end: number, allowTransient: boolean, forcedInvalid = false) {
    const validCharacters = /^\d[,\d]*$/.test(raw) || raw === ''
    const digits = raw.replaceAll(',', '')
    const safe = digits === '' || Number.isSafeInteger(Number(digits))
    const valid = !forcedInvalid && validCharacters && safe && (allowTransient || raw === '' || parseVnd(raw) !== null)
    const next = valid && raw !== '' ? formatVndDigits(digits) : raw
    const newStart = valid ? caretAfterDigits(next, digitCount(raw.slice(0, start))) : start
    const newEnd = valid ? caretAfterDigits(next, digitCount(raw.slice(0, end))) : end
    onValueChange(next, !valid)
    setSelection(previous => ({ start: newStart, end: newEnd, revision: (previous?.revision ?? 0) + 1 }))
  }

  return <input {...props} ref={ref} type="text" inputMode="numeric" value={display} onChange={event => {
    const raw = event.target.value
    const start = event.target.selectionStart ?? raw.length
    const end = event.target.selectionEnd ?? start
    if (composing.current) { setComposed(raw); onValueChange(raw, true); return }
    let prefix = 0
    while (prefix < display.length && prefix < raw.length && display[prefix] === raw[prefix]) prefix++
    let suffix = 0
    while (suffix < display.length - prefix && suffix < raw.length - prefix && display[display.length - 1 - suffix] === raw[raw.length - 1 - suffix]) suffix++
    const inserted = raw.slice(prefix, raw.length - suffix)
    const transient = !invalid && (display === '' || parseVnd(display) !== null) && /^\d*$/.test(inserted)
    commit(raw, start, end, transient)
  }} onPaste={event => {
    event.preventDefault()
    const pasted = event.clipboardData.getData('text')
    const input = event.currentTarget
    const start = input.selectionStart ?? display.length
    const end = input.selectionEnd ?? start
    const validPaste = parseVnd(pasted) !== null
    const replacement = validPaste ? pasted.replaceAll(',', '') : pasted
    const raw = display.slice(0, start) + replacement + display.slice(end)
    const caret = start + replacement.length
    commit(raw, caret, caret, validPaste && !invalid, !validPaste)
  }} onCompositionStart={event => { composing.current = true; setComposed(event.currentTarget.value); onValueChange(event.currentTarget.value, true) }} onCompositionEnd={event => {
    composing.current = false
    const raw = event.currentTarget.value
    const caret = event.currentTarget.selectionStart ?? raw.length
    commit(raw, caret, caret, false)
  }} onKeyDown={event => {
    if (composing.current || invalid || (event.key !== 'Backspace' && event.key !== 'Delete')) return
    const input = event.currentTarget
    const start = input.selectionStart ?? 0
    const end = input.selectionEnd ?? 0
    if (start !== end) return
    const index = event.key === 'Backspace' && display[start - 1] === ',' ? start - 2 : event.key === 'Delete' && display[start] === ',' ? start + 1 : -1
    if (index < 0 || index >= display.length) return
    event.preventDefault()
    const raw = display.slice(0, index) + display.slice(index + 1)
    const caret = event.key === 'Backspace' ? index : start
    commit(raw, caret, caret, true)
  }} />
}
