"use client"

// Спільні будівельні блоки інтерфейсу: заголовок сторінки, пошук, «пігулки»,
// графіки-стовпчики, капсульний індикатор, порожній стан. Стилі — у globals.css.

import { useId, useState } from "react"
import { Search, X } from "lucide-react"

export type Tint = "lav" | "sky" | "rose" | "mint" | "sand"

/** Заголовок сторінки: тонке слово + жирний акцент, праворуч — дії. */
export function PageHeader({
  light,
  strong,
  sub,
  children,
}: {
  light: string
  strong: string
  sub?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <header className="flex items-start justify-between gap-3 pb-4 pt-4 md:pb-1 md:pt-2">
      <div className="min-w-0">
        <h1 className="display text-[30px] md:text-[40px]">
          {light} <b>{strong}</b>
        </h1>
        {sub && <p className="mt-1.5 text-[14px] text-[var(--muted-col)]">{sub}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </header>
  )
}

export function SearchField({
  value,
  onChange,
  placeholder,
  inputRef,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  inputRef?: React.Ref<HTMLInputElement>
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-[var(--muted-col)]" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="search-field h-12 pl-11 pr-12 text-[16px]"
      />
      {value && (
        <button
          type="button"
          aria-label="Очистити"
          onClick={() => onChange("")}
          className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-[var(--muted-col)]"
        >
          <X className="size-[18px]" />
        </button>
      )}
    </div>
  )
}

/** Ряд «пігулок» з одним вибраним значенням; на вузькому екрані скролиться. */
export function Pills<K extends string>({
  items,
  value,
  onChange,
  label,
  className = "",
}: {
  items: readonly { key: K; label: string; count?: number }[]
  value: K
  onChange: (key: K) => void
  label: string
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={`scrollbar-hide flex gap-1.5 overflow-x-auto ${className}`}>
      {items.map((item) => {
        const active = item.key === value
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.key)}
            className={`pill shrink-0 ${active ? "pill-dark" : ""}`}
          >
            {item.label}
            {item.count !== undefined && (
              <span className="opacity-60">{item.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Рівномірний перемикач на всю ширину (вигляд календаря, вкладки). */
export function Segmented<K extends string>({
  items,
  value,
  onChange,
  label,
  className = "",
}: {
  items: readonly { key: K; label: React.ReactNode }[]
  value: K
  onChange: (key: K) => void
  label: string
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={`flex rounded-full bg-[var(--surface)] p-1 ${className}`}>
      {items.map((item) => {
        const active = item.key === value
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.key)}
            className={`flex h-10 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[14px] font-medium transition-colors ${
              active ? "bg-[var(--teal)] text-[var(--on-teal)]" : "text-[var(--ink-2)] hover:text-[var(--ink)]"
            }`}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}

/** Індикатор із капсул: заповнені + пунктирний залишок. */
export function CapsuleMeter({
  pct,
  tint = "lav",
  count = 10,
  label,
}: {
  pct: number
  tint?: Tint
  count?: number
  label: string
}) {
  // Ненульове значення завжди показує хоча б одну капсулу.
  const filled = pct > 0 ? Math.min(count, Math.max(1, Math.round((pct / 100) * count))) : 0
  return (
    <div role="img" aria-label={label} className="flex h-12 gap-1">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={`flex-1 rounded-[12px] ${i < filled ? "" : "border border-dashed border-[var(--uv-gray-300)]"}`}
          style={i < filled ? { background: `var(--${tint}-2)` } : undefined}
        />
      ))}
    </div>
  )
}

export type Column = { key: string; label: string; value: number; display: string }

/** Вертикальні стовпчики. Тап/фокус на стовпчику показує точне значення;
 *  за замовчуванням підписаний найбільший. */
export function ColumnChart({
  data,
  tint = "lav",
  max,
  label,
}: {
  data: Column[]
  tint?: Tint
  /** Верхня межа шкали; за замовчуванням — найбільше значення. */
  max?: number
  label: string
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const id = useId()
  const peak = data.reduce<Column | null>((a, b) => (!a || b.value > a.value ? b : a), null)
  const top = Math.max(max ?? peak?.value ?? 0, 1)
  const active = data.find((d) => d.key === picked) ?? peak
  // Підписи осі проріджуємо, щоб не злипались на телефоні.
  const step = Math.ceil(data.length / 8)

  return (
    <div role="group" aria-label={label}>
      <div className="mb-3 flex h-8 items-center gap-2 text-[14px]" aria-live="polite" id={id}>
        {active && (
          <>
            <span className="rounded-full bg-[var(--teal)] px-3 py-1 font-medium text-[var(--on-teal)]">
              {active.display}
            </span>
            <span className="text-[var(--muted-col)]">
              {active.label}
              {active === peak && data.length > 1 ? " · найбільше" : ""}
            </span>
          </>
        )}
      </div>
      <div className="flex h-40 items-stretch gap-[3px] md:h-48 md:gap-1.5">
        {data.map((d) => {
          const isActive = d.key === active?.key
          return (
            <button
              key={d.key}
              type="button"
              aria-label={`${d.label}: ${d.display}`}
              aria-describedby={id}
              onClick={() => setPicked(d.key)}
              onMouseEnter={() => setPicked(d.key)}
              onFocus={() => setPicked(d.key)}
              className="hatch relative min-w-0 max-w-16 flex-1 cursor-pointer overflow-hidden rounded-[8px] md:rounded-[12px]"
            >
              <span
                className="absolute inset-x-0 bottom-0 rounded-[8px] transition-[height] duration-300 md:rounded-[12px]"
                style={{
                  height: d.value > 0 ? `${Math.max((d.value / top) * 100, 4)}%` : 0,
                  background: isActive ? "var(--teal)" : `var(--${tint}-2)`,
                }}
              />
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex gap-[3px] md:gap-1.5" aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.key} className="relative h-4 min-w-0 max-w-16 flex-1">
            {i % step === 0 && (
              <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] text-[var(--muted-col)]">
                {d.label}
              </span>
            )}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Рядок рейтингу: назва, значення, тонка смуга частки й необов'язкова примітка. */
export function RankRow({
  name,
  value,
  note,
  pct,
  color,
}: {
  name: string
  value: string
  note?: string
  pct: number
  color: string
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-[15px] text-[var(--ink)]">{name}</span>
        <span className="shrink-0 text-[15px] font-semibold text-[var(--ink)]">{value}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--raised)]">
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{ width: `${pct > 0 ? Math.max(pct, 3) : 0}%`, background: color }}
        />
      </div>
      {note && <div className="mt-1 text-[12px] text-[var(--muted-col)]">{note}</div>}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon?: React.ReactNode
  title: string
  text?: string
  children?: React.ReactNode
}) {
  return (
    <div className="bento flex flex-col items-center px-6 py-12 text-center">
      {icon && (
        <span className="mb-4 grid size-14 place-items-center rounded-full bg-[var(--raised)] text-[var(--ink-2)]">
          {icon}
        </span>
      )}
      <p className="text-[17px] font-semibold text-[var(--ink)]">{title}</p>
      {text && <p className="mt-1 max-w-[300px] text-[14px] leading-relaxed text-[var(--muted-col)]">{text}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}

/** Підсвічує в тексті фрагмент, що збігся з пошуковим запитом. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase()
  const at = q ? text.toLowerCase().indexOf(q) : -1
  if (at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[5px] bg-[var(--sand-2)] px-0.5 text-[#16191d]">{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  )
}

/** «1 запис / 2 записи / 5 записів» — українська множина. */
export function plural(n: number, one: string, few: string, many: string) {
  const d10 = n % 10
  const d100 = n % 100
  if (d10 === 1 && d100 !== 11) return one
  if (d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14)) return few
  return many
}
