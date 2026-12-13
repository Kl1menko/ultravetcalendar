"use client"

import { createContext, useContext, useState } from "react"
import { Appointment } from "@/types"
import { useAppointments } from "@/hooks/useAppointments"

// Записи (з realtime) + календарний UI-стан (обрана дата).
export type AppointmentsContextType = {
  appointments: Appointment[]
  /** true лише до першої відповіді бази: порожній список ще не означає «записів немає». */
  loading: boolean
  reload: () => void
  selectedDate: Date
  setSelectedDate: (d: Date) => void
}

const AppointmentsContext = createContext<AppointmentsContextType | null>(null)

export function useAppointmentsContext() {
  const ctx = useContext(AppointmentsContext)
  if (!ctx) throw new Error("useAppointmentsContext must be used within AppointmentsProvider")
  return ctx
}

export function AppointmentsProvider({ children }: { children: React.ReactNode }) {
  const { appointments, loading, reload } = useAppointments()
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  })

  return (
    <AppointmentsContext.Provider value={{ appointments, loading, reload, selectedDate, setSelectedDate }}>
      {children}
    </AppointmentsContext.Provider>
  )
}
