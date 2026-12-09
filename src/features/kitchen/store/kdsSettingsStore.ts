import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const DEFAULT_KDS_OVERDUE_MINUTES = 15

export type KdsBellMode = 'single' | 'until_ok' | 'off'

interface KdsSettingsState {
  overdueMinutes: number
  bellMode: KdsBellMode
  selectedStationIds: number[]
  hasPickedStation: boolean
  setOverdueMinutes: (minutes: number) => void
  setBellMode: (mode: KdsBellMode) => void
  setSelectedStationIds: (ids: number[]) => void
  setHasPickedStation: (picked: boolean) => void
  applyStationSelection: (selection: number[] | 'ALL') => void
}

export const useKdsSettingsStore = create<KdsSettingsState>()(
  persist(
    (set) => ({
      overdueMinutes: DEFAULT_KDS_OVERDUE_MINUTES,
      bellMode: 'single',
      selectedStationIds: [],
      hasPickedStation: false,
      setOverdueMinutes: (minutes: number) => {
        const clamped = Number.isFinite(minutes)
          ? Math.max(1, Math.min(180, Math.round(minutes)))
          : DEFAULT_KDS_OVERDUE_MINUTES
        set({ overdueMinutes: clamped })
      },
      setBellMode: (bellMode: KdsBellMode) => set({ bellMode }),
      setSelectedStationIds: (ids: number[]) =>
        set({ selectedStationIds: Array.from(new Set(ids.filter((id) => id > 0))) }),
      setHasPickedStation: (hasPickedStation: boolean) => set({ hasPickedStation }),
      applyStationSelection: (selection: number[] | 'ALL') =>
        set({
          selectedStationIds:
            selection === 'ALL'
              ? []
              : Array.from(new Set(selection.filter((id) => id > 0))),
          hasPickedStation: true,
        }),
    }),
    {
      name: 'roms-kds-settings',
    }
  )
)
