"use client"

import { useState, useEffect } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Appointment, AppointmentStatus } from "@/types"
import { TriangleAlert } from "lucide-react"
import { StatusMark } from "@/components/calendar/StatusMark"
import { DOCTORS, doctorColor, doctorShortName } from "@/lib/doctors"
import { STATUSES } from "@/lib/status"
import { parseServices, joinServices } from "@/lib/services"
import { DURATIONS } from "@/lib/constants"
import { isoDate, minutesFromTime, timeFromMinutes } from "@/lib/utils-app"
import { fadeInUp, staggerContainer, staggerItem } from "@/lib/motion"
import { createAppointment, updateAppointment } from "@/lib/appointments"
import { ServicePicker } from "@/components/appointment/ServicePicker"
import { ClientPicker, ClientPick } from "@/components/appointment/ClientPicker"

type Props = {
  open: boolean
  onClose: () => void
  onSaved: () => void
  selectedDate: Date
  prefillTime?: string
  editing?: Appointment | null
  /** Запис-джерело для «Повторити»: форма префілиться його даними, але
   *  зберігається як НОВИЙ запис (на відміну від editing). */
  duplicating?: Appointment | null
  userId?: string
  /** Чи показувати/дозволяти вводити поле ціни. Усі ролі вписують ціну при записі. */
  canEditPrice?: boolean
  /** Усі записи — джерело для підтягування існуючого клієнта у новий запис. */
  appointments?: Appointment[]
}

