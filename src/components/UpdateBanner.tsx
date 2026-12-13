"use client"

import { RefreshCw } from "lucide-react"
import { useServiceWorkerUpdate } from "@/hooks/useServiceWorkerUpdate"

// Ненав'язливий банер зверху: з'являється, коли для застосунку вже завантажена
// нова версія (новий деплой), і дозволяє оновитись без ручного очищення кешу.
export default function UpdateBanner() {
  const { updateAvailable, applyUpdate } = useServiceWorkerUpdate()

  if (!updateAvailable) return null

  return (
    <div
      className="fixed top-0 left-0 right-0 z-50 flex justify-center px-3"
      style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}
    >
      <div
        role="status"
        className="flex w-full max-w-sm items-center gap-3 rounded-full bg-[var(--teal)] py-2 pl-5 pr-2 text-[var(--on-teal)] shadow-[0_12px_36px_rgba(0,0,0,0.28)]"
      >
        <p className="min-w-0 flex-1 text-[14px] font-medium leading-snug">
          Є нова версія застосунку
        </p>
        <button
          type="button"
          onClick={applyUpdate}
          className="pill shrink-0 !bg-[var(--on-teal)] !text-[var(--teal)]"
        >
          <RefreshCw className="size-4" />
          Оновити
        </button>
      </div>
    </div>
  )
}
