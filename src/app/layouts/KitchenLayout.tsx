import { useEffect, useRef, useState } from 'react'
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/app/store/authStore'
import { authApi } from '@/features/auth/api/authApi'
import { settingsApi } from '@/features/settings/api/settingsApi'
import { resolveLocalPrintConfig } from '@/shared/utils/localPrintSettings'
import { kitchenApi } from '@/features/kitchen/api/kitchenApi'
import { printKitchenOrderTicketViaBrowser } from '@/features/kitchen/utils/kitchenTicketPrinter'
import { useKdsSettingsStore, type KdsBellMode } from '@/features/kitchen/store/kdsSettingsStore'
import { useActiveKitchenStations } from '@/features/kitchen/hooks/useKitchenStations'
import { KdsLeftSidebar, type KdsNavItem } from '@/features/kitchen/components/KdsLeftSidebar'
import { KdsStationPickerModal } from '@/features/kitchen/components/KdsStationPickerModal'
import { KdsNotificationsButton } from '@/features/kitchen/components/KdsNotificationsButton'
import { subscribeToTopic } from '@/shared/lib/stomp'
import { Button } from '@/shared/components/ui/button'
import { ChefHat, LogOut, Flame, Layers, CheckCircle2, UtensilsCrossed, BookOpen, LayoutDashboard, Menu, BellRing, Monitor, Ban, Printer } from 'lucide-react'
import { cn } from '@/shared/utils/cn'

const BELL_COOLDOWN_MS = 1000
const MAX_NOTIFIED_ORDER_IDS = 200

interface PendingBellOrder {
  orderId: number
  tableName: string
  totalItems: number
}

interface PendingCancelBellAlert {
  orderItemId: number
  orderId: number
  tableName: string
  menuItemName: string
  requestedQuantity: number
  reason: string
}

