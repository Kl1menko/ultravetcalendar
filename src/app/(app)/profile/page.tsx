"use client"

import { FormEvent, useMemo, useState } from "react"
import { BarChart3, Cat, ChevronRight, Dog, LogOut, Shield } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { useCalendarContext } from "@/context/calendar"
import { PageHeader } from "@/components/kit"
import NotificationsCard from "@/components/NotificationsCard"
import ThemeToggle from "@/components/ThemeToggle"
import { rabiesCounts } from "@/lib/analytics"
import { canSeeAdmin, roleLabel } from "@/lib/doctors"
import { parseServices } from "@/lib/services"
import { supabase } from "@/lib/supabase"

function initials(name: string) {
  return name
    .split(/[\s()]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
}

function mostPopular(values: string[]) {
  if (!values.length) return "Немає даних"

  const counts = values.reduce<Record<string, number>>((acc, value) => {
    acc[value] = (acc[value] ?? 0) + 1
    return acc
  }, {})

  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Немає даних"
}

// Показники сказу за період (тиждень/місяць) з розбивкою на котів і собак.
// «other» — старі записи «Сказ» без виду тварини; показуємо лише якщо є.
function RabiesPeriod({
  label,
  data,
}: {
  label: string
  data: { cats: number; dogs: number; other: number; total: number }
}) {
  return (
    <div className="rounded-[18px] bg-[var(--raised)] p-4">
      <div className="flex items-end justify-between">
        <span className="text-[14px] text-[var(--ink-2)]">{label}</span>
        <span className="num text-[30px] text-[var(--ink)]">{data.total}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-[var(--ink-2)]">
        <span className="flex items-center gap-1.5"><Cat className="size-4" />Коти <b className="font-semibold text-[var(--ink)]">{data.cats}</b></span>
        <span className="flex items-center gap-1.5"><Dog className="size-4" />Собаки <b className="font-semibold text-[var(--ink)]">{data.dogs}</b></span>
        {data.other > 0 && (
          <span>Без виду <b className="font-semibold text-[var(--ink)]">{data.other}</b></span>
        )}
      </div>
    </div>
  )
}

type FormMessage = { ok: boolean; text: string } | null

function FormStatus({ message }: { message: FormMessage }) {
  if (!message) return null
  return (
    <p
      role={message.ok ? "status" : "alert"}
      className={`text-[14px] font-medium ${message.ok ? "text-[var(--green)]" : "text-[var(--red)]"}`}
    >
      {message.text}
    </p>
  )
}

export default function ProfilePage() {
  const router = useRouter()
  // user/role/currentDoctor — з єдиного джерела (AuthProvider через фасад).
  const { user, appointments, currentDoctor, role } = useCalendarContext()
  const metadata = user?.user_metadata ?? {}
  const metadataName =
    typeof metadata.display_name === "string"
      ? metadata.display_name
      : typeof metadata.full_name === "string"
        ? metadata.full_name
        : ""
  const fallbackName = user?.email?.split("@")[0] ?? "Користувач"
  const displayName = metadataName || fallbackName
  const currentDoctorName = currentDoctor

  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [nameMessage, setNameMessage] = useState<FormMessage>(null)
  const [passwordMessage, setPasswordMessage] = useState<FormMessage>(null)
  const [savingName, setSavingName] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const stats = useMemo(() => {
    const now = new Date()
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
    const ownAppointments = currentDoctorName
      ? appointments.filter((appointment) => appointment.doctor === currentDoctorName)
      : []

    return {
      total: ownAppointments.length,
      thisMonth: ownAppointments.filter((appointment) => appointment.date.startsWith(currentMonth)).length,
      service: mostPopular(ownAppointments.flatMap((appointment) => parseServices(appointment.service))),
    }
  }, [appointments, currentDoctorName])

  // Послуги зі сказу по всій клініці (усі лікарі разом) за поточний тиждень і
  // місяць, з розбивкою на котів і собак.
  const rabies = useMemo(() => rabiesCounts(appointments), [appointments])

  async function handleNameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedName = (nameDraft ?? displayName).trim()

    if (!trimmedName) {
      setNameMessage({ ok: false, text: "Вкажіть ім'я для відображення." })
      return
    }

    setSavingName(true)
    setNameMessage(null)

    const { error } = await supabase.auth.updateUser({
      data: { display_name: trimmedName },
    })

    setSavingName(false)
    if (error) {
      setNameMessage({ ok: false, text: error.message })
      return
    }

    setNameDraft(trimmedName)
    setNameMessage({ ok: true, text: "Ім'я оновлено." })
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (newPassword.length < 6) {
      setPasswordMessage({ ok: false, text: "Пароль має містити щонайменше 6 символів." })
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({ ok: false, text: "Паролі не збігаються." })
      return
    }

    setSavingPassword(true)
    setPasswordMessage(null)

    const { error } = await supabase.auth.updateUser({ password: newPassword })

    setSavingPassword(false)
    setPasswordMessage(error ? { ok: false, text: error.message } : { ok: true, text: "Пароль оновлено." })

    if (!error) {
      setNewPassword("")
      setConfirmPassword("")
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    await supabase.auth.signOut()
    router.replace("/login")
  }

  // Пункти керування, які раніше були в таб-меню. Цей блок — лише для адміна:
  // у нього аналітика й /admin прибрані з таб-бару (він ними як лікар не
  // користується) і живуть тут. Для head аналітика лишається тільки в таб-барі,
  // тож тут її не дублюємо.
  const isAdmin = canSeeAdmin(role)
  const managementLinks = isAdmin
    ? [
        { href: "/analytics", label: "Аналітика", desc: "Виручка, завантаженість, порівняння періодів", icon: BarChart3 },
        { href: "/admin", label: "Адміністрування", desc: "Користувачі, ролі, системні дані", icon: Shield },
      ]
    : []

  return (
    <div className="flex flex-col gap-2.5 md:gap-4">
      <PageHeader light="Мій" strong="профіль" />

      <div className="grid grid-cols-1 items-start gap-2.5 md:gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-2.5 md:gap-4">
          <section className="aurora aurora-card flex items-center gap-4 overflow-hidden rounded-[26px] p-5 text-white md:p-6">
            <div className="grid size-16 shrink-0 place-items-center rounded-full bg-white text-[22px] font-medium text-[#0a1046]">
              {initials(displayName)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[22px] font-semibold leading-tight">{displayName}</h2>
              <p className="mt-0.5 truncate text-[14px] text-white/85">{user?.email}</p>
              <p className="mt-2 inline-flex rounded-full bg-white/20 px-3 py-1 text-[13px] font-medium">{roleLabel(role)}</p>
            </div>
          </section>

          {!currentDoctorName && !isAdmin && (
            <p className="rounded-[20px] bg-[var(--amber-bg)] px-4 py-3 text-[14px] leading-relaxed text-[var(--amber)]">
              Цей акаунт не прив’язано до лікаря. Зверніться до головного лікаря, щоб додати ваш email у налаштування доступу.
            </p>
          )}

          {/* Статистика записів — лише для акаунтів, прив'язаних до лікаря:
              для решти показники завжди були б нульовими. */}
          {!isAdmin && currentDoctorName && (
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
              <div className="tint-lav flex min-h-[108px] flex-col justify-between rounded-[26px] p-4 md:p-5">
                <span className="text-[14px] text-[var(--ink-2)]">Моїх записів</span>
                <span className="num text-[32px] text-[var(--ink)]">{stats.total}</span>
              </div>
              <div className="tint-sky flex min-h-[108px] flex-col justify-between rounded-[26px] p-4 md:p-5">
                <span className="text-[14px] text-[var(--ink-2)]">Цього місяця</span>
                <span className="num text-[32px] text-[var(--ink)]">{stats.thisMonth}</span>
              </div>
              <div className="tint-mint col-span-2 flex min-w-0 flex-col justify-between gap-3 rounded-[26px] p-4 md:p-5">
                <span className="text-[14px] text-[var(--ink-2)]">Найчастіша послуга</span>
                <span className="text-[20px] font-semibold leading-tight text-[var(--ink)]">{stats.service}</span>
              </div>
            </div>
          )}

          {/* Послуги зі сказу по всій клініці (усіма лікарями разом), розбиті на
              котів і собак. Для адміна ховаємо разом з рештою показників. */}
          {!isAdmin && (
            <section className="tint-rose rounded-[26px] p-2">
              <h2 className="px-3 pb-3 pt-2.5 text-[18px] font-semibold text-[var(--ink)]">
                Сказ <span className="text-[14px] font-normal text-[var(--ink-2)]">по всій клініці</span>
              </h2>
              <div className="grid gap-2 sm:grid-cols-2">
                <RabiesPeriod label="За тиждень" data={rabies.week} />
                <RabiesPeriod label="За місяць" data={rabies.month} />
              </div>
            </section>
          )}

          {managementLinks.length > 0 && (
            <section className="grid gap-2.5 sm:grid-cols-2 md:gap-4">
              {managementLinks.map((link, i) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`${i === 0 ? "tint-sky" : "tint-sand"} flex items-center gap-3 rounded-[26px] p-4 transition-transform active:scale-[0.98] md:p-5`}
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--raised)] text-[var(--ink)]">
                    <link.icon className="size-5" strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold text-[var(--ink)]">{link.label}</span>
                    <span className="block text-[13px] leading-snug text-[var(--ink-2)]">{link.desc}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-[var(--ink-2)]" />
                </Link>
              ))}
            </section>
          )}

          <NotificationsCard authorName={displayName} />
        </div>

        <div className="flex min-w-0 flex-col gap-2.5 md:gap-4">
          <section className="bento p-5 md:p-6">
            <h2 className="mb-4 text-[18px] font-semibold text-[var(--ink)]">Оформлення</h2>
            <ThemeToggle />
          </section>

          <section className="bento p-5 md:p-6">
            <h2 className="mb-4 text-[18px] font-semibold text-[var(--ink)]">Ім’я</h2>
            <form className="flex flex-col gap-3" onSubmit={handleNameSubmit}>
              <label className="field-label">
                Як вас бачать колеги
                <input
                  value={nameDraft ?? displayName}
                  onChange={(event) => setNameDraft(event.target.value)}
                  autoComplete="name"
                  className="field"
                />
              </label>
              <FormStatus message={nameMessage} />
              <button
                type="submit"
                className="pill pill-dark w-full"
                disabled={savingName || nameDraft === null || nameDraft.trim() === displayName}
              >
                {savingName ? "Зберігаю…" : "Зберегти ім’я"}
              </button>
            </form>
          </section>

          <section className="bento p-5 md:p-6">
            <h2 className="mb-4 text-[18px] font-semibold text-[var(--ink)]">Пароль</h2>
            <form className="flex flex-col gap-3" onSubmit={handlePasswordSubmit}>
              <label className="field-label">
                Новий пароль, від 6 символів
                <input
                  type="password"
                  value={newPassword}
                  autoComplete="new-password"
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="field"
                />
              </label>
              <label className="field-label">
                Новий пароль ще раз
                <input
                  type="password"
                  value={confirmPassword}
                  autoComplete="new-password"
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="field"
                />
              </label>
              <FormStatus message={passwordMessage} />
              <button type="submit" className="pill pill-dark w-full" disabled={savingPassword || !newPassword}>
                {savingPassword ? "Оновлюю…" : "Змінити пароль"}
              </button>
            </form>
          </section>

          <button type="button" className="pill pill-danger w-full" disabled={signingOut} onClick={handleSignOut}>
            <LogOut className="size-[18px]" />
            {signingOut ? "Виходжу…" : "Вийти з акаунта"}
          </button>
        </div>
      </div>
    </div>
  )
}
