"use client"

import { PageLoader } from "@/components/Loader"
import { useRef, useCallback, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { CalendarSearch, Search, Undo2, UsersRound } from "lucide-react"
import { useCalendarContext } from "@/context/calendar"
import { useModalsContext } from "@/context/modals"
import WeekStrip from "@/components/WeekStrip"
import DoctorFilterSheet from "@/components/DoctorFilterSheet"
import { Segmented, plural } from "@/components/kit"
import { DOCTORS, doctorColor, doctorShortName } from "@/lib/doctors"
import { isoDate, formatMonthYear, minutesFromTime } from "@/lib/utils-app"
import { Appointment } from "@/types"
import type { CalendarViewMode } from "@/components/CalendarView"
import type FullCalendar from "@fullcalendar/react"

const ALL_DOCTORS = "Всі лікарі"

const VIEWS = [
  { key: "day", label: "День" },
  { key: "week", label: "Тиждень" },
  { key: "month", label: "Місяць" },
  { key: "list", label: "Список" },
] as const

const CalendarView = dynamic(() => import("@/components/CalendarView"), {
  ssr: false,
  loading: () => <PageLoader className="!min-h-0 flex-1" />,
})

export default function CalendarPage() {
  const {
    appointments,
    loading,
    selectedDate,
    setSelectedDate,
    openDetailsAppt,
    openNewAppointmentAtTime,
  } = useCalendarContext()
  const { openSearch } = useModalsContext()

  const calendarRef = useRef<FullCalendar | null>(null)
  const dateInputRef = useRef<HTMLInputElement>(null)
  const [doctorFilter, setDoctorFilter] = useState(ALL_DOCTORS)
  const [doctorSheetOpen, setDoctorSheetOpen] = useState(false)
  const [view, setView] = useState<CalendarViewMode>("day")
  const [currentMonth, setCurrentMonth] = useState(() => formatMonthYear(new Date()))

  const goToDate = useCallback((date: Date) => {
    const d = new Date(date)
    d.setHours(0, 0, 0, 0)
    setSelectedDate(d)
    if (calendarRef.current) {
      calendarRef.current.getApi().gotoDate(d)
    }
  }, [setSelectedDate])

  // Клік по обгортці іконки → пробуємо showPicker() (десктоп/сучасні браузери).
  // На iOS це може кинути — ігноруємо: там пікер відкриє сам клікабельний input
  // (прозорий оверлей). Значення парситься як локальна дата (без UTC-зсуву).
  const openDatePicker = useCallback(() => {
    try {
      dateInputRef.current?.showPicker?.()
    } catch {
      // iOS Safari: showPicker недоступний поза певним контекстом — ок, тап по
      // самому input усе одно відкриє нативний пікер.
    }
  }, [])

  const handleDatePicked = useCallback((value: string) => {
    if (!value) return
    const [y, m, d] = value.split("-").map(Number)
    goToDate(new Date(y, m - 1, d))
  }, [goToDate])

  const doctorActive = doctorFilter !== ALL_DOCTORS
  const selectedIso = isoDate(selectedDate)
  const isToday = selectedIso === isoDate(new Date())

  // Записи за датою з урахуванням фільтра лікаря (без скасованих) — для
  // індикаторів завантаженості у стрічці днів.
  const countByDate = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of appointments) {
      if (a.status === "Скасовано") continue
      if (doctorActive && a.doctor !== doctorFilter) continue
      map.set(a.date, (map.get(a.date) ?? 0) + 1)
    }
    return map
  }, [appointments, doctorActive, doctorFilter])

  // Записи обраного дня по лікарях — лічильники у фільтрі.
  const countByDoctor = useMemo(() => {
    const map: Record<string, number> = {}
    for (const a of appointments) {
      if (a.date !== selectedIso || a.status === "Скасовано") continue
      map[a.doctor] = (map[a.doctor] ?? 0) + 1
      map[ALL_DOCTORS] = (map[ALL_DOCTORS] ?? 0) + 1
    }
    return map
  }, [appointments, selectedIso])

  // Підзаголовок: скільки записів і хто наступний (лише для сьогодні).
  const dayCount = countByDate.get(selectedIso) ?? 0
  const next = (() => {
    if (!isToday) return undefined
    const now = new Date()
    const nowMins = now.getHours() * 60 + now.getMinutes()
    return appointments
      .filter(
        (a) =>
          a.date === selectedIso &&
          a.status !== "Скасовано" &&
          a.status !== "Завершено" &&
          (!doctorActive || a.doctor === doctorFilter) &&
          minutesFromTime(a.start) >= nowMins
      )
      .sort((a, b) => minutesFromTime(a.start) - minutesFromTime(b.start))[0]
  })()

  const showsMonth = view === "week" || view === "month"
  const [monthName, ...yearParts] = currentMonth.split(" ")
  const weekday = selectedDate.toLocaleDateString("uk-UA", { weekday: "short" })
  const dayMonth = selectedDate.toLocaleDateString("uk-UA", { day: "numeric", month: "long" })

  const handleDateClick = (time: string, date: Date) => {
    setSelectedDate(date)
    openNewAppointmentAtTime(time)
  }

  const handleDateChange = (date: Date) => {
    if (isoDate(date) !== selectedIso) setSelectedDate(date)
  }

  return (
    <div className="calendar-page flex w-full max-w-full flex-col overflow-hidden">
      {/* ─── HEADER ─── */}
      <header className="flex shrink-0 items-center justify-between gap-2 px-4 pb-1 pt-3 md:px-0 md:pt-1">
        <div className="min-w-0">
          <h1 className="display truncate text-[25px] md:text-[38px]">
            {showsMonth ? (
              <>
                <b>{monthName}</b> {yearParts[0]}
              </>
            ) : (
              <>
                <span className="first-letter:uppercase inline-block">{weekday}</span>, <b>{dayMonth}</b>
              </>
            )}
          </h1>
          <p className="mt-0.5 truncate text-[13px] text-[var(--muted-col)] md:mt-1 md:text-[15px]">
            {loading
              ? "Завантажуємо записи"
              : dayCount === 0
              ? "Записів немає"
              : `${dayCount} ${plural(dayCount, "запис", "записи", "записів")}`}
            {next && (
              <>
                {" · далі "}
                <span className="text-[var(--ink)]">
                  {next.start} {next.pet}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isToday && (
            <button type="button" onClick={() => goToDate(new Date())} className="pill hidden md:inline-flex">
              Сьогодні
            </button>
          )}
          <button type="button" onClick={openSearch} aria-label="Пошук запису" className="icon-btn md:hidden">
            <Search className="size-[18px]" />
          </button>
          {/* Сам input лежить прозорим оверлеєм над іконкою і є клікабельною ціллю —
              так нативний пікер відкривається тапом навіть на iOS Safari, де
              showPicker() ненадійний. На десктопі клік додатково викликає showPicker(). */}
          <div className="icon-btn relative focus-within:outline-2 focus-within:outline-offset-2" onClick={openDatePicker}>
            <CalendarSearch className="size-[18px]" />
            <input
              ref={dateInputRef}
              type="date"
              aria-label="Вибрати дату"
              value={selectedIso}
              onChange={(e) => handleDatePicked(e.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
          <button
            type="button"
            onClick={() => setDoctorSheetOpen(true)}
            aria-label={doctorActive ? `Фільтр: ${doctorShortName(doctorFilter)}` : "Фільтр за лікарем"}
            className="icon-btn xl:hidden"
            style={doctorActive ? { background: doctorColor(doctorFilter).border, color: "#fff" } : undefined}
          >
            {doctorActive ? (
              <span className="text-[14px] font-semibold">{doctorShortName(doctorFilter).slice(0, 2)}</span>
            ) : (
              <UsersRound className="size-[18px]" />
            )}
          </button>
        </div>
      </header>

      <WeekStrip selectedDate={selectedDate} onSelectDate={setSelectedDate} countByDate={countByDate} />

      {/* ─── Вигляд + лікарі (на широкому екрані — легенда кольорів і фільтр) ─── */}
      <div className="mb-2 flex shrink-0 items-center justify-between gap-4 px-4 md:mb-3 md:px-0">
        <Segmented
          items={VIEWS}
          value={view}
          onChange={setView}
          label="Вигляд календаря"
          className="w-full md:w-[440px] md:shrink-0"
        />
        <div role="group" aria-label="Фільтр за лікарем" className="scrollbar-hide hidden gap-1 overflow-x-auto xl:flex">
          {[ALL_DOCTORS, ...DOCTORS].map((d) => {
            const active = doctorFilter === d
            return (
              <button
                key={d}
                type="button"
                aria-pressed={active}
                onClick={() => setDoctorFilter(d)}
                className={`pill !gap-1.5 !px-3.5 ${active ? "pill-dark" : "!bg-transparent hover:!bg-[var(--surface)]"}`}
              >
                {d !== ALL_DOCTORS && (
                  <span className="size-2.5 rounded-full" style={{ background: doctorColor(d).border }} />
                )}
                {d === ALL_DOCTORS ? "Усі" : doctorShortName(d)}
              </button>
            )
          })}
        </div>
      </div>

      {/* ─── CALENDAR ─── */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--page)] pl-2 pr-3 md:rounded-[26px] md:p-3 md:ring-1 md:ring-[var(--line)]">
        <CalendarView
          appointments={appointments}
          doctorFilter={doctorFilter}
          selectedDate={selectedDate}
          view={view}
          onDateChange={handleDateChange}
          onMonthChange={setCurrentMonth}
          onEventClick={(appt: Appointment) => openDetailsAppt(appt)}
          onDateClick={handleDateClick}
          onDayNavigate={(date) => { goToDate(date); setView("day") }}
          calendarRef={calendarRef}
        />
        {loading && (
          <div className="absolute inset-0 z-20 flex bg-[var(--page)]">
            <PageLoader className="!min-h-0 flex-1" />
          </div>
        )}
      </div>

      {/* Повернення до сьогодні — під великим пальцем, поруч із «+» */}
      {!isToday && (
        <button
          type="button"
          onClick={() => goToDate(new Date())}
          className="pill fixed left-4 z-20 !bg-[var(--nav)] shadow-[0_0_0_1px_var(--line),0_8px_24px_rgba(15,23,42,0.16)] md:hidden"
          style={{ bottom: "calc(var(--bottom-nav-total) + 14px)" }}
        >
          <Undo2 className="size-4" />
          Сьогодні
        </button>
      )}

      <DoctorFilterSheet
        open={doctorSheetOpen}
        onClose={() => setDoctorSheetOpen(false)}
        selected={doctorFilter}
        onSelect={setDoctorFilter}
        counts={countByDoctor}
      />
    </div>
  )
}
