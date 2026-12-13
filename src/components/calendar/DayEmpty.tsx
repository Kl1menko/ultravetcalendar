import { CalendarPlus } from "lucide-react"
import { EmptyState } from "@/components/kit"

export function DayEmpty() {
  return (
    <div className="px-1 py-2">
      <EmptyState
        icon={<CalendarPlus className="size-6" />}
        title="Вільний день"
        text="Записів ще немає. Натисніть «+», щоб додати перший."
      />
    </div>
  )
}
