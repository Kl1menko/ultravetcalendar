"use client"

import { Moon, Sun } from "lucide-react"
import { Segmented } from "@/components/kit"
import { useTheme } from "@/hooks/useTheme"

// Перемикач світла/темна тема. Вибір зберігається в localStorage і
// застосовується миттєво (тогл класу .dark на <html>).
export default function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  return (
    <Segmented
      label="Тема оформлення"
      value={theme}
      onChange={setTheme}
      className="!bg-[var(--raised)]"
      items={[
        { key: "light", label: <><Sun className="size-4" />Світла</> },
        { key: "dark", label: <><Moon className="size-4" />Темна</> },
      ]}
    />
  )
}