export function KitchenLayout() {
  const { user, clearAuth } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isStationPickerOpen, setIsStationPickerOpen] = useState(false)
  const [pendingBellOrders, setPendingBellOrders] = useState<PendingBellOrder[]>([])
  const [pendingCancelBellAlerts, setPendingCancelBellAlerts] = useState<PendingCancelBellAlert[]>([])
  const mainRef = useRef<HTMLElement>(null)
  const {
    bellMode,
    selectedStationIds,
    hasPickedStation,
    setSelectedStationIds,
    setHasPickedStation,
    applyStationSelection,
  } = useKdsSettingsStore()

  const { data: activeStations = [] } = useActiveKitchenStations()
  const showStationSelector = activeStations.length >= 2

  // Sync saved station selection with active stations
  useEffect(() => {
    if (activeStations.length === 0) return
    if (activeStations.length === 1) {
      if (selectedStationIds.length > 0) {
        setSelectedStationIds([])
      }
      return
    }
    if (selectedStationIds.length > 0) {
      const activeIds = new Set(activeStations.map((s) => s.id))
      const valid = selectedStationIds.filter((id) => activeIds.has(id))
      if (valid.length !== selectedStationIds.length) {
        setSelectedStationIds(valid)
        if (valid.length === 0) {
          setHasPickedStation(false)
        }
      }
    }
  }, [activeStations, selectedStationIds, setSelectedStationIds, setHasPickedStation])

  const currentStationLabel = (() => {
    if (!showStationSelector) return activeStations[0]?.name ?? 'Bếp chính'
    if (selectedStationIds.length === 0) return 'Tất cả trạm'
    const selectedNames = activeStations
      .filter((s) => selectedStationIds.includes(s.id))
      .map((s) => s.name)
    if (selectedNames.length === 0) return 'Tất cả trạm'
    return selectedNames.join(', ')
  })()

  const mustPickStation = showStationSelector && !hasPickedStation
  const bellModeRef = useRef<KdsBellMode>(bellMode)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const lastPlayedAtRef = useRef<number>(0)
  const notifiedOrderIdsRef = useRef<Set<number>>(new Set())

  const { data: settings } = useQuery({
    queryKey: ['restaurant-settings'],
    queryFn: () => settingsApi.getSettings(),
  })
  const { data: pendingCancelRequests = [] } = useQuery({
    queryKey: ['kitchen', 'cancel-requests', 'pending', selectedStationIds],
    queryFn: () => kitchenApi.getPendingCancelRequests(selectedStationIds),
    staleTime: 5000,
    refetchInterval: 20000,
  })
  const selectedStationIdsRef = useRef<number[]>(selectedStationIds)
  useEffect(() => {
    selectedStationIdsRef.current = selectedStationIds
  }, [selectedStationIds])
  const settingsRef = useRef(settings)
  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  const stopBellAudio = () => {
    if (!audioRef.current) return
    audioRef.current.pause()
    audioRef.current.loop = false
    audioRef.current.currentTime = 0
  }

  useEffect(() => {
    bellModeRef.current = bellMode
    if (bellMode !== 'until_ok') {
      stopBellAudio()
      setPendingBellOrders([])
    }
  }, [bellMode])

  useEffect(() => {
    setIsSidebarOpen(false)
    window.scrollTo(0, 0)
    mainRef.current?.scrollTo(0, 0)
  }, [location.pathname])

  // Khởi tạo audio thông báo order mới vào bếp
  useEffect(() => {
    const audio = new Audio('/sounds/bell.mp3')
    audio.volume = 0.7
    audio.preload = 'auto'
    audioRef.current = audio

    return () => {
      audio.pause()
      audio.loop = false
    }
  }, [])

  // Realtime STOMP Subscription at layout level to keep kitchen queries in sync across tabs
  useEffect(() => {
    const unsub = subscribeToTopic<Record<string, unknown>>(
      '/topic/kitchen/orders',
      (event) => {
        queryClient.invalidateQueries({ queryKey: ['kitchen', 'orders'] })

        if (event && typeof event === 'object' && typeof event.type === 'string') {
          if (event.type.startsWith('CANCEL_REQUEST_')) {
            queryClient.invalidateQueries({ queryKey: ['kitchen', 'cancel-requests'] })
          }
          if (event.type === 'CANCEL_REQUEST_CREATED' && typeof event.orderItemId === 'number') {
            const stationFilter = selectedStationIdsRef.current
            const eventStationId = typeof event.stationId === 'number' ? event.stationId : null
            if (stationFilter.length > 0 && eventStationId != null && !stationFilter.includes(eventStationId)) {
              return
            }
            const orderItemId = event.orderItemId
            const orderId = typeof event.orderId === 'number' ? event.orderId : 0
            const tableName =
              typeof event.tableCode === 'string' && event.tableCode.trim()
                ? `Bàn ${event.tableCode}`
                : typeof event.tableId === 'number'
                  ? `Bàn #${event.tableId}`
                  : 'Bàn'
            const menuItemName =
              typeof event.menuItemName === 'string' ? event.menuItemName : 'Món'
            const requestedQuantity =
              typeof event.requestedQuantity === 'number' ? event.requestedQuantity : 1
            const reason = typeof event.reason === 'string' ? event.reason : ''

            setPendingCancelBellAlerts((prev) =>
              prev.some((a) => a.orderItemId === orderItemId)
                ? prev
                : [...prev, { orderItemId, orderId, tableName, menuItemName, requestedQuantity, reason }]
            )
            if (audioRef.current && (audioRef.current.paused || !audioRef.current.loop)) {
              audioRef.current.loop = true
              audioRef.current.currentTime = 0
              audioRef.current.play().catch(() => { })
            }
            return
          }
        }

        const isNewKitchenOrder =
          Boolean(event) &&
          typeof event === 'object' &&
          typeof event.totalItems === 'number' &&
          typeof event.orderId === 'number' &&
          !('oldStatus' in event) &&
          !('orderItemId' in event)

        if (!isNewKitchenOrder) return

        const orderId = event.orderId as number
        if (notifiedOrderIdsRef.current.has(orderId)) return
        notifiedOrderIdsRef.current.add(orderId)
        if (notifiedOrderIdsRef.current.size > MAX_NOTIFIED_ORDER_IDS) {
          const oldestOrderId = notifiedOrderIdsRef.current.values().next().value
          if (oldestOrderId !== undefined) {
            notifiedOrderIdsRef.current.delete(oldestOrderId)
          }
        }

        const currentBellMode = bellModeRef.current
        if (currentBellMode === 'single') {
          const now = Date.now()
          if (audioRef.current && now - lastPlayedAtRef.current >= BELL_COOLDOWN_MS) {
            lastPlayedAtRef.current = now
            audioRef.current.loop = false
            audioRef.current.currentTime = 0
            audioRef.current.play().catch(() => {
              // Bỏ qua nếu browser chặn autoplay trước khi có user interaction
            })
          }
        } else if (currentBellMode === 'until_ok') {
          const tableName =
            typeof event.tableName === 'string' && event.tableName.trim()
              ? event.tableName
              : typeof event.tableId === 'number'
                ? `Bàn #${event.tableId}`
                : 'Bàn mới'
          const totalItems = event.totalItems as number

          setPendingBellOrders((prev) =>
            prev.some((o) => o.orderId === orderId)
              ? prev
              : [...prev, { orderId, tableName, totalItems }]
          )

          if (audioRef.current && (audioRef.current.paused || !audioRef.current.loop)) {
            audioRef.current.loop = true
            audioRef.current.currentTime = 0
            audioRef.current.play().catch(() => {
              // Bỏ qua nếu browser chặn autoplay trước khi có user interaction
            })
          }
        }

        const currentSettings = settingsRef.current
        if (currentSettings?.printKitchenOrderTicket) {
          settingsApi
            .isPrintAgentOnline()
            .then(async (agentOnline) => {
              if (agentOnline) {
                // Print Agent đã nhận lệnh KITCHEN_ORDER tự động từ Backend OrderServiceImpl
                return
              }
              const order = await kitchenApi.getKitchenOrderById(orderId)
              const activeItems = order.items.filter(
                (i) => i.status === 'PENDING' || i.status === 'COOKING'
              )
              if (activeItems.length === 0) return
              printKitchenOrderTicketViaBrowser({
                tableCode: order.tableCode || `Bàn #${order.tableId}`,
                orderId: order.id,
                orderCreatedAt: order.createdAt,
                items: activeItems.map((i) => ({
                  itemName: i.menuItemName,
                  quantity: i.quantity,
                  note: i.note,
                })),
                paperSize: resolveLocalPrintConfig('KITCHEN_ORDER').paperSize,
              })
            })
            .catch(() => {
              // Bỏ qua nếu không tải được chi tiết đơn để in tự động
            })
        }
      }
    )

    return () => {
      unsub()
    }
  }, [queryClient])

  const handleAcknowledgeBell = () => {
    stopBellAudio()
    setPendingBellOrders([])
  }

  const handleAcknowledgeCancelBell = (navigateToTab: boolean) => {
    stopBellAudio()
    setPendingCancelBellAlerts([])
    if (navigateToTab) {
      navigate('/kitchen/cancel-requests')
    }
  }

  const handleLogout = async () => {
    try {
      await authApi.logout()
    } catch {
      // ignore
    } finally {
      clearAuth()
      navigate('/login')
    }
  }

  const navItems: KdsNavItem[] = [
    { label: 'Xử lý', path: '/kitchen/cooking', icon: Flame },
    { label: 'Tổng hợp', path: '/kitchen/summary', icon: Layers },
    { label: 'Chờ trả đồ', path: '/kitchen/ready', icon: CheckCircle2 },
    {
      label: 'Yêu cầu hủy',
      path: '/kitchen/cancel-requests',
      icon: Ban,
      badgeCount: pendingCancelRequests.length,
    },
  ]

  const extraNavItems: KdsNavItem[] = [
    { label: 'Trạng thái món', path: '/kitchen/menu-availability', icon: UtensilsCrossed },
    { label: 'Phiếu chế biến BTS', path: '/kitchen/production-batches', icon: Flame },
    { label: 'Công thức (BOM)', path: '/kitchen/recipes', icon: BookOpen },
    { label: 'Cài đặt máy in', path: '/kitchen/printer-settings', icon: Printer },
  ]

  return (
    <div className="min-h-screen bg-background text-text flex flex-col font-sans">
      {/* KDS Header */}
      <header className="bg-primary text-white h-16 px-4 md:px-6 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 -ml-1 rounded-lg text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Mở menu & cài đặt KDS"
            title="Cài đặt KDS"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 text-white font-bold text-lg sm:text-xl tracking-wide">
            <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-accent">
              <ChefHat className="w-5 h-5 text-white" />
            </div>
            <span>ROMS KDS</span>
          </div>

          <nav className="hidden lg:flex items-center gap-1.5 ml-6">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = location.pathname === item.path
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    'flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                    isActive
                      ? 'bg-white/20 text-white shadow-xs'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white tabular-nums leading-none">
                      {item.badgeCount > 99 ? '99+' : item.badgeCount}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          {showStationSelector && hasPickedStation && (
            <span
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-white text-xs font-semibold border border-white/20"
              title="Trạm KDS hiện tại (có thể đổi trong menu bên trái)"
            >
              <Monitor className="w-3.5 h-3.5 text-sky-200" />
              <span className="max-w-[140px] truncate">{currentStationLabel}</span>
            </span>
          )}

          <KdsNotificationsButton />

          <span className="text-xs text-white/80 hidden sm:inline">
            {user?.role === 'OWNER' ? 'Quản lý: ' : 'Đầu bếp: '}<strong>{user?.fullName || user?.username}</strong>
          </span>

          {user?.role === 'OWNER' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/owner/dashboard')}
              className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs flex items-center gap-1.5"
              title="Về trang quản trị"
            >
              <LayoutDashboard className="w-4 h-4 sm:mr-1" />
              <span className="hidden sm:inline">Về trang quản trị</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="text-white hover:bg-white/10 hover:text-white text-xs"
            title="Thoát KDS"
          >
            <LogOut className="w-4 h-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Thoát KDS</span>
          </Button>
        </div>
      </header>

      {/* Extracted KDS Left Sidebar Drawer */}
      <KdsLeftSidebar
        isOpen={isSidebarOpen}
        currentPath={location.pathname}
        navItems={navItems}
        extraNavItems={extraNavItems}
        showStationSection={showStationSelector}
        currentStationLabel={currentStationLabel}
        onClose={() => setIsSidebarOpen(false)}
        onOpenStationPicker={() => setIsStationPickerOpen(true)}
      />

      {/* Mandatory First-Time / Switch Station Modal */}
      {showStationSelector && (mustPickStation || isStationPickerOpen) && (
        <KdsStationPickerModal
          stations={activeStations}
          selectedStationIds={selectedStationIds}
          hasPickedStation={hasPickedStation}
          required={mustPickStation}
          onSelect={(selection) => {
            applyStationSelection(selection)
            setIsStationPickerOpen(false)
          }}
          onClose={() => setIsStationPickerOpen(false)}
        />
      )}

      {/* Mode 'until_ok': Persistent Order Alert Modal */}
      {pendingBellOrders.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-card border-2 border-red-500 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0 animate-bounce">
                <BellRing className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-text">
                  Có đơn mới vào bếp!
                </h2>
                <p className="text-xs text-muted">
                  Chuông sẽ tiếp tục kêu cho đến khi bếp bấm xác nhận bên dưới.
                </p>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto divide-y divide-border rounded-lg border border-border bg-surface/40">
              {pendingBellOrders.map((order) => (
                <div
                  key={order.orderId}
                  className="px-3.5 py-2.5 flex items-center justify-between text-sm"
                >
                  <span className="font-bold text-text">
                    {order.tableName} <span className="font-mono text-xs text-muted">#{order.orderId}</span>
                  </span>
                  <span className="text-xs font-semibold text-primary">
                    {order.totalItems} món
                  </span>
                </div>
              ))}
            </div>

            <Button
              type="button"
              variant="primary"
              onClick={handleAcknowledgeBell}
              className="w-full h-12 text-base font-bold bg-red-600 hover:bg-red-700 text-white"
            >
              OK / Đã nhận đơn
            </Button>
          </div>
        </div>
      )}

      {/* Persistent Cancel Request Alert Modal (continuous bell) */}
      {pendingCancelBellAlerts.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-card border-2 border-red-600 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0 animate-bounce">
                <Ban className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-text">
                  Có yêu cầu hủy món cần Bếp duyệt!
                </h2>
                <p className="text-xs text-muted">
                  Chuông sẽ kêu liên tục cho đến khi Bếp xác nhận đã nghe hoặc mở màn hình duyệt.
                </p>
              </div>
            </div>

            <div className="max-h-52 overflow-y-auto divide-y divide-border rounded-lg border border-border bg-surface/40">
              {pendingCancelBellAlerts.map((alert) => (
                <div
                  key={alert.orderItemId}
                  className="px-3.5 py-2.5 space-y-0.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-text">
                      {alert.tableName}{' '}
                      <span className="font-mono text-muted">#{alert.orderId}</span>
                    </span>
                    <span className="font-mono font-bold text-status-cancelled">
                      Xin hủy {alert.requestedQuantity}x
                    </span>
                  </div>
                  <div className="font-semibold text-primary">
                    {alert.menuItemName}
                  </div>
                  {alert.reason && (
                    <div className="text-muted">Lý do: {alert.reason}</div>
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleAcknowledgeCancelBell(false)}
                className="h-11 text-xs font-semibold"
              >
                Đã nghe / Tắt chuông
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => handleAcknowledgeCancelBell(true)}
                className="h-11 text-xs font-bold"
              >
                Xem &amp; Duyệt ngay
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* KDS Main Screen */}
      <main ref={mainRef} className="flex-1 p-4 md:p-6 overflow-auto bg-background min-w-0">
        <Outlet />
      </main>
    </div>
  )
}
