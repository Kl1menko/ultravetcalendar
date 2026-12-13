"use client"

import { Appointment } from "@/types"
import { formatShortDate, isoDate } from "@/lib/utils-app"
import { WEEKDAY_SHORT } from "@/lib/calendar-view"

// Місяць на мобільному: компактна теплова карта — число дня й кількість записів.
export function MobileMonthView({
  appointments,
  selectedDate,
  filtered,
  onDayNavigate,
}: {
  appointments: Appointment[]
  selectedDate: Date
  filtered: (a: Appointment) => boolean
  onDayNavigate: (date: Date) => void
}) {
  const first = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
  const gridStart = new Date(first)
  gridStart.setDate(1 - first.getDay()) // вирівнюємо на неділю
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart)
    d.setDate(gridStart.getDate() + i)
    return d
  })
  const todayIso = isoDate(new Date())
  const selIso = isoDate(selectedDate)
  const countByDate = new Map<string, number>()
  for (const a of appointments) {
    if (a.status !== "Скасовано" && filtered(a)) countByDate.set(a.date, (countByDate.get(a.date) ?? 0) + 1)
  }

  return (
    <div className="flex h-full flex-col px-1 pb-2">
      <div className="mb-1 grid grid-cols-7">
        {WEEKDAY_SHORT.map((w) => (
          <span key={w} className="py-1 text-center text-[12px] text-[var(--muted-col)]">
            {w.charAt(0) + w.slice(1).toLowerCase()}
          </span>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7 gap-1">
        {cells.map((d) => {
          const iso = isoDate(d)
          const inMonth = d.getMonth() === selectedDate.getMonth()
          const isSel = iso === selIso
          const count = countByDate.get(iso) ?? 0
          // Насиченість фону ~ завантаженість дня (теплова карта місяця).
          const heat = Math.min(count, 8) * 9
          return (
            <button
              key={iso}
              type="button"
              aria-label={`${formatShortDate(d)}, записів: ${count}`}
              aria-current={iso === todayIso ? "date" : undefined}
              onClick={() => onDayNavigate(d)}
              className={[
                "flex min-h-0 flex-col items-center justify-center gap-0.5 rounded-[16px] transition-transform active:scale-95",
                isSel ? "bg-[var(--teal)] text-[var(--on-teal)]" : "text-[var(--ink)]",
                iso === todayIso && !isSel ? "ring-2 ring-inset ring-[var(--ink)]" : "",
                inMonth ? "" : "opacity-35",
              ].join(" ")}
              style={isSel ? undefined : { background: `color-mix(in oklab, var(--lav-2) ${heat}%, var(--surface))` }}
            >
              <span className="text-[16px] font-semibold leading-none">{d.getDate()}</span>
              <span className="h-3 text-[11px] leading-3 opacity-70">{count > 0 ? count : ""}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
