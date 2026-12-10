import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export type KitchenAlertType =
  | 'PAUSED'
  | 'AUTO_PAUSED'
  | 'RESUMED'
  | 'CANCEL_APPROVED'
  | 'CANCEL_REJECTED'

export interface KitchenAlertItem {
  id: string
  type: KitchenAlertType
  menuItemId: number
  menuItemName: string
  inFlightQuantity: number
  affectedTables: string[]
  tableName?: string
  quantity?: number
  reason?: string
  occurredAt: string
  read: boolean
}

interface KitchenAlertsStore {
  alerts: KitchenAlertItem[]
  addAlert: (alert: Omit<KitchenAlertItem, 'id' | 'read'>) => void
  markAllRead: () => void
  clearAll: () => void
}

const MAX_ALERTS = 50

export const useKitchenAlertsStore = create<KitchenAlertsStore>()(
  persist(
    (set) => ({
      alerts: [],

      addAlert: (alert) =>
        set((state) => {
          const item: KitchenAlertItem = {
            ...alert,
            id: `${alert.type}-${alert.menuItemId}-${alert.occurredAt}-${Math.random().toString(36).slice(2, 7)}`,
            read: false,
          }
          return {
            alerts: [item, ...state.alerts].slice(0, MAX_ALERTS),
          }
        }),

      markAllRead: () =>
        set((state) => {
          if (state.alerts.every((a) => a.read)) return state
          return {
            alerts: state.alerts.map((a) => (a.read ? a : { ...a, read: true })),
          }
        }),

      clearAll: () => set({ alerts: [] }),
    }),
    {
      name: 'roms-staff-kitchen-alerts',
      storage: createJSONStorage(() => sessionStorage),
    }
  )
)
