"use client"

import { motion } from "motion/react"
import { Appointment } from "@/types"
import { statusStyle } from "@/lib/status"
import { staggerItem } from "@/lib/motion"
import { doctorColor, doctorShortName } from "@/lib/doctors"

// Картка запису для списку та мобільного тижня: час ліворуч, суть праворуч,
// фон — у тоні лікаря (той самий колір, що й у сітці календаря).
export function ApptCard({
  appt,
  onClick,
}: {
  appt: Appointment
  onClick: () => void
}) {
  const st = statusStyle(appt.status)
  const price = appt.price ? Number(appt.price) : 0
  const cancelled = appt.status === "Скасовано"
  return (
    <motion.button
      variants={staggerItem}
      type="button"
      onClick={onClick}
      className={`appt-card tint-c flex w-full cursor-pointer gap-3 rounded-[22px] p-3.5 text-left transition-transform active:scale-[0.99] ${cancelled ? "hatch" : ""}`}
      style={{ "--c": doctorColor(appt.doctor).border } as React.CSSProperties}
    >
      <span className="flex w-[52px] shrink-0 flex-col">
        <span className="text-[17px] font-extrabold leading-tight text-[var(--ink)]">{appt.start}</span>
        <span className="mt-0.5 text-[12px] leading-tight text-[var(--ink-2)]">до {appt.end}</span>
      </span>
      <span className="w-[3px] shrink-0 self-stretch rounded-full bg-[var(--c)]" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={`truncate text-[17px] font-extrabold leading-tight text-[var(--ink)] ${cancelled ? "line-through opacity-60" : ""}`}>
            {appt.pet}
          </span>
          {price > 0 && (
            <span className="shrink-0 text-[15px] font-bold text-[var(--ink)]">
              {price.toLocaleString("uk-UA")} ₴
            </span>
          )}
        </span>
        <span className="mt-1 line-clamp-2 text-[14px] leading-snug text-[var(--ink-2)]">
          {appt.service || "Прийом"}
        </span>
        <span className="mt-2 flex items-center justify-between gap-2 text-[13px] text-[var(--ink-2)]">
          <span className="truncate">
            {appt.client} · {doctorShortName(appt.doctor)}
          </span>
          <span className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium leading-none" style={{ background: st.bg, color: st.text }}>
            {appt.status}
          </span>
        </span>
      </span>
    </motion.button>
  )
}
