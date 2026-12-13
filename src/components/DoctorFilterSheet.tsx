"use client"

import { Check, UsersRound } from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { DOCTORS, doctorColor, doctorShortName } from "@/lib/doctors"

type Props = {
  open: boolean
  onClose: () => void
  selected: string
  onSelect: (doctor: string) => void
  /** Кількість записів обраного дня по лікарях. */
  counts: Record<string, number>
}

export default function DoctorFilterSheet({ open, onClose, selected, onSelect, counts }: Props) {
  const options = ["Всі лікарі", ...DOCTORS]

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="bottom" className="gap-0 rounded-t-[28px] px-4 md:!w-[440px] md:px-5">
        <SheetHeader className="px-1 pb-4 pt-5">
          <SheetTitle className="display !text-[24px]">
            Чиї <b>записи</b>
          </SheetTitle>
        </SheetHeader>
        <div className="grid gap-1.5 pb-[max(env(safe-area-inset-bottom),20px)]">
          {options.map((doc) => {
            const all = doc === "Всі лікарі"
            const active = doc === selected
            return (
              <button
                key={doc}
                type="button"
                aria-pressed={active}
                onClick={() => { onSelect(doc); onClose() }}
                className={`flex h-14 cursor-pointer items-center gap-3 rounded-[18px] px-3 text-left text-[16px] text-[var(--ink)] transition-colors ${
                  all ? "bg-[var(--surface)]" : "tint-c"
                }`}
                style={all ? undefined : ({ "--c": doctorColor(doc).border } as React.CSSProperties)}
              >
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold text-white"
                  style={{ background: all ? "var(--uv-gray-500)" : doctorColor(doc).border }}
                >
                  {all ? <UsersRound className="size-4" /> : doctorShortName(doc).slice(0, 2)}
                </span>
                <span className={active ? "font-semibold" : ""}>{doctorShortName(doc)}</span>
                <span className="ml-auto text-[14px] tabular-nums text-[var(--muted-col)]">{counts[doc] ?? 0}</span>
                <Check className={`size-5 ${active ? "" : "invisible"}`} />
              </button>
            )
          })}
        </div>
      </SheetContent>
    </Sheet>
  )
}
