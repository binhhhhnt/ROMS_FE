import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, X } from 'lucide-react'
import { subscribeToTopic } from '@/shared/lib/stomp'
import { ingredientApi } from '@/features/inventory/api/ingredientApi'
import type { IngredientResponse } from '@/features/inventory/types/ingredient.types'
import { cn } from '@/shared/utils/cn'

interface KdsMenuAlert {
  id: string
  menuItemName: string
  message: string
  tone: 'warning' | 'neutral'
  occurredAt: string
}

interface MenuStompEvent {
  type?: 'MENU_STATUS_CHANGED' | 'MENU_AUTO_PAUSED'
  menuItemId?: number
  menuItemName?: string
  status?: 'AVAILABLE' | 'TEMPORARILY_UNAVAILABLE'
  occurredAt?: string
  pausedItems?: Array<{ menuItemId: number; menuItemName: string }>
}

const STORAGE_KEY = 'roms_kds_menu_alerts'
const ACK_LOW_STOCK_KEY = 'roms_kds_ack_low_stock'
const MAX_ALERTS = 30

function loadStoredAlerts(): KdsMenuAlert[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveStoredAlerts(alerts: KdsMenuAlert[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(alerts.slice(0, MAX_ALERTS)))
  } catch {
    // Ignore storage quota errors
  }
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export function KdsNotificationsButton() {
  const queryClient = useQueryClient()
  const containerRef = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'auto_paused' | 'low_stock'>('auto_paused')
  const [alerts, setAlerts] = useState<KdsMenuAlert[]>(loadStoredAlerts)
  const [unreadAlerts, setUnreadAlerts] = useState(0)
  const [ackLowStockSig, setAckLowStockSig] = useState<string>(() => {
    try {
      return sessionStorage.getItem(ACK_LOW_STOCK_KEY) || ''
    } catch {
      return ''
    }
  })

  const { data: ingredientsPage, refetch: refetchIngredients } = useQuery({
    queryKey: ['kds-low-stock-ingredients'],
    queryFn: () => ingredientApi.getIngredients({ isActive: true, size: 200 }),
    staleTime: 60_000,
  })

  const lowStockIngredients = useMemo<IngredientResponse[]>(() => {
    const list = ingredientsPage?.content ?? []
    return list
      .filter((ing) => ing.stockStatus === 'LOW' || ing.stockStatus === 'OUT_OF_STOCK')
      .sort((a, b) => {
        if (a.stockStatus !== b.stockStatus) {
          return a.stockStatus === 'OUT_OF_STOCK' ? -1 : 1
        }
        return a.currentStock - b.currentStock
      })
  }, [ingredientsPage])

  useEffect(() => {
    const unsubMenu = subscribeToTopic<MenuStompEvent>('/topic/menu', (event) => {
      if (!event) return
      const occurredAt = event.occurredAt || new Date().toISOString()
      const nextEntries: KdsMenuAlert[] = []

      if (event.type === 'MENU_AUTO_PAUSED' && Array.isArray(event.pausedItems)) {
        event.pausedItems.forEach((p, idx) => {
          nextEntries.push({
            id: `${occurredAt}-${p.menuItemId}-${idx}`,
            menuItemName: p.menuItemName || `Món #${p.menuItemId}`,
            message: 'Tự động tạm ngưng do hết nguyên liệu trong kho.',
            tone: 'warning',
            occurredAt,
          })
        })
      } else if (event.type === 'MENU_STATUS_CHANGED' && event.menuItemId) {
        if (event.status === 'TEMPORARILY_UNAVAILABLE') {
          nextEntries.push({
            id: `${occurredAt}-${event.menuItemId}-paused`,
            menuItemName: event.menuItemName || `Món #${event.menuItemId}`,
            message: 'Đã chuyển sang trạng thái tạm ngưng bán.',
            tone: 'warning',
            occurredAt,
          })
        } else if (event.status === 'AVAILABLE') {
          nextEntries.push({
            id: `${occurredAt}-${event.menuItemId}-resumed`,
            menuItemName: event.menuItemName || `Món #${event.menuItemId}`,
            message: 'Đã mở bán hoạt động trở lại.',
            tone: 'neutral',
            occurredAt,
          })
        }
      }

      if (nextEntries.length > 0) {
        setAlerts((prev) => {
          const updated = [...nextEntries, ...prev].slice(0, MAX_ALERTS)
          saveStoredAlerts(updated)
          return updated
        })
        setUnreadAlerts((c) => c + nextEntries.length)
      }

      queryClient.invalidateQueries({ queryKey: ['kds-low-stock-ingredients'] })
    })

    return () => {
      unsubMenu()
    }
  }, [queryClient])

  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isOpen])

  const lowStockSig = useMemo(
    () => lowStockIngredients.map((i) => `${i.id}:${i.stockStatus}`).join(','),
    [lowStockIngredients]
  )

  const unreadLowStockCount =
    lowStockIngredients.length > 0 && lowStockSig !== ackLowStockSig
      ? lowStockIngredients.length
      : 0

  const badgeCount = unreadAlerts + unreadLowStockCount

  const handleToggle = () => {
    const nextOpen = !isOpen
    setIsOpen(nextOpen)
    if (nextOpen) {
      setUnreadAlerts(0)
      setAckLowStockSig(lowStockSig)
      try {
        sessionStorage.setItem(ACK_LOW_STOCK_KEY, lowStockSig)
      } catch {
        // Ignore storage quota errors
      }
      void refetchIngredients()
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className="relative p-2 rounded-lg text-white/90 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        aria-label="Thông báo món tắt và nguyên liệu"
        title="Thông báo bếp & nguyên liệu"
      >
        <Bell className="w-5 h-5" />
        {badgeCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums leading-none shadow-xs">
            {badgeCount > 99 ? '99+' : badgeCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-card text-text border border-border shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <span className="text-sm font-bold text-text">Thông báo Bếp</span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-md text-muted hover:text-text hover:bg-muted-bg/60 transition-colors"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 border-b border-border text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('auto_paused')}
              className={cn(
                'py-2.5 px-3 border-b-2 transition-colors cursor-pointer',
                activeTab === 'auto_paused'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted hover:text-text'
              )}
            >
              Món tạm ngưng ({alerts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('low_stock')}
              className={cn(
                'py-2.5 px-3 border-b-2 transition-colors cursor-pointer',
                activeTab === 'low_stock'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted hover:text-text'
              )}
            >
              Nguyên liệu ({lowStockIngredients.length})
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            {activeTab === 'auto_paused' ? (
              alerts.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-muted">
                  Chưa có thông báo tắt/mở món nào trong ca này.
                </div>
              ) : (
                alerts.map((alert) => (
                  <div key={alert.id} className="px-4 py-3 hover:bg-muted-bg/30 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            'w-2 h-2 rounded-full shrink-0',
                            alert.tone === 'warning' ? 'bg-amber-500' : 'bg-emerald-500'
                          )}
                        />
                        <span className="text-sm font-semibold text-text truncate">
                          {alert.menuItemName}
                        </span>
                      </div>
                      <span className="text-[11px] text-muted tabular-nums shrink-0">
                        {formatTime(alert.occurredAt)}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-1 pl-4 leading-relaxed">
                      {alert.message}
                    </p>
                  </div>
                ))
              )
            ) : lowStockIngredients.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-muted">
                Tất cả nguyên liệu hiện đều đủ mức tối thiểu.
              </div>
            ) : (
              lowStockIngredients.map((ing) => {
                const isOut = ing.stockStatus === 'OUT_OF_STOCK'
                return (
                  <div key={ing.id} className="px-4 py-3 hover:bg-muted-bg/30 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-text truncate">
                        {ing.name}
                      </span>
                      <span
                        className={cn(
                          'text-[11px] font-semibold shrink-0',
                          isOut ? 'text-status-cancelled' : 'text-amber-600'
                        )}
                      >
                        {isOut ? 'Hết hàng' : 'Sắp hết'}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-1 tabular-nums">
                      Còn <strong className="text-text">{ing.currentStock} {ing.unit}</strong>
                      {ing.minimumStock !== null && ` · Tối thiểu ${ing.minimumStock} ${ing.unit}`}
                    </p>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
