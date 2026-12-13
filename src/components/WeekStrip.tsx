"use client"

import { useEffect, useRef } from "react"
import { isoDate, formatTitle } from "@/lib/utils-app"

type Props = {
  selectedDate: Date
  onSelectDate: (date: Date) => void
  /** Кількість записів за датою (ISO) — індикатор завантаженості дня. */
  countByDate: Map<string, number>
}

// 1 крапка — до 3 записів, 2 — до 6, 3 — більше.
const loadDots = (count: number) => (count === 0 ? 0 : count <= 3 ? 1 : count <= 6 ? 2 : 3)

const DAY_NAMES = ["Нд", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"]

export default function WeekStrip({ selectedDate, onSelectDate, countByDate }: Props) {
  const stripRef = useRef<HTMLDivElement>(null)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Build 14 days: 3 before selected + selected + 10 after
  const base = new Date(selectedDate)
  const start = new Date(base)
  start.setDate(base.getDate() - 3)

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })

  // Scroll selected card into view (лише на мобільному — на десктопі смужка
  // не скролиться, картки розтягнуті на всю ширину, тож центрувати нічого).
  useEffect(() => {
    if (window.matchMedia("(min-width: 768px)").matches) return
    const el = stripRef.current?.querySelector<HTMLButtonElement>("[data-selected=true]")
    if (el) {
      el.scrollIntoView({ inline: "center", behavior: "smooth", block: "nearest" })
    }
  }, [selectedDate])

  return (
    <div className="scrollbar-hide shrink-0 overflow-x-auto px-4 py-2.5 md:overflow-x-visible md:px-0 md:py-4">
      <div ref={stripRef} className="flex min-w-max gap-1.5 md:min-w-0">
        {days.map((d) => {
          const iso = isoDate(d)
          const isSelected = iso === isoDate(selectedDate)
          const isTodayDay = iso === isoDate(today)
          const isSunday = d.getDay() === 0
          const count = countByDate.get(iso) ?? 0

          return (
            <button
              key={iso}
              type="button"
              data-selected={isSelected}
              aria-pressed={isSelected}
              aria-label={`${formatTitle(d)}, записів: ${count}`}
              onClick={() => {
                const nd = new Date(d)
                nd.setHours(0, 0, 0, 0)
                onSelectDate(nd)
              }}
              className={[
                "flex h-[66px] w-[50px] cursor-pointer select-none flex-col items-center justify-center rounded-[20px] transition-[background-color,transform] duration-150 active:scale-95 md:w-auto md:min-w-0 md:flex-1",
                isSelected
                  ? "bg-[var(--teal)] text-[var(--on-teal)]"
                  : isTodayDay
                  ? "tint-lav text-[var(--ink)]"
                  : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-hover)]",
              ].join(" ")}
            >
              <span className={`text-[12px] leading-none ${isSelected ? "opacity-70" : isSunday ? "text-[var(--red)]" : "text-[var(--muted-col)]"}`}>
                {DAY_NAMES[d.getDay()]}
              </span>
              <span className="mt-1.5 text-[19px] font-semibold leading-none">{d.getDate()}</span>
              <span className="mt-1.5 flex h-[5px] gap-[3px]" aria-hidden="true">
                {Array.from({ length: loadDots(count) }, (_, i) => (
                  <span key={i} className={`size-[5px] rounded-full ${isSelected ? "bg-[var(--on-teal)]" : "bg-[var(--lav-2)]"}`} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
