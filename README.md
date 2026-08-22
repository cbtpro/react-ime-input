# React + Ant Design 中的 IME 安全输入组件

这个示例演示如何在 React 与 Ant Design `Form` 中处理中文、日文、韩文等输入法的合成过程，并提供可复用组件：

- `IMEInput`：基于 Ant Design `Input` 的文本输入组件。
- `IMETextArea`：基于 Ant Design `Input.TextArea` 的多行文本组件。
- `IMENumberInput`：基于 Ant Design `InputNumber` 的数字输入组件。

组件的设计原则是：合成中的内容只用于输入框显示；合成完成后的最终值才同步到表单和业务逻辑。

## 为什么需要区分合成状态

输入法输入并不是一次普通的键盘输入。以拼音输入“张三”为例，用户会先输入拼音、看到候选词、再确认文字。浏览器在这个过程中会触发合成事件。

1. `compositionstart`：开始输入法合成。
1. `change`：候选词或临时文本变化。
1. `compositionend`：用户确认选词，得到最终内容。

```mermaid
sequenceDiagram
  participant U as 用户 / 输入法
  participant C as IME 组件
  participant F as Ant Design Form
  participant B as 业务回调

  U->>C: compositionstart
  Note over C: 标记为合成中
  U->>C: change（临时文本变化）
  Note over C: 仅更新输入框显示值
  U->>C: compositionend（确认文字）
  C->>F: 立即同步最终值
  C-->>B: 可选的去抖回调
```

在合成期间如果立即执行格式化、远程搜索或将旧的受控值回写到输入框，就会干扰候选词。组件需要将“临时显示值”和“最终业务值”分开处理。

## 项目结构

```text
src/
├── components/
│   ├── composition/
│   │   ├── useIMEComposition.ts
│   │   └── withComposition.tsx
│   ├── IMEInput.tsx
│   ├── IMETextArea.tsx
│   └── IMENumberInput.tsx
├── App.tsx
└── main.tsx
```

`useIMEComposition` 管理所有组件共享的合成状态与去抖逻辑；`withComposition` 将该状态机适配给受控文本组件。

## 抽取共享的合成 Hook

`useIMEComposition` 是一个泛型状态机：它接收即时回调、去抖回调和可选的值转换函数，返回合成状态引用与三个操作。

```tsx
type UseIMECompositionOptions<T, D = T> = {
  debounce?: number
  onChange?: (value: T) => void
  onDebouncedChange?: (value: D) => void
  toDebouncedValue?: (value: T) => D
}

export function useIMEComposition<T, D = T>(options: UseIMECompositionOptions<T, D>) {
  const composingRef = useRef(false)
  const pendingValueRef = useRef<T | undefined>(undefined)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearDebounce = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
  }

  const startComposition = () => {
    composingRef.current = true
    pendingValueRef.current = undefined
    clearDebounce()
  }

  const handleChange = (value: T, nativeIsComposing = false) => {
    if (composingRef.current || nativeIsComposing) {
      pendingValueRef.current = value
      return
    }
    commit(value)
  }

  const endComposition = (...finalValue: [] | [T]) => {
    composingRef.current = false
    const value = finalValue.length ? finalValue[0] : pendingValueRef.current
    pendingValueRef.current = undefined
    if (value !== undefined) commit(value)
  }

  const commit = (value: T) => {
    options.onChange?.(value)
    // 清理旧任务后，仅对业务副作用去抖
  }

  useEffect(() => clearDebounce, [])

  return { composingRef, startComposition, handleChange, endComposition }
}
```

这里用 `useRef` 保存 `composingRef`，而不是 `useState`。合成状态只用于事件处理，不需要展示在 UI 上；使用 ref 可以避免额外渲染，并能在连续事件中立即读取到最新标记。

## 使用 withComposition 扩展文本组件

`withComposition` 是一个高阶组件。它负责受控文本框的本地显示值、外部值同步和所有 IME 事件；业务组件只需要声明底层 Ant Design 控件。

```tsx
export const IMEInput = withComposition<HTMLInputElement, InputProps>(Input)

export const IMETextArea = withComposition<HTMLTextAreaElement, TextAreaProps>(
  Input.TextArea,
)
```

