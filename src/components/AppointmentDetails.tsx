"use client"

import { useRef, useState } from "react"
import { motion } from "motion/react"
import { Pencil, Phone, Repeat2, Trash2 } from "lucide-react"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Appointment, AppointmentStatus } from "@/types"
import { minutesFromTime, durationLabel, formatTitle } from "@/lib/utils-app"
import { StatusMark } from "@/components/calendar/StatusMark"
import { doctorColor, doctorShortName } from "@/lib/doctors"
import { STATUSES, statusStyle } from "@/lib/status"
import { springPop } from "@/lib/motion"
import { parseServices } from "@/lib/services"
import { deleteAppointment, updateStatus } from "@/lib/appointments"

type Props = {
  appointment: Appointment | null
  onClose: () => void
  onEdit: (appt: Appointment) => void
  onDuplicate: (appt: Appointment) => void
  onDeleted: () => void
  canSeePrices?: boolean
  /** Чи може користувач видалити цей запис (автор або head/admin). */
  canDelete?: boolean
}

export default function AppointmentDetails({
  appointment,
  onClose,
  onEdit,
  onDuplicate,
  onDeleted,
  canSeePrices = false,
  canDelete = false,
}: Props) {
  const popupRef = useRef<HTMLDivElement>(null)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [savingStatus, setSavingStatus] = useState(false)
  // Оптимістичний статус: батьківський detailsAppt не оновлюється після reload,
  // тож тримаємо відображуваний статус локально і скидаємо оверайд при зміні
  // запису (id+status у залежності рендер-синхронізації нижче).
  const [statusOverride, setStatusOverride] = useState<AppointmentStatus | null>(null)
  const [syncKey, setSyncKey] = useState<string>("")

  // Синхронізація під час рендеру (без ефекту): коли відкрито інший запис або
  // прийшов новий статус із пропсів — скидаємо локальний оверайд.
  const currentKey = `${appointment?.id ?? ""}:${appointment?.status ?? ""}`
  if (currentKey !== syncKey) {
    setSyncKey(currentKey)
    setStatusOverride(null)
  }

  if (!appointment) return null

  const durMins = minutesFromTime(appointment.end) - minutesFromTime(appointment.start)
  const status = statusOverride ?? appointment.status
  // Вид/порода, вік, вага — одним рядком під кличкою (лише заповнене).
  const petInfo = [
    appointment.animal !== appointment.pet && appointment.animal,
    appointment.age,
    appointment.weight,
  ].filter(Boolean).join(" · ")

  const handleStatusChange = async (next: AppointmentStatus) => {
    if (next === status || savingStatus) return
    setSavingStatus(true)
    setStatusOverride(next) // оптимістично
    const { error } = await updateStatus(appointment.id, next)
    setSavingStatus(false)
    if (error) {
      setStatusOverride(appointment.status) // відкат
      return
    }
    onDeleted() // = reload зі layout — оновлює список/календар
  }

  const handleDelete = async () => {
    setDeleting(true)
    await deleteAppointment(appointment.id)
    setDeleting(false)
    onDeleted()
    onClose()
  }

  return (
    <Sheet open={!!appointment} onOpenChange={(v) => { if (!v) { setConfirmDelete(false); onClose() } }}>
      <SheetContent
        ref={popupRef}
        initialFocus={popupRef}
        side="bottom"
        className="outline-none [&>[data-slot=sheet-close]]:right-6 [&>[data-slot=sheet-close]]:top-6 [&>[data-slot=sheet-close]]:!bg-[var(--raised)] max-h-[94svh] gap-0 rounded-t-[28px] p-0 md:max-h-[88dvh] md:!w-[min(640px,calc(100vw-3rem))]"
      >
        <div className="scrollbar-hide min-h-0 flex-1 overflow-y-auto p-3 md:p-4">
          {/* Герой: хто, що, коли, скільки — у тоні лікаря */}
          <div
            className="tint-c rounded-[22px] p-4 md:p-5"
            style={{ "--c": doctorColor(appointment.doctor).border } as React.CSSProperties}
          >
            <div className="flex min-h-9 items-center gap-2 pr-12">
              <motion.span
                key={status}
                variants={springPop}
                initial="hidden"
                animate="visible"
                className="rounded-full px-3 py-1.5 text-[13px] font-medium leading-none"
                style={{ background: statusStyle(status).bg, color: statusStyle(status).text }}
              >
                {status}
              </motion.span>
              <span className="text-[14px] text-[var(--ink-2)]">{doctorShortName(appointment.doctor)}</span>
            </div>

            <SheetTitle className="display mt-4 !text-[34px]">
              <b>{appointment.pet}</b>
            </SheetTitle>
            <p className="mt-1 text-[15px] text-[var(--ink-2)]">{petInfo}</p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {parseServices(appointment.service).map((s) => (
                <span key={s} className="rounded-full bg-[var(--raised)] px-3 py-1.5 text-[14px] leading-tight text-[var(--ink)]">
                  {s}
                </span>
              ))}
            </div>

            <div className="mt-6 flex items-end justify-between gap-3">
              <div>
                <div className="num text-[28px] text-[var(--ink)]">
                  {appointment.start}–{appointment.end}
                </div>
                <div className="mt-1.5 text-[14px] text-[var(--ink-2)]">
                  {formatTitle(new Date(appointment.date + "T12:00:00"))} · {durationLabel(durMins)}
                </div>
              </div>
              {canSeePrices && appointment.price > 0 && (
                <span className="shrink-0 rounded-full bg-[var(--teal)] px-4 py-2 text-[16px] font-semibold text-[var(--on-teal)]">
                  {Number(appointment.price).toLocaleString("uk-UA")} ₴
                </span>
              )}
            </div>
          </div>

          {/* Клієнт + дзвінок одним дотиком */}
          <div className="bento mt-2 flex items-center gap-3 !rounded-[22px] p-4">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[17px] font-semibold text-[var(--ink)]">{appointment.client}</div>
              <div className="mt-0.5 text-[15px] text-[var(--ink-2)]">{appointment.phone}</div>
              {appointment.address && (
                <div className="mt-0.5 text-[14px] text-[var(--muted-col)]">{appointment.address}</div>
              )}
            </div>
            <a href={`tel:${appointment.phone}`} className="pill pill-dark">
              <Phone className="size-[17px]" />
              Подзвонити
            </a>
          </div>

          {appointment.comment && (
            <div className="tint-sand mt-2 rounded-[22px] p-4 text-[15px] leading-relaxed text-[var(--ink)]">
              <div className="mb-0.5 text-[13px] text-[var(--ink-2)]">Коментар</div>
              {appointment.comment}
            </div>
          )}

          {/* Швидка зміна статусу */}
          <div className="bento mt-2 !rounded-[22px] p-4">
            <div className="mb-2.5 text-[13px] text-[var(--ink-2)]">Статус прийому</div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-label="Статус прийому">
              {STATUSES.map((s) => {
                const active = status === s
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={active}
                    disabled={savingStatus}
                    onClick={() => handleStatusChange(s)}
                    className={`pill !px-2 ${active ? "pill-dark" : "pill-white"}`}
                  >
                    <StatusMark status={s} />
                    {s}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Дії — закріплені знизу */}
        <div
          className="shrink-0 border-t border-[var(--line)] px-3 pt-3 md:px-4"
          style={{ paddingBottom: "max(env(safe-area-inset-bottom), 14px)" }}
        >
          {canDelete && confirmDelete ? (
            <div role="alertdialog" aria-label="Підтвердження видалення">
              <p className="mb-3 text-center text-[15px] text-[var(--ink)]">Видалити запис назавжди?</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setConfirmDelete(false)} className="pill">
                  Залишити
                </button>
                <button type="button" disabled={deleting} onClick={handleDelete} className="pill pill-danger">
                  <Trash2 className="size-[17px]" />
                  {deleting ? "Видаляю…" : "Видалити"}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button type="button" onClick={() => { onClose(); onEdit({ ...appointment, status }) }} className="pill flex-1 !px-3">
                <Pencil className="size-[17px]" />
                Редагувати
              </button>
              <button type="button" onClick={() => { onClose(); onDuplicate(appointment) }} className="pill flex-1 !px-3">
                <Repeat2 className="size-[18px]" />
                Повторити
              </button>
              {canDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Видалити запис"
                  title="Видалити запис"
                  className="icon-btn !size-11 !bg-[var(--red-bg)] text-[var(--red)]"
                >
                  <Trash2 className="size-[18px]" />
                </button>
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
