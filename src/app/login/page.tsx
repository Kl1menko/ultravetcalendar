"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { CircleAlert, Eye, EyeOff } from "lucide-react"
import { supabase } from "@/lib/supabase"
import SplashScreen from "@/components/SplashScreen"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(true)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) router.replace("/calendar")
      else setChecking(false)
    })
  }, [router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (authError) {
      setError("Невірний email або пароль.")
      setLoading(false)
      return
    }

    router.replace("/calendar")
  }

  if (checking) {
    return (
      <SplashScreen label="Перевіряємо доступ" sublabel="Мить, і відкриємо робочий простір" />
    )
  }

  if (loading) {
    return (
      <SplashScreen label="Входимо…" sublabel="Підключаємо ваш профіль" />
    )
  }

  return (
    <div className="app-shell flex flex-col overflow-y-auto bg-[var(--page)] md:flex-row md:gap-4 md:p-4">
      {/* Бренд */}
      <div className="aurora flex min-h-[44vh] flex-1 flex-col items-center overflow-hidden px-6 pb-14 pt-[max(1.5rem,env(safe-area-inset-top))] text-center md:rounded-[32px] md:p-10">
        <div className="grid flex-1 place-items-center">
          <Image src="/logo.svg" alt="" width={697} height={736} className="h-32 w-auto md:h-64" priority unoptimized />
        </div>
        <p className="display text-[40px] !text-white md:text-[64px]">
          Ultra<b>Vet</b>
          <span className="mt-1 block text-[16px] font-normal tracking-normal text-white/85 md:mt-2 md:text-[20px]">
            Ветеринарна клініка
          </span>
        </p>
      </div>

      {/* Форма: на телефоні наїжджає на аврору заокругленим аркушем */}
      <div className="relative z-10 -mt-8 flex flex-col justify-center rounded-t-[32px] bg-[var(--page)] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-8 md:mt-0 md:w-[460px] md:rounded-none md:px-10 md:py-0">
        <h1 className="display text-[30px] md:text-[36px]">
          Вхід <b>в систему</b>
        </h1>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <label className="field-label">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="doctor@clinic.com"
              autoComplete="email"
              autoCapitalize="none"
              required
              className="field"
            />
          </label>

          <div className="field-label">
            <label htmlFor="password">Пароль</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "login-error" : undefined}
                className="field !pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Сховати пароль" : "Показати пароль"}
                className="absolute right-0.5 top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-[var(--muted-col)] transition-colors hover:text-[var(--ink)]"
              >
                {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
              </button>
            </div>
          </div>

          {error && (
            <p id="login-error" role="alert" className="flex items-center gap-2 text-[14px] font-medium text-[var(--red)]">
              <CircleAlert className="size-4 shrink-0" />
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="pill pill-dark mt-2 !min-h-[52px] w-full !text-[16px]">
            Увійти
          </button>
        </form>

        <p className="mt-5 text-center text-[13px] text-[var(--muted-col)]">
          Доступ лише для персоналу клініки
        </p>
      </div>
    </div>
  )
}
