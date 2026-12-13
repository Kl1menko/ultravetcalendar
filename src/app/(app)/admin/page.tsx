"use client"

import { useEffect, useMemo, useState } from "react"
import {
  RefreshCw,
  Trash2,
  Copy,
  Download,
  Check,
  AlertTriangle,
  Lock,
  RotateCcw,
  X,
  Wifi,
  WifiOff,
} from "lucide-react"
import { useCalendarContext } from "@/context/calendar"
import {
  canSeeAdmin,
  canSeeClients,
  canSeeDebug,
  canSeePrices,
  doctorShortName,
  roleLabel,
} from "@/lib/doctors"
import { EmptyState, PageHeader } from "@/components/kit"
import { buildAppointmentsBackup, downloadJson } from "@/lib/backup"
import {
  AppError,
  appErrorsJson,
  clearAppErrors,
  downloadAppErrorsJson,
  getAppErrors,
} from "@/lib/error-log"
import { isoDate } from "@/lib/utils-app"

const APP_NAME = "UltraVet"

// ─── Презентаційні примітиви ──────────────────────────────────────────────────

function Section({
  title,
  count,
  children,
}: {
  title: string
  count?: number
  children: React.ReactNode
}) {
  return (
    <section className="bento mb-2.5 break-inside-avoid p-4 md:mb-4 md:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-[18px] font-semibold text-[var(--ink)]">
        {title}
        {count !== undefined && count > 0 && (
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[var(--red-bg)] px-2 text-[13px] text-[var(--red)]">
            {count}
          </span>
        )}
      </h2>
      {children}
    </section>
  )
}

function Stat({ label, value, tint }: { label: string; value: number; tint: string }) {
  return (
    <div className={`${tint} flex min-h-[108px] flex-col justify-between rounded-[26px] p-4 md:p-5`}>
      <span className="text-[14px] text-[var(--ink-2)]">{label}</span>
      <span className="num text-[32px] text-[var(--ink)]">{value}</span>
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] py-3 last:border-0 last:pb-0">
      <span className="shrink-0 text-[14px] text-[var(--muted-col)]">{label}</span>
      <span className="min-w-0 break-words text-right text-[14px] font-medium text-[var(--ink)] [overflow-wrap:anywhere]">
        {value}
      </span>
    </div>
  )
}

