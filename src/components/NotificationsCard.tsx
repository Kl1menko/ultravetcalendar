"use client"

import { useEffect, useState } from "react"
import { Bell, BellOff, BellRing } from "lucide-react"
import {
  isPushSupported,
  pushPermission,
  isSubscribed,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/push"

const REASON_TEXT: Record<string, string> = {
  denied: "Сповіщення заблоковано в налаштуваннях браузера. Дозвольте їх для цього сайту й спробуйте знову.",
  unsupported: "Цей пристрій або браузер не підтримує сповіщення.",
  "no-vapid": "Сервер сповіщень ще не налаштовано (немає VAPID-ключа).",
  error: "Не вдалося ввімкнути сповіщення. Спробуйте пізніше.",
}

export default function NotificationsCard({ authorName }: { authorName: string }) {
  // Лінива ініціалізація з клієнтських API (компонент "use client",
  // ініціалізатор виконується лише в браузері) — без зайвого setState в ефекті.
  const [supported] = useState<boolean | null>(() => isPushSupported())
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    () => pushPermission()
  )
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (!supported) return
    isSubscribed().then(setSubscribed)
  }, [supported])

  // iOS показує Web Push лише для PWA на головному екрані — підказуємо це.
  const isStandalone =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true)

  const handleEnable = async () => {
    setBusy(true)
    setMessage("")
    const res = await subscribeToPush(authorName)
    setBusy(false)
    if (res.ok) {
      setSubscribed(true)
      setPermission("granted")
      setMessage("Сповіщення увімкнено для цього пристрою.")
    } else {
      setMessage(REASON_TEXT[res.reason ?? "error"] ?? REASON_TEXT.error)
    }
  }

  const handleDisable = async () => {
    setBusy(true)
    setMessage("")
    const ok = await unsubscribeFromPush()
    setBusy(false)
    if (ok) {
      setSubscribed(false)
      setMessage("Сповіщення вимкнено для цього пристрою.")
    } else {
      setMessage(REASON_TEXT.error)
    }
  }

  if (supported === null) return null

  return (
    <section className="tint-lav rounded-[26px] p-5 md:p-6">
      <div className="flex items-center gap-3.5">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--raised)] text-[var(--ink)]">
          {subscribed ? <BellRing className="size-5" /> : <Bell className="size-5" />}
        </span>
        <div className="min-w-0">
          <h2 className="text-[18px] font-semibold text-[var(--ink)]">Сповіщення</h2>
          <p className="text-[14px] text-[var(--ink-2)]">
            {subscribed ? "Увімкнено на цьому пристрої" : "Вимкнено на цьому пристрої"}
          </p>
        </div>
      </div>

      {!supported ? (
        <p className="mt-4 text-[14px] leading-relaxed text-[var(--ink-2)]">
          Цей браузер не підтримує push-сповіщення.
        </p>
      ) : (
        <>
          {!isStandalone && !subscribed && (
            <p className="mt-4 text-[14px] leading-relaxed text-[var(--ink-2)]">
              На iPhone сповіщення працюють лише якщо застосунок додано на головний
              екран (Поділитися → «На початковий екран»).
            </p>
          )}
          {permission === "denied" && !message && (
            <p className="mt-4 text-[14px] leading-relaxed text-[var(--ink-2)]">{REASON_TEXT.denied}</p>
          )}

          {subscribed ? (
            <button type="button" className="pill pill-white mt-4 w-full" disabled={busy} onClick={handleDisable}>
              <BellOff className="size-[18px]" />
              {busy ? "Вимикаю…" : "Вимкнути сповіщення"}
            </button>
          ) : (
            <button
              type="button"
              className="pill pill-dark mt-4 w-full"
              disabled={busy || permission === "denied"}
              onClick={handleEnable}
            >
              <Bell className="size-[18px]" />
              {busy ? "Вмикаю…" : "Увімкнути сповіщення"}
            </button>
          )}

          {message && (
            <p role="status" className="mt-3 text-[14px] text-[var(--ink)]">{message}</p>
          )}
        </>
      )}
    </section>
  )
}
