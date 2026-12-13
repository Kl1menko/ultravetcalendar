"use client"

import { useMemo, useState } from "react"
import { useCalendarContext } from "@/context/calendar"
import { isoDate } from "@/lib/utils-app"
import { appointmentsToCsv, downloadCsv } from "@/lib/export-csv"
import { buildAppointmentsBackup, downloadJson } from "@/lib/backup"
import { HOUR_START, HOUR_END } from "@/lib/constants"
import {
  type Period,
  PERIODS,
  filterByPeriod,
  filterByPreviousPeriod,
  pctChange,
  trendUnitLabel,
  isNavigablePeriod,
  isCurrentOrFuturePeriod,
  shiftAnchor,
  anchorLabel,
  peakHours,
  peakWeekdays,
  revenueTrend,
  clinicUtilization,
  byService,
  shortDoctor,
  buildDoctorStats,
  formatMoney,
} from "@/lib/analytics"
import { DOCTORS, doctorColor } from "@/lib/doctors"
import {
  CapsuleMeter,
  ColumnChart,
  EmptyState,
  PageHeader,
  Pills,
  RankRow,
  Segmented,
  plural,
} from "@/components/kit"
import { ChevronLeft, ChevronRight, Database, Download, Lock, TrendingDown, TrendingUp } from "lucide-react"

const PERIOD_ITEMS = PERIODS.map((p) => ({ key: p.value, label: p.label }))

const serviceRows = (
  services: ReturnType<typeof byService>,
  by: "revenue" | "count"
) => [...services].filter((s) => s[by] > 0).sort((a, b) => b[by] - a[by])

// ─── sub-components ───────────────────────────────────────────────────────────

