import { Check, Clock3, X } from "lucide-react"
import { AppointmentStatus } from "@/types"

// Позначка статусу на картці запису: значок + колір (не лише колір).
// «Заплановано» — стан за замовчуванням, тож окремої позначки не має.
export function StatusMark({ status }: { status: AppointmentStatus }) {
  if (status === "Заплановано") return null
  const [Icon, fg, bg] =
    status === "Завершено"
      ? [Check, "var(--green)", "var(--green-bg)"]
      : status === "Скасовано"
      ? [X, "var(--red)", "var(--red-bg)"]
      : [Clock3, "var(--amber)", "var(--amber-bg)"]
  return (
    <span
      role="img"
      aria-label={status}
      title={status}
      className="grid size-4 shrink-0 place-items-center rounded-full"
      style={{ background: bg, color: fg }}
    >
      <Icon className="size-3" strokeWidth={3} />
    </span>
  )
}
