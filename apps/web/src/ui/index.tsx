import {
  type ButtonHTMLAttributes,
  createContext,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ')

// ---------------------------------------------------------------- Button

const buttonStyles = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'bg-surface text-text border border-border-control hover:bg-sunken',
  plain: 'text-accent hover:bg-accent-soft',
  destructive: 'bg-surface text-negative border border-negative hover:bg-sunken',
}
export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof buttonStyles
  busy?: boolean
}
export function buttonClass(variant: keyof typeof buttonStyles = 'primary', extra?: string) {
  return cx(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-headline transition-colors duration-feedback',
    'disabled:cursor-not-allowed disabled:opacity-60 aria-busy:cursor-progress',
    buttonStyles[variant],
    extra,
  )
}
export function Button({
  variant,
  busy,
  className,
  children,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      aria-busy={busy || undefined}
      // Stays focusable while busy so keyboard and screen-reader users keep their place.
      aria-disabled={busy || undefined}
      onClick={busy ? (e) => e.preventDefault() : onClick}
      className={buttonClass(variant, className)}
      {...rest}
    >
      {busy && <Spinner />}
      {children}
    </button>
  )
}
function Spinner() {
  return (
    <span
      aria-hidden
      className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  )
}

// ---------------------------------------------------------------- Form controls

const controlClass =
  'min-h-11 w-full rounded-control border bg-surface px-3 text-body text-text placeholder:text-text-tertiary'

type FieldShell = { label: string; hint?: ReactNode; error?: string }
function Shell({
  label,
  hint,
  error,
  id,
  children,
}: FieldShell & { id: string; children: (aria: object) => ReactNode }) {
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-callout font-semibold">
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': described || undefined })}
      {hint && (
        <p id={`${id}-hint`} className="text-callout text-text-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-callout text-negative">
          {error}
        </p>
      )}
    </div>
  )
}
export function Field({
  label,
  hint,
  error,
  className,
  ...input
}: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <Shell {...{ label, hint, error, id }}>
      {(aria) => (
        <input
          {...aria}
          {...input}
          className={cx(controlClass, error ? 'border-negative' : 'border-border-control', className)}
        />
      )}
    </Shell>
  )
}
export function Select({
  label,
  hint,
  error,
  children,
  ...select
}: FieldShell & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <Shell {...{ label, hint, error, id }}>
      {(aria) => (
        <select
          {...aria}
          {...select}
          className={cx(controlClass, error ? 'border-negative' : 'border-border-control')}
        >
          {children}
        </select>
      )}
    </Shell>
  )
}

// ---------------------------------------------------------------- Display

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-card border border-border bg-surface', className)}>{children}</div>
}
export function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 id={id} className="text-title-2">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
export function Row({
  title,
  detail,
  leading,
  children,
}: {
  title: ReactNode
  detail?: ReactNode
  leading?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-border px-4 py-3 not-last:border-b">
      {leading}
      <div className="min-w-28 flex-1">
        <div className="break-words text-headline">{title}</div>
        {detail && <div className="text-callout text-text-secondary">{detail}</div>}
      </div>
      {children}
    </div>
  )
}
export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => [...w][0] ?? '')
    .join('')
    .toUpperCase()
  return (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-callout font-semibold text-accent"
    >
      {initials}
    </span>
  )
}
export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-sunken px-2.5 py-1 text-caption font-semibold text-text-secondary">
      {children}
    </span>
  )
}
export function Notice({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'error' | 'success'
  title?: string
  children: ReactNode
}) {
  const style = { info: 'border-border-control', error: 'border-negative', success: 'border-positive' }[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cx('rounded-control border-l-4 bg-sunken px-4 py-3 text-callout', style)}
    >
      {title && <p className="font-semibold">{title}</p>}
      <div className={tone === 'error' ? 'text-negative' : ''}>{children}</div>
    </div>
  )
}
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" className="rounded-card border border-border bg-surface">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
        <div key={i} className="flex items-center gap-4 border-border px-4 py-3 not-last:border-b">
          <div className="size-10 animate-pulse rounded-full bg-sunken" />
          <div className="h-4 w-40 animate-pulse rounded-control bg-sunken" />
        </div>
      ))}
    </div>
  )
}
export function LoadError({ retry }: { retry: () => void }) {
  return (
    <Card className="flex flex-col items-start gap-3 p-4">
      <div role="alert">
        <p className="text-headline">Couldn't load this</p>
        <p className="text-callout text-text-secondary">Check your connection and try again.</p>
      </div>
      <Button variant="secondary" onClick={retry}>
        Try again
      </Button>
    </Card>
  )
}

// ---------------------------------------------------------------- Dialog: sheet on phones, centred on larger screens

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      className={cx(
        'sheet m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-sheet bg-surface p-6 text-text',
        'pb-[max(1.5rem,env(safe-area-inset-bottom))] md:m-auto md:max-w-md md:rounded-sheet',
      )}
    >
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 id={id} className="text-title-2">
          {title}
        </h2>
        <Button variant="plain" className="-mr-3" onClick={onClose}>
          Close
        </Button>
      </div>
      {children}
    </dialog>
  )
}

// ---------------------------------------------------------------- Toast

const ToastContext = createContext<(message: string) => void>(() => {})
export const useToast = () => useContext(ToastContext)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const show = useCallback((message: string) => setToast({ id: Date.now(), message }), [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])
  return (
    <ToastContext value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center px-4 md:bottom-8"
      >
        {toast && (
          <p key={toast.id} className="rounded-control bg-text px-4 py-3 text-callout text-canvas shadow-lg">
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  )
}
