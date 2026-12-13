"use client"

import { motion } from "motion/react"
import { Appointment } from "@/types"
import { staggerContainer } from "@/lib/motion"
import { isoDate, minutesFromTime } from "@/lib/utils-app"
import { ApptCard } from "./ApptCard"
import { DayEmpty } from "./DayEmpty"
import { CapsuleMeter } from "@/components/kit"

// Легка вертикальна стрічка записів обраного дня.
export function ListView({
  appointments,
  selectedDate,
  filtered,
  onEventClick,
}: {
  appointments: Appointment[]
  selectedDate: Date
  filtered: (a: Appointment) => boolean
  onEventClick: (appt: Appointment) => void
}) {
  const dayAppts = appointments
    .filter((a) => a.date === isoDate(selectedDate) && filtered(a))
    .sort((a, b) => minutesFromTime(a.start) - minutesFromTime(b.start))

  if (dayAppts.length === 0) return <DayEmpty />

  // Прогрес дня рахуємо без скасованих.
  const active = dayAppts.filter((a) => a.status !== "Скасовано")
  const done = active.filter((a) => a.status === "Завершено").length

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="scrollbar-hide flex h-full flex-col gap-2 overflow-y-auto px-1 pb-24 pt-1 md:grid md:auto-rows-min md:grid-cols-2 md:pb-2 xl:grid-cols-3"
    >
      {active.length > 0 && (
        <div className="bento shrink-0 p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-[15px] text-[var(--ink)]">Прийнято</span>
            <span className="text-[14px] text-[var(--muted-col)]">
              <span className="num text-[26px] text-[var(--ink)]">{done}</span> / {active.length}
            </span>
          </div>
          <CapsuleMeter
            pct={(done / active.length) * 100}
            count={Math.min(active.length, 12)}
            tint="mint"
            label={`Прийнято ${done} з ${active.length}`}
          />
        </div>
      )}
      {dayAppts.map((appt) => (
        <ApptCard key={appt.id} appt={appt} onClick={() => onEventClick(appt)} />
      ))}
    </motion.div>
  )
}
