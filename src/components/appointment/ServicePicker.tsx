"use client"

import { useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Check, ChevronDown } from "lucide-react"
import { SERVICES, OPERATION_TYPES, isOperationType } from "@/lib/services"

// Блок вибору послуг у формі запису: чипи, серед яких «Операція» розкриває
// підсписок видів операцій. Кілька послуг можна обрати разом
// (зберігаються через роздільник у appointment.service — див. joinServices).
export function ServicePicker({
  services,
  setServices,
}: {
  services: string[]
  setServices: React.Dispatch<React.SetStateAction<string[]>>
}) {
  // Чи розкрито підсписок видів операцій. Початковий стан — за наявністю
  // операції в записі (редагування / «Повторити»); далі керується вручну.
  // Форма ремоунтить компонент через key при зміні запису, тож лінивий
  // ініціалізатор бачить актуальний services і не потребує ефекту.
  const [operationsOpen, setOperationsOpen] = useState(() =>
    services.some(isOperationType)
  )

  const toggle = (s: string) =>
    setServices((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    )

  const opCount = services.filter(isOperationType).length
  const operationActive = operationsOpen || opCount > 0

  // Чеклист решти послуг: «Операція» та види операцій сюди НЕ потрапляють.
  const checklistServices = [
    ...SERVICES.filter((s) => s !== "Операція"),
    ...services.filter((s) => !SERVICES.includes(s as never) && !isOperationType(s)),
  ]

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-[13px]">
        <span className="font-medium text-[var(--ink-2)]">Послуги</span>
        <span className="text-[var(--muted-col)]">
          {services.length > 0 ? `Обрано: ${services.length}` : "Можна кілька"}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {/* «Операція» розкриває підсписок видів одразу під рядом чипів. */}
        <button
          type="button"
          aria-expanded={operationsOpen}
          onClick={() => setOperationsOpen((v) => !v)}
          className={`pill !gap-1.5 !px-4 ${operationActive ? "!bg-[var(--lav-2)] !text-[#16191d]" : "pill-white"}`}
        >
          Операція
          {opCount > 0 && <span className="font-semibold">{opCount}</span>}
          <ChevronDown className={`size-4 transition-transform ${operationsOpen ? "rotate-180" : ""}`} />
        </button>
        <AnimatePresence initial={false}>
          {operationsOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 0.61, 0.36, 1] }}
              className="w-full overflow-hidden"
            >
              <div className="tint-lav flex flex-wrap gap-1.5 rounded-[20px] p-2.5">
                {OPERATION_TYPES.map((op) => (
                  <ServiceToggle key={op} label={op} active={services.includes(op)} onToggle={() => toggle(op)} />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {checklistServices.map((s) => (
          <ServiceToggle key={s} label={s} active={services.includes(s)} onToggle={() => toggle(s)} />
        ))}
      </div>
    </div>
  )
}

function ServiceToggle({
  label,
  active,
  onToggle,
}: {
  label: string
  active: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onToggle}
      className={`pill max-w-full !gap-1.5 !whitespace-normal !px-4 text-left ${active ? "pill-dark" : "pill-white"}`}
    >
      {active && <Check className="size-4 shrink-0" strokeWidth={2.5} />}
      {label}
    </button>
  )
}