// Зміна ±% до попереднього періоду. null — немає з чим порівнювати.
function Delta({ value, inverse = false }: { value: number | null; inverse?: boolean }) {
  if (value === null) return null
  const Icon = value < 0 ? TrendingDown : TrendingUp
  const tone = inverse
    ? "bg-white/20 text-white"
    : value === 0
      ? "bg-[var(--raised)] text-[var(--muted-col)]"
      : value > 0
        ? "bg-[var(--green-bg)] text-[var(--green)]"
        : "bg-[var(--red-bg)] text-[var(--red)]"
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-medium leading-none ${tone}`}>
      {value !== 0 && <Icon className="size-3.5" />}
      {value > 0 ? "+" : ""}{value}%
    </span>
  )
}

function Section({
  title,
  action,
  className = "",
  children,
}: {
  title: string
  action?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={`bento p-4 md:p-6 ${className}`}>
      <div className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h2 className="text-[18px] font-semibold text-[var(--ink)]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

// ─── page ─────────────────────────────────────────────────────────────────────

export default function AnalyticsPage() {
  const { appointments, canSeePrices } = useCalendarContext()
  const [period, setPeriod] = useState<Period>("month")
  // Якірна дата вибраного періоду. Для місяця/року нею керує навігатор
  // (‹ Травень 2025 ›); для решти періодів — завжди «сьогодні».
  const [anchor, setAnchor] = useState<Date>(() => new Date())
  const [serviceSort, setServiceSort] = useState<"revenue" | "count">("revenue")

  const navigable = isNavigablePeriod(period)
  const atCurrent = isCurrentOrFuturePeriod(anchor, period)

  // Зміна періоду скидає якір на сьогодні, щоб не «застрягти» в минулому
  // місяці при переході, напр., на «Тиждень».
  const changePeriod = (p: Period) => {
    setPeriod(p)
    setAnchor(new Date())
  }

  const scoped = useMemo(
    () => filterByPeriod(appointments, period, anchor),
    [appointments, period, anchor]
  )
  const prevScoped = useMemo(
    () => filterByPreviousPeriod(appointments, period, anchor),
    [appointments, period, anchor]
  )

  const total = scoped.length
  const hours = useMemo(() => peakHours(scoped), [scoped])
  const weekdays = useMemo(() => peakWeekdays(scoped), [scoped])
  const services = useMemo(() => byService(scoped), [scoped])
  const doctorStats = useMemo(() => buildDoctorStats(scoped), [scoped])
  const trend = useMemo(() => revenueTrend(scoped, period), [scoped, period])
  const utilization = useMemo(() => clinicUtilization(scoped), [scoped])


  const peakHour = hours.reduce((a, b) => (b.count > a.count ? b : a), hours[0])
  const totalRevenue = scoped.reduce((sum, a) => sum + (a.price || 0), 0)
  // Середній чек рахуємо лише по записах із ненульовою ціною.
  const paidCount = scoped.filter((a) => (a.price || 0) > 0).length
  const avgCheck = paidCount > 0 ? totalRevenue / paidCount : 0

  // ─── Дельти до попереднього періоду (±%) ──────────────────────────────────
  // prevScoped === null для "Весь час" — порівнювати немає з чим.
  const prevTotal = prevScoped?.length ?? 0
  const prevRevenue = prevScoped?.reduce((sum, a) => sum + (a.price || 0), 0) ?? 0
  const prevPaidCount = prevScoped?.filter((a) => (a.price || 0) > 0).length ?? 0
  const prevAvgCheck = prevPaidCount > 0 ? prevRevenue / prevPaidCount : 0
  const hasComparison = prevScoped !== null
  const deltaTotal = hasComparison ? pctChange(total, prevTotal) : null
  const deltaRevenue = hasComparison ? pctChange(totalRevenue, prevRevenue) : null
  const deltaAvgCheck = hasComparison ? pctChange(avgCheck, prevAvgCheck) : null

  const handleExport = () => {
    // Для навігаційних періодів кодуємо вибраний місяць/рік (YYYY-MM / YYYY),
    // інакше — сьогоднішню дату. Так файли різних періодів не конфліктують.
    const isoAnchor = isoDate(anchor)
    const stamp = navigable
      ? period === "month" ? isoAnchor.slice(0, 7) : isoAnchor.slice(0, 4)
      : isoDate(new Date())
    const periodKey = period === "all" ? "all" : period
    downloadCsv(`appointments_${periodKey}_${stamp}.csv`, appointmentsToCsv(scoped))
  }

  // Повний бекап усіх записів (не лише за період) у JSON — повний зліпок для
  // відновлення. Суми включаємо лише якщо їх видно поточному користувачу.
  const handleBackup = () => {
    const today = isoDate(new Date())
    const backup = buildAppointmentsBackup(appointments, canSeePrices)
    downloadJson(`backup_appointments_${today}.json`, backup)
  }

  // Аналітика — лише для головного лікаря. Захищаємо і прямий перехід за URL,
  // не лише ховання вкладки в навігації. Guard після всіх хуків (правила React).
  if (!canSeePrices) {
    return (
      <>
        <PageHeader light="Аналітика" strong="клініки" />
        <EmptyState
          icon={<Lock className="size-6" />}
          title="Доступ обмежено"
          text="Аналітика доступна лише головному лікарю."
        />
      </>
    )
  }

  const rows = serviceRows(services, serviceSort)
  const topRow = rows[0]?.[serviceSort] || 1
  const doctorsByRevenue = [...doctorStats].sort((a, b) => b.revenue - a.revenue)
  const topDoctor = doctorsByRevenue[0]?.revenue || 1
  const visits = (n: number) => `${n} ${plural(n, "запис", "записи", "записів")}`

  return (
    <div className="flex flex-col gap-2.5 md:gap-4">
      <PageHeader light="Аналітика" strong="клініки">
        <button
          type="button"
          onClick={handleBackup}
          disabled={appointments.length === 0}
          aria-label="Повний бекап усіх записів у JSON"
          title="Повний бекап усіх записів у JSON"
          className="icon-btn disabled:opacity-40"
        >
          <Database className="size-[18px]" />
        </button>
        <button
          type="button"
          onClick={handleExport}
          disabled={total === 0}
          aria-label="Завантажити записи за період у CSV"
          title="Записи за період у CSV"
          className="icon-btn disabled:opacity-40"
        >
          <Download className="size-[18px]" />
        </button>
      </PageHeader>

      <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
        <Pills items={PERIOD_ITEMS} value={period} onChange={changePeriod} label="Період" className="-mx-4 px-4 md:mx-0 md:px-0" />

        {/* Навігатор по місяцях/роках — вибір конкретного періоду в минулому */}
        {navigable && (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setAnchor((a) => shiftAnchor(a, period, -1))}
              aria-label={period === "month" ? "Попередній місяць" : "Попередній рік"}
              className="icon-btn"
            >
              <ChevronLeft className="size-5" />
            </button>
            <span className="min-w-[140px] text-center text-[17px] font-medium text-[var(--ink)]">
              {anchorLabel(anchor, period)}
            </span>
            <button
              type="button"
              onClick={() => setAnchor((a) => shiftAnchor(a, period, 1))}
              disabled={atCurrent}
              aria-label={period === "month" ? "Наступний місяць" : "Наступний рік"}
              className="icon-btn disabled:opacity-35"
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
        )}
      </div>

      {/* Головні цифри */}
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5 md:gap-4">
        <div className="aurora aurora-card col-span-2 flex min-h-[150px] flex-col justify-between overflow-hidden rounded-[26px] p-5 text-white">
          <span className="text-[16px]">Виручка</span>
          <div>
            <div className="num text-[38px] md:text-[44px]">{total > 0 ? formatMoney(totalRevenue) : "—"}</div>
            <div className="mt-3 flex items-center gap-2 text-[14px] text-white/85">
              <Delta value={deltaRevenue} inverse />
              {deltaRevenue !== null && "до попереднього періоду"}
            </div>
          </div>
        </div>
        <Kpi tint="tint-lav" label="Записів" value={String(total)} delta={deltaTotal} />
        <Kpi tint="tint-sky" label="Середній чек" value={avgCheck > 0 ? formatMoney(avgCheck) : "—"} delta={deltaAvgCheck} />
        <div className="col-span-2 md:col-span-1">
          <Kpi compact tint="tint-rose" label="Найчастіша година" value={peakHour?.count > 0 ? `${peakHour.hour}:00` : "—"} />
        </div>
      </div>

      {total === 0 ? (
        <EmptyState title="За цей період записів немає" text="Оберіть інший період або поверніться до поточного." />
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:gap-4 lg:grid-cols-2">
          <Section title={`Виручка${trendUnitLabel(period)}`} className="lg:col-span-2">
            {totalRevenue === 0 ? (
              <p className="text-[14px] text-[var(--muted-col)]">У записах за цей період не вказано ціни.</p>
            ) : (
              <ColumnChart
                label="Виручка за період"
                tint="lav"
                data={trend.map((t) => ({ key: t.key, label: t.label, value: t.revenue, display: formatMoney(t.revenue) }))}
              />
            )}
          </Section>

          <Section title="Лікарі">
            <div className="flex flex-col gap-4">
              {doctorsByRevenue.map((d) => (
                <RankRow
                  key={d.name}
                  name={shortDoctor(d.name)}
                  value={d.revenue > 0 ? formatMoney(d.revenue) : "—"}
                  pct={(d.revenue / topDoctor) * 100}
                  color={(DOCTORS as readonly string[]).includes(d.name) ? doctorColor(d.name).border : "var(--uv-gray-500)"}
                  note={`${visits(d.count)}${d.avgCheck > 0 ? ` · сер. чек ${formatMoney(d.avgCheck)}` : ""} · зайнятість ${d.utilization}%`}
                />
              ))}
            </div>
          </Section>

          <Section title="Завантаженість клініки">
            <div className="mb-4 flex items-end justify-between gap-3">
              <span className="num text-[44px] text-[var(--ink)]">{utilization.avgPct}%</span>
              <span className="text-right text-[13px] leading-snug text-[var(--muted-col)]">
                у середньому за {utilization.daysTracked} {plural(utilization.daysTracked, "день", "дні", "днів")}
                <br />
                {String(HOUR_START).padStart(2, "0")}:00–{String(HOUR_END).padStart(2, "0")}:00
              </span>
            </div>
            <CapsuleMeter pct={utilization.avgPct} tint="sky" label={`Завантаженість ${utilization.avgPct}%`} />
            <div className="mt-5 flex flex-col gap-2.5">
              {utilization.byWeekday.map((d) => (
                <div key={d.name} className="flex items-center gap-3 text-[14px]">
                  <span className="w-6 text-[var(--ink-2)]">{d.name}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--raised)]">
                    <span className="block h-full rounded-full bg-[var(--sky-2)]" style={{ width: `${Math.min(d.pct, 100)}%` }} />
                  </span>
                  <span className="w-10 text-right font-medium tabular-nums text-[var(--ink)]">{d.pct}%</span>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Записи по годинах">
            <ColumnChart
              label="Записи по годинах"
              tint="sky"
              data={hours.map((h) => ({ key: String(h.hour), label: `${h.hour}:00`, value: h.count, display: visits(h.count) }))}
            />
          </Section>

          <Section title="Записи по днях тижня">
            <ColumnChart
              label="Записи по днях тижня"
              tint="rose"
              data={weekdays.map((d) => ({ key: d.name, label: d.name, value: d.count, display: visits(d.count) }))}
            />
          </Section>

          <Section
            title="Послуги"
            className="lg:col-span-2"
            action={
              <Segmented
                label="Сортування послуг"
                value={serviceSort}
                onChange={setServiceSort}
                className="!bg-[var(--raised)]"
                items={[
                  { key: "revenue", label: "Виручка" },
                  { key: "count", label: "Кількість" },
                ]}
              />
            }
          >
            <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
              {rows.map((s) => (
                <RankRow
                  key={s.name}
                  name={s.name}
                  value={serviceSort === "revenue" ? formatMoney(s.revenue) : visits(s.count)}
                  pct={(s[serviceSort] / topRow) * 100}
                  color="var(--mint-2)"
                  note={
                    serviceSort === "revenue"
                      ? `${totalRevenue > 0 ? Math.round((s.revenue / totalRevenue) * 100) : 0}% виручки · ${visits(s.count)} · сер. ${formatMoney(s.revenue / s.count)}`
                      : s.revenue > 0
                        ? formatMoney(s.revenue)
                        : undefined
                  }
                />
              ))}
            </div>
          </Section>
        </div>
      )}
    </div>
  )
}

function Kpi({ tint, label, value, delta = null, compact = false }: { tint: string; label: string; value: string; delta?: number | null; compact?: boolean }) {
  return (
    <div className={`${tint} flex h-full ${compact ? "items-center md:min-h-[112px] md:flex-col md:items-stretch" : "min-h-[112px] flex-col"} justify-between rounded-[26px] p-4 md:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[14px] text-[var(--ink-2)]">{label}</span>
        <Delta value={delta} />
      </div>
      <span className={`num text-[30px] ${compact ? "md:mt-4" : "mt-4"} text-[var(--ink)]`}>{value}</span>
    </div>
  )
}
