"use client"

import { useState, useMemo, useEffect } from "react"
import { motion } from "motion/react"
import { useCalendarContext } from "@/context/calendar"
import { fadeInUp } from "@/lib/motion"
import { phoneMatches, hasDigits, digitsOnly } from "@/lib/phone"
import { deleteAppointments, updateClientFields } from "@/lib/appointments"
import { isoDate } from "@/lib/utils-app"
import { buildClients, ClientEntry } from "@/lib/clients"
import { Appointment } from "@/types"
import { doctorShortName } from "@/lib/doctors"
import { EmptyState, Highlight, PageHeader, Pills, SearchField, plural } from "@/components/kit"
import { StatusMark } from "@/components/calendar/StatusMark"
import { CalendarClock, ChevronDown, Check, Copy, Lock, Pencil, Phone, PawPrint, SearchX, Trash2 } from "lucide-react"

/** Міжнародний номер для укр. телефонів: 0XXXXXXXXX → 380XXXXXXXXX. */
function intlNumber(phone: string) {
  const d = digitsOnly(phone)
  return d.length === 10 && d.startsWith("0") ? "38" + d : d
}

/** Посилання на чат у Viber (укр. номери, формат +380…). */
function viberLink(phone: string) {
  return `viber://chat?number=%2B${intlNumber(phone)}`
}

/** Майбутній/активний візит — дата ≥ сьогодні і не скасований/завершений. */
function isUpcoming(a: Appointment, today: string) {
  return a.date >= today && a.status !== "Скасовано" && a.status !== "Завершено"
}

