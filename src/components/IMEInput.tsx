import { Input } from 'antd'
import type { InputProps } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { useIMEComposition } from '../hooks/useIMEComposition'

type IMEInputProps = InputProps & {
  /** 延迟执行 onDebouncedChange 的时间（毫秒），默认为不延迟。 */
  debounce?: number
  /** 适合搜索、远程校验、自动保存等非表单同步操作。 */
  onDebouncedChange?: (value: string) => void
}

/**
 * 仅在输入法合成结束后提交变化，避免拼音、日文等中间态触发表单校验或格式化。
 */
export function IMEInput({
  value,
  onChange,
  onCompositionStart,
  onCompositionEnd,
  debounce = 0,
  onDebouncedChange,
  ...props
}: IMEInputProps) {
  const { composingRef, startComposition, endComposition, emitChange } = useIMEComposition<React.ChangeEvent<HTMLInputElement>>({
    debounce,
    onDebouncedChange: onDebouncedChange
      ? (event) => onDebouncedChange(event.target.value)
      : undefined,
  })
  const [inputValue, setInputValue] = useState(String(value ?? ''))
  const previousFormValue = useRef(value)

  // 只响应真正来自 Form 的值变化，避免 compositionend 与 Form 更新之间回写旧值。
  useEffect(() => {
    if (value !== previousFormValue.current) {
      previousFormValue.current = value
      if (!composingRef.current) setInputValue(String(value ?? ''))
    }
  }, [value])

  return (
    <Input
      {...props}
      value={inputValue}
      onCompositionStart={(event) => {
        startComposition()
        onCompositionStart?.(event)
      }}
      onCompositionEnd={(event) => {
        endComposition()
        setInputValue(event.currentTarget.value)
        // 不在合成中修改 value；仅在此处将已确认的文本同步给 Form。
        emitChange(event as unknown as React.ChangeEvent<HTMLInputElement>, onChange)
        onCompositionEnd?.(event)
      }}
      onChange={(event) => {
        const isComposing = (event.nativeEvent as InputEvent).isComposing
        // 即使正在合成，也要更新本地显示值；否则受控 Input 会把候选词回写成旧值。
        setInputValue(event.target.value)
        if (!composingRef.current && !isComposing) {
          emitChange(event, onChange)
        }
      }}
    />
  )
}