// Чип доступу: компактна заміна рядкам так/ні.
function AccessChip({ label, value }: { label: string; value: boolean }) {
  const Icon = value ? Check : X
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[14px] font-medium leading-none ${
        value ? "bg-[var(--green-bg)] text-[var(--green)]" : "bg-[var(--raised)] text-[var(--muted-col)]"
      }`}
    >
      <Icon className="size-4" aria-label={value ? "є" : "немає"} />
      {label}
    </span>
  )
}

function ActionButton({
  onClick,
  icon,
  children,
  danger,
}: {
  onClick: () => void
  icon: React.ReactNode
  children: React.ReactNode
  danger?: boolean
}) {
  return (
    <button type="button" onClick={onClick} className={`pill ${danger ? "pill-danger" : "pill-white"}`}>
      {icon}
      {children}
    </button>
  )
}

// ─── Сторінка ─────────────────────────────────────────────────────────────────

export default function AdminPage() {
  const { appointments, user, role, currentDoctor, reload } = useCalendarContext()

  const isAdmin = canSeeAdmin(role)

  const [now, setNow] = useState<Date | null>(null)
  const [errors, setErrors] = useState<AppError[]>([])
  const [copied, setCopied] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [client, setClient] = useState<{
    localStorage: boolean
    noticesLastSeen: string | null
    userAgent: string
    width: number
    height: number
    online: boolean
    route: string
  } | null>(null)

  // Усе нижче — браузерні значення, читаємо після mount, щоб уникнути hydration-mismatch.
  // Це разова синхронізація з браузером при монтуванні (не каскадний ре-рендер).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date())
    setErrors(getAppErrors())

    let localStorageOk = false
    let noticesLastSeen: string | null = null
    try {
      noticesLastSeen = window.localStorage.getItem("notices_last_seen")
      localStorageOk = true
    } catch {
      localStorageOk = false
    }

    setClient({
      localStorage: localStorageOk,
      noticesLastSeen,
      userAgent: navigator.userAgent,
      width: window.innerWidth,
      height: window.innerHeight,
      online: navigator.onLine,
      route: window.location.pathname,
    })
  }, [])

  // Оновлюємо годинник раз на хвилину — щоб «Дата/час» не була застиглою.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  // Статистика записів.
  const stats = useMemo(() => {
    const today = isoDate(new Date())
    const total = appointments.length
    const todayCount = appointments.filter((a) => a.date === today).length
    const upcoming = appointments.filter((a) => a.date > today).length
    const completed = appointments.filter((a) => a.status === "Завершено").length
    const cancelled = appointments.filter((a) => a.status === "Скасовано").length

    // Клієнти рахуємо за унікальним ключем ім'я+телефон (як у базі клієнтів).
    const clientKeys = new Set(
      appointments.map((a) => `${a.client.trim().toLowerCase()}|${a.phone.replace(/\D/g, "")}`)
    )
    // Потенційні дублі: одне й те саме ім'я з різними телефонами.
    const byName = new Map<string, Set<string>>()
    for (const a of appointments) {
      const name = a.client.trim().toLowerCase()
      if (!name) continue
      const phone = a.phone.replace(/\D/g, "")
      const set = byName.get(name) ?? new Set<string>()
      set.add(phone)
      byName.set(name, set)
    }
    const duplicates = [...byName.values()].filter((s) => s.size > 1).length

    return {
      total,
      todayCount,
      upcoming,
      completed,
      cancelled,
      clients: clientKeys.size,
      duplicates,
    }
  }, [appointments])

  const flash = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2000)
  }

  // ── Access denied ──
  if (!isAdmin) {
    return (
      <>
        <PageHeader light="Панель" strong="адміна" />
        <EmptyState
          icon={<Lock className="size-6" />}
          title="Доступ обмежено"
          text="Ця сторінка доступна лише адміністратору системи."
        />
      </>
    )
  }

  // ── Dev actions ──
  const handleReload = () => {
    reload()
    flash("Записи оновлено")
  }

  const handleClearNoticesLastSeen = () => {
    try {
      window.localStorage.removeItem("notices_last_seen")
      setClient((c) => (c ? { ...c, noticesLastSeen: null } : c))
      flash("Позначку прочитаних сповіщень скинуто")
    } catch {
      /* no-op */
    }
  }

  const handleBackup = () => {
    const backup = buildAppointmentsBackup(appointments, canSeePrices(role))
    downloadJson(`backup_appointments_${isoDate(new Date())}.json`, backup)
    flash("Бекап завантажується")
  }

  const handleClearErrors = () => {
    clearAppErrors()
    setErrors([])
    flash("Лог помилок очищено")
  }

  const handleCopyErrors = async () => {
    try {
      await navigator.clipboard.writeText(appErrorsJson())
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard може бути недоступний */
    }
  }

  const displayName = user.user_metadata?.display_name || user.email?.split("@")[0]

  return (
    <div className="flex flex-col gap-2.5 md:gap-4">
      <PageHeader light="Панель" strong="адміна" sub={`${displayName} · ${roleLabel(role)}`}>
        <button type="button" onClick={handleReload} aria-label="Оновити записи" title="Оновити записи" className="icon-btn">
          <RefreshCw className="size-[18px]" />
        </button>
      </PageHeader>

      {/* KPI — головні цифри без скролу */}
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
        <Stat label="Усього записів" value={stats.total} tint="tint-lav" />
        <Stat label="Сьогодні" value={stats.todayCount} tint="tint-sky" />
        <Stat label="Майбутніх" value={stats.upcoming} tint="tint-mint" />
        <Stat label="Клієнтів" value={stats.clients} tint="tint-sand" />
      </div>

      {/* Помилки — нагорі, бо найважливіше для адміна */}
      {errors.length === 0 ? (
        <div className="flex items-center gap-3 rounded-[26px] bg-[var(--green-bg)] px-5 py-4 text-[15px] text-[var(--green)]">
          <Check className="size-5 shrink-0" />
          Помилок у журналі немає
        </div>
      ) : (
        <Section title="Помилки" count={errors.length}>
          <ul className="flex max-h-[360px] flex-col gap-2 overflow-y-auto">
            {errors.map((e) => (
              <li key={e.id} className="rounded-[18px] bg-[var(--raised)] px-4 py-3">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="flex items-center gap-1.5 font-medium text-[var(--red)]">
                    <AlertTriangle className="size-3.5" />
                    {e.source}
                  </span>
                  <span className="text-[var(--muted-col)]">{new Date(e.createdAt).toLocaleString("uk-UA")}</span>
                </div>
                <p className="mt-1 break-words text-[14px] text-[var(--ink)] [overflow-wrap:anywhere]">{e.message}</p>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <ActionButton onClick={handleCopyErrors} icon={copied ? <Check className="size-4 text-[var(--green)]" /> : <Copy className="size-4" />}>
              {copied ? "Скопійовано" : "Копіювати"}
            </ActionButton>
            <ActionButton onClick={downloadAppErrorsJson} icon={<Download className="size-4" />}>
              Зберегти у файл
            </ActionButton>
            <ActionButton onClick={handleClearErrors} icon={<Trash2 className="size-4" />} danger>
              Очистити
            </ActionButton>
          </div>
        </Section>
      )}

      {/* Двоколонкова сітка для решти — менше скролу на desktop */}
      <div className="md:columns-2 md:gap-4">
        {/* Система */}
        <Section title="Система">
          <Row label="Застосунок" value={APP_NAME} />
          <Row label="Email" value={user.email} />
          <Row label="Роль" value={roleLabel(role)} />
          <Row label="Лікар" value={currentDoctor ? doctorShortName(currentDoctor) : "—"} />
          <Row label="Дата/час" value={now ? now.toLocaleString("uk-UA") : "—"} />
          <Row label="Завершено" value={stats.completed} />
          <Row label="Скасовано" value={stats.cancelled} />
          <Row
            label="Дублі клієнтів"
            value={stats.duplicates > 0 ? <span className="text-[var(--amber)]">{stats.duplicates}</span> : "0"}
          />
        </Section>

        {/* Доступи */}
        <Section title="Доступи">
          <div className="flex flex-wrap gap-2">
            <AccessChip label="Аналітика цін" value={canSeePrices(role)} />
            <AccessChip label="Клієнти" value={canSeeClients(role)} />
            <AccessChip label="Адмінка" value={canSeeAdmin(role)} />
            <AccessChip label="Debug" value={canSeeDebug(role)} />
          </div>
        </Section>

        {/* Клієнт / PWA */}
        <Section title="Клієнт / PWA">
          <Row
            label="Статус мережі"
            value={
              client ? (
                client.online ? (
                  <span className="inline-flex items-center gap-1 text-[var(--green)]">
                    <Wifi className="h-3.5 w-3.5" /> online
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[var(--red)]">
                    <WifiOff className="h-3.5 w-3.5" /> offline
                  </span>
                )
              ) : (
                "—"
              )
            }
          />
          <Row
            label="localStorage"
            value={
              <AccessChip label={client?.localStorage ? "доступно" : "недоступно"} value={client?.localStorage ?? false} />
            }
          />
          <Row label="notices_last_seen" value={client?.noticesLastSeen ?? "—"} />
          <Row label="viewport" value={client ? `${client.width} × ${client.height}` : "—"} />
          <Row label="route" value={client?.route ?? "—"} />
          <Row label="userAgent" value={client?.userAgent ?? "—"} />
        </Section>

        {/* Службові дії */}
        <Section title="Службові дії">
          <div className="flex flex-col gap-2">
            <ActionButton onClick={handleBackup} icon={<Download className="size-4" />}>
              Зберегти копію записів
            </ActionButton>
            <ActionButton onClick={handleClearNoticesLastSeen} icon={<RotateCcw className="size-4" />}>
              Скинути позначку прочитаних
            </ActionButton>
          </div>
        </Section>
      </div>

      {/* Toast-фідбек на дії */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-[calc(var(--bottom-nav-total)+16px)] left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--teal)] px-5 py-3 text-[14px] font-medium text-[var(--on-teal)] shadow-lg md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  )
}