export default function AppointmentForm({
  open,
  onClose,
  onSaved,
  selectedDate,
  prefillTime,
  editing,
  duplicating,
  userId,
  canEditPrice = true,
  appointments = [],
}: Props) {
  const [date, setDate] = useState("")
  const [start, setStart] = useState("09:00")
  const [duration, setDuration] = useState("30")
  const [client, setClient] = useState("")
  const [phone, setPhone] = useState("")
  const [pet, setPet] = useState("")
  const [animal, setAnimal] = useState("")
  const [age, setAge] = useState("")
  const [weight, setWeight] = useState("")
  const [address, setAddress] = useState("")
  const [services, setServices] = useState<string[]>([])
  const [price, setPrice] = useState("")
  const [doctor, setDoctor] = useState<string>(DOCTORS[0])
  const [status, setStatus] = useState<AppointmentStatus>("Заплановано")
  const [comment, setComment] = useState("")
  const [remind, setRemind] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState("")
  // Яке з полів клієнта зараз у фокусі — керує показом випадного автодоповнення
  // існуючих клієнтів під полем «Клієнт» / «Телефон».
  const [focusedField, setFocusedField] = useState<"name" | "phone" | null>(null)
  // Інкрементується на кожен reset форми → ремоунтить ServicePicker, щоб його
  // лінивий operationsOpen перечитав свіжозаповнений services (див. нижче).
  const [pickerKey, setPickerKey] = useState(0)

  // Reset form when opened
  useEffect(() => {
    if (!open) return

    const timer = window.setTimeout(() => {
      setFormError("")
      setPickerKey((k) => k + 1)
      // Джерело префілу: при редагуванні — сам запис, при «Повторити» — копія.
      // Різниця в збереженні: editing → update, duplicating → create (нижче).
      const source = editing ?? duplicating
      if (source) {
        const durMins = String(
          minutesFromTime(source.end) - minutesFromTime(source.start)
        )
        setDate(source.date)
        setStart(source.start)
        setDuration(durMins)
        setClient(source.client)
        setPhone(source.phone)
        setPet(source.pet)
        setAnimal(source.animal)
        setAge(source.age)
        setWeight(source.weight)
        setAddress(source.address)
        setServices(parseServices(source.service))
        setPrice(source.price ? String(source.price) : "")
        setDoctor(source.doctor)
        // Копія — це новий майбутній прийом, тож статус скидаємо на «Заплановано»
        // (не успадковуємо «Завершено»/«Скасовано» зі старого запису).
        setStatus(editing ? editing.status : "Заплановано")
        setComment(source.comment)
        setRemind(source.remind)
      } else {
        setDate(isoDate(selectedDate))
        setStart(prefillTime || "09:00")
        setDuration("30")
        setClient("")
        setPhone("")
        setPet("")
        setAnimal("")
        setAge("")
        setWeight("")
        setAddress("")
        setServices([])
        setPrice("")
        setDoctor(DOCTORS[0])
        setStatus("Заплановано")
        setComment("")
        setRemind(true)
      }
    }, 0)

    return () => window.clearTimeout(timer)
  }, [open, editing, duplicating, selectedDate, prefillTime])

  // Підтягування існуючого клієнта: заповнюємо контакти, а за наявності —
  // дані обраної тварини (вид/вік/вага з її останнього візиту). Поля лишаються
  // редагованими. Пусті значення з пікера не затирають уже введене.
  const handlePickClient = (pick: ClientPick) => {
    setClient(pick.client)
    setPhone(pick.phone)
    setAddress(pick.address)
    if (pick.pet !== undefined) setPet(pick.pet)
    if (pick.animal !== undefined) setAnimal(pick.animal)
    if (pick.age !== undefined) setAge(pick.age)
    if (pick.weight !== undefined) setWeight(pick.weight)
    // Закриваємо список після вибору — інакше він перевідкриється на нове значення.
    setFocusedField(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError("")

    if (services.length === 0) {
      setFormError("Оберіть хоча б одну послугу")
      return
    }

    setSaving(true)

    const endTime = timeFromMinutes(minutesFromTime(start) + Number(duration || 30))
    const payload = {
      date,
      start_time: start,
      end_time: endTime,
      client: client.trim(),
      phone: phone.trim(),
      pet: pet.trim(),
      animal: (animal || pet).trim(),
      age: age.trim(),
      weight: weight.trim(),
      address: address.trim(),
      service: joinServices(services),
      doctor,
      status,
      comment: comment.trim(),
      created_by: userId,
      remind,
      // Ціну вписують усі ролі (асистенти записують клієнтів). Доступ до
      // загальної картини коштів (аналітика) лишається лише в head — це
      // контролюється окремо й цього payload не стосується.
      ...(canEditPrice ? { price: Number(price) || 0 } : {}),
    }

    let err: Error | null
    if (editing) {
      // Якщо при редагуванні змінили дату/час або щойно увімкнули нагадування —
      // скидаємо reminded_at, щоб нагадування надіслалось (заново) на новий час.
      const timeChanged = editing.date !== date || editing.start !== start
      const remindToggledOn = remind && !editing.remind
      const editPayload =
        remind && (timeChanged || remindToggledOn)
          ? { ...payload, reminded_at: null, client_reminded_at: null }
          : payload
      const res = await updateAppointment(editing.id, editPayload)
      err = res.error
    } else {
      const res = await createAppointment(payload)
      err = res.error
    }

    setSaving(false)

    if (err) {
      setFormError("Помилка: " + err.message)
      return
    }

    onSaved()
    onClose()
  }

  // Перетин із іншими записами того ж лікаря. Лише попередження: накладки іноді
  // навмисні (стаціонар, крапельниця), тож збереження не блокуємо.
  const startMins = minutesFromTime(start)
  const endMins = startMins + Number(duration || 30)
  const conflict = appointments.find(
    (a) =>
      a.id !== editing?.id &&
      a.date === date &&
      a.doctor === doctor &&
      a.status !== "Скасовано" &&
      minutesFromTime(a.start) < endMins &&
      minutesFromTime(a.end) > startMins
  )
  // Старі записи можуть мати тривалість поза списком — показуємо її окремим чипом.
  const durationOptions = DURATIONS.some((d) => d.value === duration)
    ? DURATIONS
    : [...DURATIONS, { label: `${duration} хв`, value: duration }]

  const optional = <span className="font-normal text-[var(--muted-col)]">необов&apos;язково</span>
  const sectionClass = "bento !rounded-[24px] p-4 md:p-5"
  const gridClass = "grid min-w-0 gap-4 md:grid-cols-2"

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        side="bottom"
        // На телефоні форма на весь екран: хрестик опускаємо нижче статус-бара
        // (у PWA з viewport-fit=cover інакше він під годинником/Dynamic Island).
        className="sheet-viewport inset-0 gap-0 rounded-none p-0 [&>[data-slot=sheet-close]]:top-[max(env(safe-area-inset-top),0.75rem)] md:inset-auto md:!w-[min(820px,calc(100vw-3rem))] md:[&>[data-slot=sheet-close]]:top-3"
      >
        <SheetHeader className="shrink-0 px-5 pb-3 pt-[max(env(safe-area-inset-top),1.1rem)] md:px-6">
          <SheetTitle className="display !text-[28px]">
            {editing ? "Редагувати" : "Новий"} <b>запис</b>
          </SheetTitle>
        </SheetHeader>

        <motion.form
          id="appointment-form"
          onSubmit={handleSubmit}
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="scrollbar-hide flex min-w-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden px-3 pb-4 md:px-4"
        >
          <motion.section variants={staggerItem} className={sectionClass}>
            <h3 className="mb-3 text-[17px] font-semibold">Клієнт</h3>
            <div className={gridClass}>
              <label className="field-label">
                Ім&apos;я
                <div className="relative w-full min-w-0">
                  <input
                    type="text"
                    required
                    value={client}
                    onChange={(e) => setClient(e.target.value)}
                    onFocus={() => setFocusedField("name")}
                    onBlur={() => setFocusedField(null)}
                    placeholder="Почніть вводити — знайдемо в базі"
                    autoComplete="off"
                    className="field"
                  />
                  {/* Підтягнути існуючого клієнта — лише при створенні нового запису. */}
                  {!editing && focusedField === "name" && (
                    <ClientPicker appointments={appointments} query={client} mode="name" onPick={handlePickClient} />
                  )}
                </div>
              </label>

              <label className="field-label">
                Телефон
                <div className="relative w-full min-w-0">
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    onFocus={() => setFocusedField("phone")}
                    onBlur={() => setFocusedField(null)}
                    placeholder="+380671112233"
                    autoComplete="off"
                    className="field"
                  />
                  {!editing && focusedField === "phone" && (
                    <ClientPicker appointments={appointments} query={phone} mode="phone" onPick={handlePickClient} />
                  )}
                </div>
              </label>

              <label className="field-label md:col-span-2">
                <span>Адреса {optional}</span>
                <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="вул. Шевченка, 12, кв. 5" className="field" />
              </label>
            </div>
          </motion.section>

          <motion.section variants={staggerItem} className={sectionClass}>
            <h3 className="mb-3 text-[17px] font-semibold">Тварина</h3>
            <div className="grid grid-cols-2 gap-4">
              <label className="field-label">
                Кличка
                <input type="text" required value={pet} onChange={(e) => setPet(e.target.value)} placeholder="Рекс" className="field" />
              </label>
              <label className="field-label">
                Вид, порода
                <input type="text" value={animal} onChange={(e) => setAnimal(e.target.value)} placeholder="собака, лабрадор" className="field" />
              </label>
              <label className="field-label">
                Вік
                <input type="text" required value={age} onChange={(e) => setAge(e.target.value)} placeholder="3 роки" className="field" />
              </label>
              <label className="field-label">
                Вага
                <input type="text" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="4.2 кг" className="field" />
              </label>
            </div>
          </motion.section>

          <motion.section variants={staggerItem} className={sectionClass}>
            <h3 className="mb-3 text-[17px] font-semibold">Прийом</h3>
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-2 gap-4">
                {/* inline-flex: iOS Safari інакше не центрує дату/час по вертикалі */}
                <label className="field-label">
                  Дата
                  <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="field !inline-flex items-center" />
                </label>
                <label className="field-label">
                  Початок
                  <input type="time" required value={start} onChange={(e) => setStart(e.target.value)} className="field !inline-flex items-center" />
                </label>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-[13px]">
                  <span className="font-medium text-[var(--ink-2)]">Тривалість</span>
                  <span className="text-[var(--muted-col)]">до {timeFromMinutes(endMins)}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" role="group" aria-label="Тривалість">
                  {durationOptions.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      aria-pressed={duration === d.value}
                      onClick={() => setDuration(d.value)}
                      className={`pill !px-2 ${duration === d.value ? "pill-dark" : "pill-white"}`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[13px] font-medium text-[var(--ink-2)]">Відповідальний лікар</div>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" role="group" aria-label="Відповідальний лікар">
                  {DOCTORS.map((d) => {
                    const active = doctor === d
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDoctor(d)}
                        className={`pill !gap-1.5 !px-2 ${active ? "pill-dark" : "pill-white"}`}
                      >
                        <span className="size-2.5 rounded-full" style={{ background: doctorColor(d).border }} />
                        {doctorShortName(d)}
                      </button>
                    )
                  })}
                </div>
                {conflict && (
                  <p role="status" className="mt-2.5 flex items-start gap-2 rounded-[16px] bg-[var(--amber-bg)] px-3.5 py-3 text-[14px] leading-snug text-[var(--ink)]">
                    <TriangleAlert className="mt-px size-[17px] shrink-0 text-[var(--amber)]" />
                    <span>
                      {doctorShortName(doctor)} вже має запис {conflict.start}–{conflict.end}: {conflict.pet}, {conflict.client}. Зберегти все одно можна.
                    </span>
                  </p>
                )}
              </div>

              {/* key міняється при відкритті іншого запису (id) — ServicePicker
                  ремоунтиться й лінивий ініціалізатор operationsOpen перечитує вже
                  заповнений services (форма заповнює його після відкриття). */}
              <ServicePicker key={pickerKey} services={services} setServices={setServices} />

              <div>
                <div className="mb-2 text-[13px] font-medium text-[var(--ink-2)]">Статус</div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-label="Статус">
                  {STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={status === s}
                      onClick={() => setStatus(s)}
                      className={`pill !px-2 ${status === s ? "pill-dark" : "pill-white"}`}
                    >
                      <StatusMark status={s} />
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Нагадування вмикає дві розсилки (cron + Edge Functions):
                  push лікарю за 5 хв (send-reminders) і Telegram клієнту за
                  2 год (send-client-reminders). Увімкнено за замовчуванням. */}
              <label className="relative flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-[20px] bg-[var(--raised)] px-4 py-3">
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium text-[var(--ink)]">Нагадати про прийом</span>
                  <span className="mt-0.5 block text-[13px] text-[var(--muted-col)]">Клієнту за 2 години в Telegram, лікарю за 5 хв</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={remind}
                  onChange={(e) => setRemind(e.target.checked)}
                  className="peer sr-only"
                />
                <span className="relative h-7 w-12 shrink-0 rounded-full bg-[var(--uv-gray-300)] transition-colors after:absolute after:left-[3px] after:top-[3px] after:size-[22px] after:rounded-full after:bg-white after:transition-transform peer-checked:bg-[var(--mint-2)] peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2" />
              </label>
            </div>
          </motion.section>

          <motion.section variants={staggerItem} className={sectionClass}>
            <h3 className="mb-3 text-[17px] font-semibold">Оплата і коментар</h3>
            <div className="flex flex-col gap-4">
              {canEditPrice && (
                <label className="field-label">
                  <span>Ціна, ₴ {optional}</span>
                  <input type="number" inputMode="numeric" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" className="field" />
                </label>
              )}
              <label className="field-label">
                <span>Коментар {optional}</span>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Особливості тварини, побажання власника"
                  className="field !h-auto min-h-[92px] resize-y py-3"
                />
              </label>
            </div>
          </motion.section>
        </motion.form>

        {/* Футер поза скрол-областю: помилка видна поруч із кнопкою збереження,
            навіть коли форма прокручена до кінця. */}
        <div
          className="shrink-0 border-t border-[var(--line)] px-3 pt-3 md:px-4"
          style={{ paddingBottom: "max(env(safe-area-inset-bottom), 14px)" }}
        >
          <AnimatePresence>
            {formError && (
              <motion.p
                role="alert"
                variants={fadeInUp}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="mb-3 rounded-[16px] bg-[var(--red-bg)] px-4 py-3 text-[14px] font-medium text-[var(--red)]"
              >
                {formError}
              </motion.p>
            )}
          </AnimatePresence>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="pill !min-h-12">
              Закрити
            </button>
            <button type="submit" form="appointment-form" disabled={saving} className="pill pill-dark !min-h-12 flex-1">
              {saving ? "Зберігаю…" : "Зберегти запис"}
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
