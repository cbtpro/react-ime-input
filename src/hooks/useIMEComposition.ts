import { useEffect, useRef } from 'react'

type UseIMECompositionOptions<T> = {
  debounce?: number
  onDebouncedChange?: (value: T) => void
}

/** 管理 IME 合成状态与去抖副作用，不关心底层使用 Input 还是 InputNumber。 */
export function useIMEComposition<T>({ debounce = 0, onDebouncedChange }: UseIMECompositionOptions<T>) {
  const composingRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearDebounce = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
  }

  useEffect(() => clearDebounce, [])

  const startComposition = () => {
    composingRef.current = true
    clearDebounce()
  }

  const endComposition = () => {
    composingRef.current = false
  }

  const emitChange = (value: T, onChange?: (value: T) => void) => {
    // 表单值始终即时提交，去抖只用于额外的业务副作用。
    onChange?.(value)
    clearDebounce()
    if (!onDebouncedChange) return
    if (!debounce) {
      onDebouncedChange(value)
      return
    }
    timerRef.current = setTimeout(() => onDebouncedChange(value), debounce)
  }

  return { composingRef, startComposition, endComposition, emitChange }
}
