"use client"

import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { BarChart3, Bell, CalendarDays, LogOut, Plus, Search, Tag, UserRound, UsersRound } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { canSeeClients, roleLabel } from "@/lib/doctors"
import { useAuth } from "@/context/auth"
import { PageLoader } from "@/components/Loader"
import { useAppointmentsContext } from "@/context/appointments"
import { useNoticesContext } from "@/context/notices"
import { useModalsContext } from "@/context/modals"

type Props = {
  children: React.ReactNode
}

// Сторінки, які без записів показали б нулі чи «порожньо». Календар сам тримає
// лоадер усередині, щоб заголовок і дні лишались доступними.
const NEEDS_APPOINTMENTS = ["/clients", "/analytics", "/profile", "/admin"]

export default function AppShell({ children }: Props) {
  const pathname = usePathname()
  const { loading } = useAppointmentsContext()
  const router = useRouter()
  const { user, role } = useAuth()
  const { alertsBadge } = useNoticesContext()
  const { openNewAppointment, openSearch } = useModalsContext()
  const showClients = canSeeClients(role)
  // Аналітику в таб-меню показуємо лише головному лікарю (head) — він нею
  // користується щодня. Адмін має доступ, але як лікар нею не користується,
  // тож для нього аналітика та сторінка /admin живуть у Профілі (нижче), щоб
  // не захаращувати таб-бар. canSeePrices/canSeeAdmin лишаються джерелом
  // доступу — це лише про видимість пунктів у меню.
  const showAnalytics = role === "head"
  const metadata = user.user_metadata ?? {}
  const displayName =
    (typeof metadata.display_name === "string" && metadata.display_name.trim()) ||
    (typeof metadata.full_name === "string" && metadata.full_name.trim()) ||
    (user.email || "").split("@")[0]

  const logout = async () => {
    await supabase.auth.signOut()
    router.push("/login")
  }

  const navItems = [
    { href: "/calendar", label: "Записи", icon: CalendarDays },
    { href: "/price", label: "Прайс", icon: Tag },
    ...(showClients ? [{ href: "/clients", label: "Клієнти", icon: UsersRound }] : []),
    { href: "/alerts", label: "Сповіщення", icon: Bell },
    ...(showAnalytics ? [{ href: "/analytics", label: "Аналітика", icon: BarChart3 }] : []),
    { href: "/profile", label: "Профіль", icon: UserRound },
  ]

  const isCalendar = pathname === "/calendar"
  const badgeText = alertsBadge > 9 ? "9+" : String(alertsBadge)

  return (
    <div className="app-shell dotted md:grid md:grid-cols-[264px_minmax(0,1fr)]">
      {/* ─── DESKTOP SIDEBAR ─────────────────────────────── */}
      <aside className="app-sidebar sticky top-0 hidden p-4 pr-0 md:block">
        <div className="bento flex h-full flex-col p-4">
          <div className="mb-6 flex items-center gap-3 px-1">
            <div className="grid size-12 shrink-0 place-items-center rounded-full bg-white">
              <Image src="/logo.svg" alt="" width={28} height={30} style={{ width: "auto", height: 28 }} unoptimized />
            </div>
            <span className="display text-[22px]">
              Ultra<b>Vet</b>
            </span>
          </div>

          <button type="button" onClick={openNewAppointment} className="pill pill-dark mb-2 w-full">
            <Plus className="size-[18px]" />
            Новий запис
          </button>
          <button type="button" onClick={openSearch} className="pill pill-white mb-6 w-full !justify-start">
            <Search className="size-[18px] text-[var(--muted-col)]" />
            Пошук запису
          </button>

          <nav className="flex flex-col gap-1" aria-label="Головне меню">
            {navItems.map((item) => {
              const active = pathname === item.href
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-11 items-center gap-3 rounded-full px-4 text-[15px] transition-colors ${
                    active
                      ? "bg-[var(--raised)] font-medium text-[var(--ink)]"
                      : "text-[var(--ink-2)] hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  <item.icon className="size-[19px]" strokeWidth={active ? 2.1 : 1.7} />
                  {item.label}
                  {item.href === "/alerts" && alertsBadge > 0 && (
                    <span className="ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-[var(--rose-2)] px-1.5 text-[12px] font-semibold text-[#16191d]">
                      {badgeText}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>

          <div className="tint-lav mt-auto flex items-center gap-3 rounded-[20px] p-3">
            <div className="min-w-0 flex-1 pl-1">
              <div className="truncate text-[14px] font-medium text-[var(--ink)]">{displayName}</div>
              <div className="truncate text-[12px] text-[var(--muted-col)]">{roleLabel(role)}</div>
            </div>
            <button type="button" onClick={logout} aria-label="Вийти" title="Вийти" className="icon-btn !bg-[var(--raised)]">
              <LogOut className="size-[17px]" />
            </button>
          </div>
        </div>
      </aside>

      {/* ─── MAIN CONTENT ────────────────────────────────── */}
      <main
        className={`app-main w-full md:mx-auto md:max-w-[1400px] md:px-8 md:py-6 ${
          isCalendar ? "overflow-hidden md:overflow-visible" : "overflow-y-auto px-4 pb-[calc(var(--bottom-nav-total)+12px)]"
        }`}
      >
        {loading && NEEDS_APPOINTMENTS.includes(pathname) ? <PageLoader /> : children}
      </main>

      {/* ─── MOBILE BOTTOM NAV ───────────────────────────── */}
      <nav
        className="mobile-tab-nav"
        aria-label="Головне меню"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map((item) => {
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-[3px] text-[10px] transition-colors max-[369px]:text-[9px] max-[369px]:tracking-tight ${
                active ? "font-medium text-[var(--ink)]" : "text-[var(--muted-col)]"
              }`}
            >
              <span
                className={`relative grid h-7 w-11 place-items-center rounded-full transition-colors ${
                  active ? "bg-[var(--teal)] text-[var(--on-teal)]" : ""
                }`}
              >
                <item.icon className="size-[19px]" strokeWidth={1.8} />
                {item.href === "/alerts" && alertsBadge > 0 && (
                  <span className="absolute -top-1 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--rose-2)] px-1 text-[10px] font-semibold leading-none text-[#16191d]">
                    {badgeText}
                  </span>
                )}
              </span>
              <span className="max-w-full tracking-[-0.02em]">{item.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* ─── MOBILE CALENDAR FAB ─────────────────────────── */}
      {isCalendar && (
        <button
          type="button"
          onClick={openNewAppointment}
          aria-label="Новий запис"
          className="fixed right-4 z-20 grid size-14 place-items-center rounded-full bg-[var(--teal)] text-[var(--on-teal)] shadow-[0_8px_24px_rgba(15,23,42,0.28)] transition-transform active:scale-95 md:hidden"
          style={{ bottom: "calc(var(--bottom-nav-total) + 8px)" }}
        >
          <Plus className="size-6" />
        </button>
      )}
    </div>
  )
}
