"use client"

import { useState, useEffect, useRef } from "react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Appointment } from "@/types"
import { Highlight, SearchField, plural } from "@/components/kit"
import { StatusMark } from "@/components/calendar/StatusMark"
import { doctorColor, doctorShortName } from "@/lib/doctors"
import { isoDate } from "@/lib/utils-app"
import { phoneMatches, hasDigits } from "@/lib/phone"

type Props = {
  open: boolean
  onClose: () => void
  appointments: Appointment[]
  onSelectAppointment: (appt: Appointment) => void
}

export default function SearchDialog({ open, onClose, appointments, onSelectAppointment }: Props) {
  const [query, setQuery] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => {
        setQuery("")
        inputRef.current?.focus()
      }, 100)

      return () => window.clearTimeout(timer)
    }
  }, [open])

  const q = query.trim()
  const results = q
    ? appointments.filter((a) => {
        // Текстовий матч — ім'я клієнта / кличка тварини.
        const text = [a.client, a.pet].join(" ").toLowerCase().includes(q.toLowerCase())
        // Телефонний матч — нормалізований номер (формат вводу не важливий),
        // пробуємо лише коли в запиті є цифри.
        const phone = hasDigits(q) && phoneMatches(a.phone, q)
        return text || phone
      })
    : []

  // Найближчі до сьогодні — першими: зазвичай шукають поточний або наступний
  // візит, а не найдавніший. Ліміт — щоб коротка літера не малювала сотні карток.
  const nowMs = Date.parse(isoDate(new Date()))
  const thisYear = isoDate(new Date()).slice(0, 4)
  const shown = [...results]
    .sort((a, b) => Math.abs(Date.parse(a.date) - nowMs) - Math.abs(Date.parse(b.date) - nowMs))
    .slice(0, 50)

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      {/* Прив'язка до верху (а не до центру): на телефоні клавіатура закриває низ. */}
      <DialogContent className="top-[max(env(safe-area-inset-top),12px)] flex max-h-[calc(100dvh-24px)] max-w-[calc(100%-1.5rem)] translate-y-0 flex-col gap-0 overflow-hidden rounded-[28px] p-0 ring-0 sm:max-w-[640px] md:top-[10vh] md:max-h-[76dvh]">
        <div className="px-4 pb-3 pt-5 md:px-6">
          <DialogTitle className="display mb-4 !text-[26px] !leading-tight">
            Пошук <b>запису</b>
          </DialogTitle>
          <SearchField inputRef={inputRef} value={query} onChange={setQuery} placeholder="Клієнт, кличка або телефон" />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 md:px-6 md:pb-6">
          {!q && (
            <p className="py-6 text-center text-[14px] text-[var(--muted-col)]">
              Знайдемо всі візити — минулі й майбутні.
            </p>
          )}

          {q && results.length === 0 && (
            <p className="py-8 text-center text-[15px] text-[var(--muted-col)]">
              За запитом «{q}» нічого немає. Спробуйте частину імені або номера.
            </p>
          )}

          {results.length > 0 && (
            <>
              <p className="pb-2 text-[13px] text-[var(--muted-col)]">
                {results.length} {plural(results.length, "запис", "записи", "записів")}
                {results.length > shown.length && `, показано ${shown.length} найближчих до сьогодні`}
              </p>
              <div className="grid gap-1.5">
                {shown.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => { onClose(); onSelectAppointment(item) }}
                    className="tint-c flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-[20px] px-4 py-3 text-left transition-transform active:scale-[0.99]"
                    style={{ "--c": doctorColor(item.doctor).border } as React.CSSProperties}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold text-[var(--ink)]">
                        <Highlight text={item.pet} query={q} />
                        <span className="font-normal text-[var(--ink-2)]"> · {item.service}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[14px] text-[var(--ink-2)]">
                        <Highlight text={item.client} query={q} /> · {doctorShortName(item.doctor)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[15px] font-medium text-[var(--ink)]">{item.start}</span>
                      <span className="mt-0.5 block text-[13px] text-[var(--ink-2)]">
                        {new Date(item.date + "T12:00:00").toLocaleDateString("uk-UA", { day: "numeric", month: "short", ...(item.date.slice(0, 4) === thisYear ? {} : { year: "numeric" }) })}
                      </span>
                    </span>
                    <StatusMark status={item.status} />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
