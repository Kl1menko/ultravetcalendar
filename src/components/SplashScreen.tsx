"use client"

import { Loader } from "@/components/Loader"

type Props = {
  label?: string
  sublabel?: string
}

// Заставка на «аврорі»: кольори фіксовані, однакові в обох темах.
export default function SplashScreen({
  label = "Завантаження",
  sublabel = "Готуємо робочий простір",
}: Props) {
  return (
    <div
      role="status"
      className="app-shell aurora relative flex flex-col items-center justify-between overflow-hidden px-8 pb-[max(3rem,env(safe-area-inset-bottom))] pt-[18vh] text-center"
    >
      <div className="flex flex-col items-center">
        <Loader />
        <p className="display mt-8 text-[40px] !text-[#0a1046]">
          Ultra<b>Vet</b>
        </p>
      </div>

      <div className="w-full max-w-[280px] text-white">
        <p className="text-[18px] font-medium">{label}</p>
        <p className="mt-1 text-[14px] text-white/75">{sublabel}</p>
      </div>
    </div>
  )
}