export default function ClientsPage() {
  const { appointments, reload, canSeeClients, openDetailsAppt } = useCalendarContext()
  // Видалення картки клієнта (масове видалення історії) — доступне всім.
  const canDeleteClient = true
  const [query, setQuery] = useState("")
  // Дебаунсимо текст пошуку: інпут оновлюється миттєво (query), а важка
  // фільтрація списку йде по debouncedQuery — щоб не перебирати всіх клієнтів
  // на кожне натискання клавіші. ~150мс непомітно для ока, але прибирає лаг.
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const [scope, setScope] = useState<"all" | "upcoming" | "duplicates">("all")
  const [expanded, setExpanded] = useState<string | null>(null)
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null)
  const [deletingKey, setDeletingKey] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  // Редагування картки клієнта: ключ картки в режимі редагування + чернетка
  // спільних полів (ім'я/телефон/адреса). Зберігаємо в усіх записах клієнта.
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState({ client: "", phone: "", address: "" })
  const [savingEditKey, setSavingEditKey] = useState<string | null>(null)
  const [editError, setEditError] = useState("")
  const today = useMemo(() => isoDate(new Date()), [])

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query), 150)
    return () => clearTimeout(id)
  }, [query])

  const handleCopyPhone = async (key: string, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1500)
    } catch {
      /* clipboard недоступний — мовчки ігноруємо */
    }
  }

  const handleDeleteClient = async (key: string, history: Appointment[]) => {
    setDeletingKey(key)
    await deleteAppointments(history.map((a) => a.id))
    setDeletingKey(null)
    setConfirmDeleteKey(null)
    setExpanded(null)
    reload()
  }

  const startEdit = (key: string, c: ClientEntry) => {
    setEditingKey(key)
    setEditDraft({ client: c.client, phone: c.phone, address: c.last.address })
    setEditError("")
    setConfirmDeleteKey(null)
  }

  const cancelEdit = () => {
    setEditingKey(null)
    setEditError("")
  }

  const handleSaveEdit = async (key: string, history: Appointment[]) => {
    const client = editDraft.client.trim()
    const phone = editDraft.phone.trim()
    const address = editDraft.address.trim()
    if (!client) {
      setEditError("Вкажіть ім'я клієнта.")
      return
    }
    if (!phone) {
      setEditError("Вкажіть телефон.")
      return
    }
    setSavingEditKey(key)
    setEditError("")
    const { error } = await updateClientFields(history.map((a) => a.id), { client, phone, address })
    setSavingEditKey(null)
    if (error) {
      setEditError(error.message)
      return
    }
    setEditingKey(null)
    setExpanded(null)
    reload()
  }

  const allClients = useMemo(() => buildClients(appointments, today), [appointments, today])
  const duplicatesCount = allClients.filter((client) => client.duplicateCount > 1).length
  const upcomingClients = allClients.filter((client) => client.upcomingCount > 0).length

  const filtered = useMemo(() => {
    const raw = debouncedQuery.trim()
    const base = scope === "duplicates"
      ? allClients.filter((client) => client.duplicateCount > 1)
      : scope === "upcoming"
        ? allClients.filter((client) => client.upcomingCount > 0)
        : allClients

    if (!raw) return base
    const q = raw.toLowerCase()
    return base.filter((c) => {
      // Текстовий матч — ім'я клієнта / клички тварин.
      const text = [c.client, ...[...c.pets.keys()]].join(" ").toLowerCase().includes(q)
      // Телефонний матч — нормалізований номер (формат вводу не важливий).
      const phone = hasDigits(raw) && phoneMatches(c.phone, raw)
      return text || phone
    })
  }, [allClients, debouncedQuery, scope])

  const toggle = (key: string) => setExpanded((prev) => (prev === key ? null : key))

  if (!canSeeClients) {
    return (
      <>
        <PageHeader light="База" strong="клієнтів" />
        <EmptyState
          icon={<Lock className="size-6" />}
          title="Доступ обмежено"
          text="База клієнтів доступна лише лікарям. Зверніться до головного лікаря."
        />
      </>
    )
  }

  return (
    <div className="flex flex-col gap-2.5 md:gap-4">
      <PageHeader light="База" strong="клієнтів" />
      <SearchField value={query} onChange={setQuery} placeholder="Ім'я, кличка або телефон" />
      <Pills
        label="Показати"
        value={scope}
        onChange={setScope}
        className="-mx-4 px-4 md:mx-0 md:px-0"
        items={[
          { key: "all", label: "Усі", count: allClients.length },
          { key: "upcoming", label: "З візитом", count: upcomingClients },
          { key: "duplicates", label: "Дублі", count: duplicatesCount },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<SearchX className="size-6" />}
          title={query ? "Нікого не знайдено" : scope === "duplicates" ? "Дублів немає" : "Тут поки порожньо"}
          text={query ? "Спробуйте частину імені, кличку або останні цифри номера." : undefined}
        />
      ) : (
        <motion.div
          variants={fadeInUp}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 items-start gap-2 md:grid-cols-2 md:gap-3 xl:grid-cols-3"
        >
          {filtered.map((c) => {
            const key = `${c.client}-${c.phone}`
            const isOpen = expanded === key
            const initials = c.client.trim().split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
            const pets = [...c.pets.entries()]
            // Важкі сортування історії потрібні лише в розгорнутій картці —
            // рахуємо їх ліниво (isOpen), а не для кожного клієнта на рендері.
            // К-сть майбутніх візитів для бейджа вже є в c.upcomingCount.
            const sortedHistory = isOpen
              ? [...c.history].sort((a, b) =>
                  `${b.date} ${b.start}`.localeCompare(`${a.date} ${a.start}`)
                )
              : []
            // Майбутні візити — окремим блоком зверху (від найближчого).
            const upcoming = sortedHistory.filter((a) => isUpcoming(a, today)).reverse()
            const past = sortedHistory.filter((a) => !isUpcoming(a, today))

            return (
              <article key={key} className={`bento !rounded-[24px] ${isOpen ? "" : "cv-auto"}`}>
                <button
                  type="button"
                  onClick={() => toggle(key)}
                  aria-expanded={isOpen}
                  aria-controls={`client-details-${key}`}
                  className="flex w-full cursor-pointer items-center gap-3 p-3.5 text-left"
                >
                  <span
                    className={`${avatarTint(c.client)} grid size-12 shrink-0 place-items-center rounded-full text-[15px] font-medium text-[var(--ink)]`}
                    aria-hidden="true"
                  >
                    {initials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold leading-tight text-[var(--ink)]">
                      <Highlight text={c.client} query={debouncedQuery} />
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 text-[14px] leading-tight text-[var(--ink-2)]">
                      <PawPrint className="size-3.5 shrink-0 text-[var(--muted-col)]" />
                      <span className="truncate">
                        <Highlight text={pets.map(([name]) => name).join(", ")} query={debouncedQuery} />
                      </span>
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    {c.upcomingCount > 0 && (
                      <span className="flex items-center gap-1 rounded-full bg-[var(--green-bg)] px-2 py-1 text-[12px] font-medium leading-none text-[var(--green)]">
                        <CalendarClock className="size-3" />
                        {c.upcomingCount}
                      </span>
                    )}
                    {c.duplicateCount > 1 ? (
                      <span className="rounded-full bg-[var(--amber-bg)] px-2 py-1 text-[12px] font-medium leading-none text-[var(--amber)]">дубль</span>
                    ) : (
                      <span className="text-[13px] text-[var(--muted-col)]">
                        {c.visits} {plural(c.visits, "візит", "візити", "візитів")}
                      </span>
                    )}
                  </span>
                  <ChevronDown className={`size-5 shrink-0 text-[var(--muted-col)] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                </button>

                {isOpen && (
                  <div id={`client-details-${key}`} className="flex flex-col gap-2 px-2 pb-2">
                    {editingKey === key ? (
                      <div className="rounded-[18px] bg-[var(--raised)] p-4">
                        <div className="flex flex-col gap-3">
                          <label className="field-label">
                            Ім&apos;я
                            <input
                              value={editDraft.client}
                              onChange={(e) => setEditDraft((d) => ({ ...d, client: e.target.value }))}
                              className="field"
                            />
                          </label>
                          <label className="field-label">
                            Телефон
                            <input
                              type="tel"
                              inputMode="tel"
                              value={editDraft.phone}
                              onChange={(e) => setEditDraft((d) => ({ ...d, phone: e.target.value }))}
                              className="field"
                              placeholder="0XXXXXXXXX"
                            />
                          </label>
                          <label className="field-label">
                            <span>Адреса <span className="font-normal text-[var(--muted-col)]">необов&apos;язково</span></span>
                            <input
                              value={editDraft.address}
                              onChange={(e) => setEditDraft((d) => ({ ...d, address: e.target.value }))}
                              className="field"
                            />
                          </label>
                        </div>
                        <p className="mt-3 text-[13px] text-[var(--muted-col)]">
                          Зміниться в усіх записах клієнта ({c.visits}).
                        </p>
                        {editError && <p role="alert" className="mt-2 text-[14px] font-medium text-[var(--red)]">{editError}</p>}
                        <div className="mt-3 flex gap-2">
                          <button type="button" onClick={cancelEdit} className="pill flex-1">Скасувати</button>
                          <button
                            type="button"
                            disabled={savingEditKey === key}
                            onClick={() => handleSaveEdit(key, c.history)}
                            className="pill pill-dark flex-1"
                          >
                            {savingEditKey === key ? "Зберігаю…" : "Зберегти"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-[18px] bg-[var(--raised)] p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[18px] font-semibold text-[var(--ink)]">{c.phone}</div>
                            {c.last.address && <div className="mt-0.5 text-[14px] text-[var(--ink-2)]">{c.last.address}</div>}
                          </div>
                          <button type="button" onClick={() => startEdit(key, c)} aria-label={`Редагувати картку ${c.client}`} className="icon-btn">
                            <Pencil className="size-4" />
                          </button>
                        </div>
                        {c.duplicateCount > 1 && (
                          <p className="mt-2 text-[13px] text-[var(--amber)]">
                            Можливий дубль: {c.duplicateReason}, {c.duplicateCount} {plural(c.duplicateCount, "клієнт", "клієнти", "клієнтів")}
                          </p>
                        )}
                        <div className="mt-3 grid grid-cols-4 gap-1.5">
                          <a href={`tel:${c.phone}`} aria-label={`Подзвонити ${c.client}`} className="pill pill-dark !px-0">
                            <Phone className="size-[18px]" />
                          </a>
                          <a href={viberLink(c.phone)} aria-label={`Написати ${c.client} у Viber`} className="pill !px-0">Viber</a>
                          <a href={`sms:${c.phone}`} aria-label={`SMS ${c.client}`} className="pill !px-0">SMS</a>
                          <button type="button" onClick={() => handleCopyPhone(key, c.phone)} aria-label="Скопіювати телефон" className="pill !px-0">
                            {copiedKey === key ? <Check className="size-[18px] text-[var(--green)]" /> : <Copy className="size-[18px]" />}
                          </button>
                        </div>
                      </div>
                    )}

                    {pets.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {pets.map(([name, animal]) => (
                          <span key={name} className="tint-lav inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[14px] text-[var(--ink)]">
                            <PawPrint className="size-4" />
                            <span className="font-medium">{name}</span>
                            {animal && animal !== name && <span className="text-[var(--ink-2)]">{animal}</span>}
                          </span>
                        ))}
                      </div>
                    )}

                    {upcoming.length > 0 && (
                      <VisitList title="Заплановано" tint="tint-mint" visits={upcoming} onOpen={openDetailsAppt} />
                    )}
                    {past.length > 0 && (
                      <VisitList title="Історія" tint="bg-[var(--raised)]" visits={past} onOpen={openDetailsAppt} />
                    )}

                    {canDeleteClient && (
                      confirmDeleteKey === key ? (
                        <div className="rounded-[18px] bg-[var(--raised)] p-4">
                          <p className="mb-3 text-center text-[14px] text-[var(--ink)]">
                            Видалити клієнта й усі його записи ({c.visits})? Повернути їх не вийде.
                          </p>
                          <div className="flex gap-2">
                            <button type="button" onClick={() => setConfirmDeleteKey(null)} className="pill flex-1">Залишити</button>
                            <button
                              type="button"
                              disabled={deletingKey === key}
                              onClick={() => handleDeleteClient(key, c.history)}
                              className="pill pill-danger flex-1"
                            >
                              {deletingKey === key ? "Видаляю…" : "Видалити"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button type="button" onClick={() => setConfirmDeleteKey(key)} className="pill !bg-transparent !text-[var(--red)]">
                          <Trash2 className="size-4" />
                          Видалити клієнта
                        </button>
                      )
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </motion.div>
      )}
    </div>
  )
}

// Стабільний пастельний тон аватара — за іменем, щоб картка не «мигала» кольором.
const AVATAR_TINTS = ["bg-[var(--lav-2)]", "bg-[var(--rose-2)]", "bg-[var(--sky-2)]", "bg-[var(--mint-2)]", "bg-[var(--sand-2)]"]
function avatarTint(name: string) {
  let sum = 0
  for (const ch of name) sum += ch.charCodeAt(0)
  return `${AVATAR_TINTS[sum % AVATAR_TINTS.length]} !text-[#16191d]`
}

const VISITS_PREVIEW = 5

// Список візитів клієнта; довга історія згорнута до останніх п'яти.
function VisitList({
  title,
  tint,
  visits,
  onOpen,
}: {
  title: string
  tint: string
  visits: Appointment[]
  onOpen: (a: Appointment) => void
}) {
  const [all, setAll] = useState(false)
  const shown = all ? visits : visits.slice(0, VISITS_PREVIEW)
  return (
    <div className={`${tint} rounded-[18px] px-4 py-3`}>
      <div className="pb-1 text-[13px] text-[var(--ink-2)]">
        {title} · {visits.length}
      </div>
      <ul className="divide-y divide-[var(--line)]">
        {shown.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => onOpen(a)} className="flex w-full cursor-pointer items-center gap-3 py-2.5 text-left">
              <span className="w-[74px] shrink-0">
                <span className="block text-[14px] font-medium leading-tight text-[var(--ink)]">
                  {new Date(a.date + "T12:00:00").toLocaleDateString("uk-UA", { day: "numeric", month: "short" })}
                </span>
                <span className="text-[13px] text-[var(--muted-col)]">{a.start}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] text-[var(--ink)]">{a.service}</span>
                <span className="block truncate text-[13px] text-[var(--ink-2)]">{a.pet} · {doctorShortName(a.doctor)}</span>
              </span>
              <StatusMark status={a.status} />
            </button>
          </li>
        ))}
      </ul>
      {visits.length > VISITS_PREVIEW && (
        <button type="button" onClick={() => setAll((v) => !v)} className="min-h-11 w-full cursor-pointer text-[14px] font-medium text-[var(--ink)]">
          {all ? "Згорнути" : `Показати всі ${visits.length}`}
        </button>
      )}
    </div>
  )
}
