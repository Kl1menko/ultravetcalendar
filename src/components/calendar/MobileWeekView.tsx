"use client"

import { motion } from "motion/react"
import { Appointment } from "@/types"
import { staggerContainer, staggerItem } from "@/lib/motion"
import { isoDate, minutesFromTime } from "@/lib/utils-app"
import { WEEKDAY_SHORT, weekDays } from "@/lib/calendar-view"
import { plural } from "@/components/kit"
import { ChevronRight } from "lucide-react"
import { ApptCard } from "./ApptCard"

// Тиждень на мобільному: записи згруповані по 7 днях (mobile-first).
export function MobileWeekView({
  appointments,
  selectedDate,
  filtered,
  onEventClick,
  onDayNavigate,
}: {
  appointments: Appointment[]
  selectedDate: Date
  filtered: (a: Appointment) => boolean
  onEventClick: (appt: Appointment) => void
  onDayNavigate: (date: Date) => void
}) {
  const days = weekDays(selectedDate)
  return (
    <motion.div
      key={isoDate(days[0])}
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="scrollbar-hide flex h-full flex-col gap-3 overflow-y-auto px-1 pb-24"
    >
      {days.map((d) => {
        const iso = isoDate(d)
        const dayAppts = appointments
          .filter((a) => a.date === iso && filtered(a))
          .sort((a, b) => minutesFromTime(a.start) - minutesFromTime(b.start))
        const isToday = iso === isoDate(new Date())
        return (
          <motion.section key={iso} variants={staggerItem}>
            <button
              type="button"
              onClick={() => onDayNavigate(d)}
              className="mb-1 flex min-h-11 w-full items-center gap-2 px-1 text-left"
            >
              <span className="display text-[20px]">
                {WEEKDAY_SHORT[d.getDay()].charAt(0) + WEEKDAY_SHORT[d.getDay()].slice(1).toLowerCase()} <b>{d.getDate()}</b>
              </span>
              {isToday && (
                <span className="rounded-full bg-[var(--teal)] px-2.5 py-1 text-[12px] font-medium leading-none text-[var(--on-teal)]">
                  сьогодні
                </span>
              )}
              <span className="ml-auto text-[13px] text-[var(--muted-col)]">
                {dayAppts.length
                  ? `${dayAppts.length} ${plural(dayAppts.length, "запис", "записи", "записів")}`
                  : "вільно"}
              </span>
              <ChevronRight className="size-4 text-[var(--muted-col)]" />
            </button>
            {dayAppts.length === 0 ? (
              <div className="h-px bg-[var(--line)]" />
            ) : (
              <div className="flex flex-col gap-2">
                {dayAppts.map((appt) => (
                  <ApptCard key={appt.id} appt={appt} onClick={() => onEventClick(appt)} />
                ))}
              </div>
            )}
          </motion.section>
        )
      })}
    </motion.div>
  )
}