新增同类文本组件时，复用同一个 `withComposition` 调用即可。底层控件的原有 props 仍会保留；高阶组件仅扩展 `debounce` 与 `onDebouncedChange` 两个属性。

`withComposition` 内部同时检查 `InputEvent.isComposing` 和 `compositionstart/end` 标记，支持 `Form.resetFields`、`setFieldsValue` 等外部更新，并避免合成期间回写旧值。

完整代码见 [src/components/composition/withComposition.tsx](./src/components/composition/withComposition.tsx)。

## 编写数字输入组件

`IMENumberInput` 直接包装 Ant Design `InputNumber`，不重复实现数字解析或格式化。`InputNumber` 的现有属性都会原样透传，包括：

- `precision`
- `formatter` 与 `parser`
- `stringMode`
- `min`、`max`、`step`
- `prefix`、`suffix`、`controls`
- 其他 `InputNumberProps`

合成期间的临时值缓存与提交时机都由 Hook 处理，数字组件只负责连接 `InputNumber` 的事件。

```tsx
<InputNumber<T>
  {...props}
  onCompositionStart={(event) => {
    startComposition()
    onCompositionStart?.(event)
  }}
  onCompositionEnd={(event) => {
    endComposition()
    onCompositionEnd?.(event)
  }}
  onChange={(nextValue) => {
    handleChange(nextValue)
  }}
/>
```

完整代码见 [src/components/IMENumberInput.tsx](./src/components/IMENumberInput.tsx)。

## 表单同步与去抖的边界

去抖不应该延迟表单值本身。否则用户输入后立刻提交，表单可能还没有收到最新内容。

组件采用以下分工：

```mermaid
flowchart LR
  A[用户确认输入] --> B[立即调用 Form onChange]
  B --> C[表单校验与提交始终使用最新值]
  A --> D{配置 onDebouncedChange？}
  D -- 是 --> E[取消旧计时器]
  E --> F[延迟执行搜索、远程校验或自动保存]
  D -- 否 --> G[结束]
```

`onChange` 用于同步 `Form`，`onDebouncedChange` 用于成本较高的业务副作用。两者互不等待。

## 在 Form 中使用

文本字段支持 Ant Design `Input` 的属性，并额外支持 `debounce` 和 `onDebouncedChange`：

```tsx
<Form.Item
  name="remark"
  label="备注"
  rules={[
    { required: true, message: '请输入备注' },
    { max: 20, message: '备注不能超过 20 个字符' },
  ]}
>
  <IMEInput
    showCount
    placeholder="请输入备注"
    debounce={500}
    onDebouncedChange={(value) => {
      // 用于搜索、远程校验或自动保存
      console.log(value)
    }}
  />
</Form.Item>
```

这里的 `max` 只做表单校验，不限制继续输入。如果希望在输入时直接阻止超长内容，可以额外传入 `maxLength={20}`。

数字字段可直接使用 `InputNumber` 的属性：

```tsx
<Form.Item name="amount" label="金额" rules={[{ required: true, message: '请输入金额' }]}>
  <IMENumberInput
    precision={2}
    prefix="¥"
    min={0}
    placeholder="请输入金额"
  />
</Form.Item>
```

## 运行示例

```bash
npm install
npm run dev
```

启动后可以验证以下行为：

1. 在姓名或备注中连续使用拼音输入并多次选词。
1. 输入超过 20 个字符的备注，确认仍可继续编辑，提交时显示长度错误。
1. 在备注停止输入 500ms 后观察去抖结果，同时确认立即提交依然能得到最新值。
1. 在金额字段中使用 `InputNumber` 的精度、范围或格式化能力。

## API

### `IMEInput`

除 `InputProps` 外，额外提供：

| 属性 | 类型 | 说明 |
| --- | --- | --- |
| `debounce` | `number` | `onDebouncedChange` 的延迟时间，单位毫秒。 |
| `onDebouncedChange` | `(value: string) => void` | 合成完成且防抖结束后触发的业务回调。 |

### `IMENumberInput`

除全部 `InputNumberProps` 外，额外提供：

| 属性 | 类型 | 说明 |
| --- | --- | --- |
| `debounce` | `number` | `onDebouncedChange` 的延迟时间，单位毫秒。 |
| `onDebouncedChange` | `(value: string \| number \| null) => void` | 合成完成且防抖结束后触发的业务回调。 |
