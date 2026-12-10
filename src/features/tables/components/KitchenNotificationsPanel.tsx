import {
  Utensils,
  ArrowRight,
  CheckCircle2,
  X,
  AlertTriangle,
} from 'lucide-react'
import { useEffect, useRef, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { kitchenApi } from '@/features/kitchen/api/kitchenApi'
import { useReadyDishesStore, type ReadyDishItem } from '../store/readyDishesStore'
import { useKitchenAlertsStore } from '../store/kitchenAlertsStore'
import { subscribeToTopic } from '@/shared/lib/stomp'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/utils/cn'

interface MenuStompEvent {
  type?: string
  menuItemId?: number
  menuItemName?: string
  status?: string
  occurredAt?: string
  inFlightQuantity?: number
  affectedTables?: string[]
  pausedItems?: { menuItemId: number; menuItemName: string }[]
}

interface KitchenNotificationsPanelProps {
  isOpen: boolean
  onToggle: () => void
  onClose: () => void
}

export function KitchenNotificationsPanel({
  isOpen,
  onToggle,
  onClose,
}: KitchenNotificationsPanelProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'ready' | 'info'>('ready')
  const { readyItems, setReadyOrders, addReadyDish, removeReadyDish } = useReadyDishesStore()
  const { alerts, addAlert, markAllRead } = useKitchenAlertsStore()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const alertAudioRef = useRef<HTMLAudioElement | null>(null)

  // Khởi tạo audio thông báo ra món & thông báo bếp
  useEffect(() => {
    audioRef.current = new Audio('/sounds/orderready.mp3')
    audioRef.current.volume = 0.7
    alertAudioRef.current = new Audio('/sounds/bell.mp3')
    alertAudioRef.current.volume = 0.7
  }, [])

  // 1. Fetch ban đầu danh sách các món đang READY từ Kitchen Orders
  const { data: kitchenOrders, isSuccess } = useQuery({
    queryKey: ['readyDishesPanelOrders'],
    queryFn: () => kitchenApi.getKitchenOrders(),
    staleTime: 5000,
    refetchInterval: 15000,
  })

  // Đồng bộ orders lấy từ API vào Store (kể cả khi danh sách về rỗng)
  useEffect(() => {
    if (isSuccess && kitchenOrders) {
      setReadyOrders(kitchenOrders)
    }
  }, [isSuccess, kitchenOrders, setReadyOrders])

  // 2. Lắng nghe WebSocket STOMP
  useEffect(() => {
    const invalidateOrderCaches = () => {
      queryClient.invalidateQueries({ queryKey: ['sessionOrders'] })
      queryClient.invalidateQueries({ queryKey: ['orders', 'staff'] })
      queryClient.invalidateQueries({ queryKey: ['billPreview'] })
      queryClient.invalidateQueries({ queryKey: ['tableDetail'] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverviewReadyOrders'] })
    }

    // Topic Bếp ra món & cập nhật món đã bưng/hủy: /topic/service/ready-dishes
    const unsubReady = subscribeToTopic<ReadyDishItem>(
      '/topic/service/ready-dishes',
      (data) => {
        if (!data || !data.orderItemId) return
        invalidateOrderCaches()
        if (data.status === 'COMPLETED' || data.status === 'CANCELLED') {
          removeReadyDish(data.orderItemId)
          return
        }
        addReadyDish(data)
        audioRef.current?.play().catch(() => {
          // Bỏ qua nếu browser chặn autoplay trước khi có user interaction
        })
      }
    )

    // Topic cập nhật trạng thái đơn bếp & kết quả duyệt hủy món: /topic/kitchen/orders
    const unsubKitchen = subscribeToTopic<{
      type?: string
      orderItemId?: number
      newStatus?: string
      menuItemId?: number
      menuItemName?: string
      tableCode?: string
      tableId?: number
      requestedQuantity?: number
      reason?: string
      occurredAt?: string
    }>(
      '/topic/kitchen/orders',
      (event) => {
        if (!event) return
        invalidateOrderCaches()
        if (
          event.orderItemId &&
          (event.newStatus === 'COMPLETED' || event.newStatus === 'CANCELLED')
        ) {
          removeReadyDish(event.orderItemId)
        }
        if (
          event.type === 'CANCEL_REQUEST_APPROVED' ||
          event.type === 'CANCEL_REQUEST_REJECTED'
        ) {
          const tableLabel = event.tableCode
            ? `Bàn ${event.tableCode}`
            : event.tableId
              ? `Bàn #${event.tableId}`
              : 'Bàn'
          addAlert({
            type: event.type === 'CANCEL_REQUEST_APPROVED' ? 'CANCEL_APPROVED' : 'CANCEL_REJECTED',
            menuItemId: event.menuItemId ?? 0,
            menuItemName: event.menuItemName || 'Món',
            inFlightQuantity: 0,
            affectedTables: [],
            tableName: tableLabel,
            quantity: event.requestedQuantity ?? 1,
            reason: event.reason,
            occurredAt: event.occurredAt || new Date().toISOString(),
          })
          alertAudioRef.current?.play().catch(() => {})
        }
      }
    )

    // Topic cập nhật trạng thái thực đơn từ Bếp (/topic/menu)
    const unsubMenu = subscribeToTopic<MenuStompEvent>('/topic/menu', (event) => {
      if (!event) return
      queryClient.invalidateQueries({ queryKey: ['menu-items'] })

      const occurredAt = event.occurredAt || new Date().toISOString()
      if (event.type === 'MENU_STATUS_CHANGED' && event.menuItemId) {
        if (event.status === 'TEMPORARILY_UNAVAILABLE') {
          addAlert({
            type: 'PAUSED',
            menuItemId: event.menuItemId,
            menuItemName: event.menuItemName || `Món #${event.menuItemId}`,
            inFlightQuantity: event.inFlightQuantity ?? 0,
            affectedTables: Array.isArray(event.affectedTables) ? event.affectedTables : [],
            occurredAt,
          })
          alertAudioRef.current?.play().catch(() => {})
        } else if (event.status === 'AVAILABLE') {
          addAlert({
            type: 'RESUMED',
            menuItemId: event.menuItemId,
            menuItemName: event.menuItemName || `Món #${event.menuItemId}`,
            inFlightQuantity: 0,
            affectedTables: [],
            occurredAt,
          })
          alertAudioRef.current?.play().catch(() => {})
        }
      } else if (event.type === 'MENU_AUTO_PAUSED' && Array.isArray(event.pausedItems)) {
        event.pausedItems.forEach((p) => {
          addAlert({
            type: 'AUTO_PAUSED',
            menuItemId: p.menuItemId,
            menuItemName: p.menuItemName || `Món #${p.menuItemId}`,
            inFlightQuantity: 0,
            affectedTables: [],
            occurredAt,
          })
        })
        if (event.pausedItems.length > 0) {
          alertAudioRef.current?.play().catch(() => {})
        }
      }
    })

    return () => {
      unsubReady()
      unsubKitchen()
      unsubMenu()
    }
  }, [addReadyDish, removeReadyDish, addAlert, queryClient])

  // Gom các món sẵn sàng theo từng bàn và sắp xếp theo thời gian món mới nhất
  const groupedByTable = useMemo(() => {
    const map = new Map<
      number,
      { tableCode: string; items: ReadyDishItem[]; latestReadyAt: number }
    >()

    readyItems.forEach((item) => {
      const itemTime = item.readyAt ? new Date(item.readyAt).getTime() : 0
      if (!map.has(item.tableId)) {
        map.set(item.tableId, {
          tableCode: item.tableCode,
          items: [],
          latestReadyAt: itemTime,
        })
      }
      const entry = map.get(item.tableId)!
      entry.items.push(item)
      if (itemTime > entry.latestReadyAt) {
        entry.latestReadyAt = itemTime
      }
    })

    // Sắp xếp từng bàn: bàn nào có món ra gần nhất sẽ lên TRÊN CÙNG
    return Array.from(map.entries())
      .map(([tableId, val]) => ({
        tableId,
        tableCode: val.tableCode,
        items: val.items.sort(
          (a, b) =>
            new Date(b.readyAt || 0).getTime() - new Date(a.readyAt || 0).getTime()
        ),
        totalCount: val.items.reduce((sum, i) => sum + i.quantity, 0),
        latestReadyAt: val.latestReadyAt,
      }))
      .sort((a, b) => b.latestReadyAt - a.latestReadyAt)
  }, [readyItems])

  const totalReadyDishes = readyItems.reduce((sum, i) => sum + i.quantity, 0)
  const unreadAlertsCount = alerts.filter((a) => !a.read).length
  const totalBadgeCount = totalReadyDishes + unreadAlertsCount

  // Đánh dấu đã đọc khi mở tab Thông tin bếp (chỉ tắt badge chưa đọc, giữ nguyên danh sách)
  useEffect(() => {
    if (isOpen && activeTab === 'info' && unreadAlertsCount > 0) {
      markAllRead()
    }
  }, [isOpen, activeTab, unreadAlertsCount, markAllRead])

  const handleNavigateToTable = (tableId: number) => {
    onClose()
    navigate(`/tables/${tableId}`)
  }

  return (
    <div className="relative">
      {/* Nút biểu tượng Thông báo từ Bếp trên Header */}
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          'relative p-2 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
          totalReadyDishes > 0
            ? 'text-status-ready bg-status-ready/10 hover:bg-status-ready/20 animate-pulse'
            : unreadAlertsCount > 0
              ? 'text-amber-300 bg-amber-400/15 hover:bg-amber-400/25 animate-pulse'
              : 'text-white/80 hover:bg-primary-hover hover:text-white'
        )}
        title="Thông báo từ Bếp"
        aria-label="Thông báo từ Bếp"
      >
        <Utensils className="w-5 h-5" />

        {totalBadgeCount > 0 && (
          <span
            className={cn(
              'absolute -top-1 -right-1 w-5 h-5 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-md',
              totalReadyDishes > 0 ? 'bg-status-ready' : 'bg-amber-500'
            )}
          >
            {totalBadgeCount > 9 ? '9+' : totalBadgeCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel Thông báo từ Bếp (2 tab: Món chờ trả | Thông tin bếp) */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="fixed inset-x-3 top-16 mt-2 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 bg-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in-50 duration-200 text-text">
            {/* Header của Panel */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                <span className="font-semibold text-sm text-text">
                  Thông báo từ Bếp
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-muted hover:text-text p-1 rounded transition-colors"
                title="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2 Tab nhỏ */}
            <div className="grid grid-cols-2 border-b border-border bg-surface/40 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('ready')}
                className={cn(
                  'py-2.5 px-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer',
                  activeTab === 'ready'
                    ? 'border-primary text-primary bg-card'
                    : 'border-transparent text-muted hover:text-text'
                )}
              >
                <span>Món chờ trả</span>
                {totalReadyDishes > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-status-ready text-white font-bold">
                    {totalReadyDishes}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('info')}
                className={cn(
                  'py-2.5 px-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer',
                  activeTab === 'info'
                    ? 'border-primary text-primary bg-card'
                    : 'border-transparent text-muted hover:text-text'
                )}
              >
                <span>Thông tin bếp</span>
                {unreadAlertsCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500 text-white font-bold">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>
            </div>

            {activeTab === 'ready' ? (
              /* Tab 1: Danh sách món READY nhóm theo bàn */
              <div className="max-h-80 overflow-y-auto divide-y divide-border">
              {groupedByTable.length === 0 ? (
                <div className="p-6 text-center text-muted text-sm">
                  <Utensils className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  Hiện không có món nào đang chờ trả
                </div>
              ) : (
                groupedByTable.map((group, idx) => (
                  <div
                    key={group.tableId}
                    className={cn(
                      'p-3.5 transition-colors',
                      idx % 2 === 0 ? 'bg-card hover:bg-surface/60' : 'bg-surface/35 hover:bg-surface/75'
                    )}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-sm text-primary uppercase">
                          Bàn {group.tableCode}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-status-ready/15 text-status-ready">
                          {group.totalCount} món sẵn sàng
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleNavigateToTable(group.tableId)}
                        className="text-xs h-7 px-2 text-primary hover:bg-primary/10 gap-1 font-semibold"
                      >
                        Đến bàn
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>

                    <ul className="space-y-1.5 pl-2 border-l-2 border-status-ready/40">
                      {group.items.map((item, itemIdx) => (
                        <li
                          key={item.orderItemId}
                          className={cn(
                            'flex items-start justify-between text-xs py-1 px-1.5 rounded transition-colors',
                            itemIdx % 2 === 1 ? 'bg-surface/50' : 'bg-transparent'
                          )}
                        >
                          <div className="pr-2">
                            <span className="font-medium text-text">
                              {item.quantity}x {item.menuItemName}
                            </span>
                            {item.note && (
                              <p className="text-[10px] text-muted italic">
                                ({item.note})
                              </p>
                            )}
                          </div>
                          {item.readyAt && (
                            <span className="text-[10px] text-muted shrink-0">
                              {new Date(item.readyAt).toLocaleTimeString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
              </div>
            ) : (
              /* Tab 2: Lịch sử thông báo trạng thái món từ Bếp */
              <div className="max-h-80 overflow-y-auto divide-y divide-border">
                  {alerts.length === 0 ? (
                    <div className="p-6 text-center text-muted text-sm">
                      <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      Chưa có thông báo thay đổi món từ bếp
                    </div>
                  ) : (
                    alerts.map((alert) => {
                      const isPositive =
                        alert.type === 'RESUMED' || alert.type === 'CANCEL_APPROVED'
                      const isCancelDecision =
                        alert.type === 'CANCEL_APPROVED' || alert.type === 'CANCEL_REJECTED'
                      const timeText = new Date(alert.occurredAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                      return (
                        <div
                          key={alert.id}
                          className={cn(
                            'p-3.5 flex items-start gap-2.5 text-xs',
                            isPositive
                              ? 'border-l-4 border-l-status-ready bg-card'
                              : alert.type === 'CANCEL_REJECTED'
                                ? 'border-l-4 border-l-status-cancelled bg-card'
                                : 'border-l-4 border-l-status-pending bg-card'
                          )}
                        >
                          {isPositive ? (
                            <CheckCircle2 className="w-4 h-4 text-status-ready shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle
                              className={cn(
                                'w-4 h-4 shrink-0 mt-0.5',
                                alert.type === 'CANCEL_REJECTED'
                                  ? 'text-status-cancelled'
                                  : 'text-status-pending'
                              )}
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-text truncate">
                                {isCancelDecision && alert.quantity
                                  ? `${alert.quantity}x ${alert.menuItemName}`
                                  : alert.menuItemName}
                              </span>
                              <span className="text-[10px] text-muted font-mono shrink-0">
                                {timeText}
                              </span>
                            </div>
                            <p
                              className={cn(
                                'mt-0.5 font-medium',
                                isPositive
                                  ? 'text-status-ready'
                                  : alert.type === 'CANCEL_REJECTED'
                                    ? 'text-status-cancelled'
                                    : 'text-amber-700'
                              )}
                            >
                              {alert.type === 'RESUMED'
                                ? 'Món đã hoạt động trở lại'
                                : alert.type === 'AUTO_PAUSED'
                                  ? 'Tự động tạm ngưng do hết nguyên liệu tồn kho'
                                  : alert.type === 'CANCEL_APPROVED'
                                    ? `Bếp đã duyệt hủy (${alert.tableName || ''})`
                                    : alert.type === 'CANCEL_REJECTED'
                                      ? `Bếp từ chối hủy (${alert.tableName || ''})`
                                      : 'Bếp vừa báo tạm ngưng phục vụ'}
                            </p>
                            {alert.type === 'CANCEL_REJECTED' && alert.reason && (
                              <p className="mt-1 text-[11px] text-text bg-red-50 border border-red-200 rounded px-2 py-1">
                                Lý do: {alert.reason}
                              </p>
                            )}
                            {!isPositive && !isCancelDecision && alert.inFlightQuantity > 0 && (
                              <p className="mt-1 text-[11px] text-text bg-amber-50 border border-amber-200 rounded px-2 py-1">
                                Đang có <strong>{alert.inFlightQuantity} suất</strong> chờ trong bếp:{' '}
                                {alert.affectedTables.join(', ')}
                              </p>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
