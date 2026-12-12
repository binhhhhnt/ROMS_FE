import { useCallback, useEffect, useRef, useState } from 'react'
import { Outlet, Link, NavLink, useNavigate, useMatch, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/app/store/authStore'
import { authApi } from '@/features/auth/api/authApi'
import { Button } from '@/shared/components/ui/button'
import {
  UtensilsCrossed,
  LogOut,
  ClipboardList,
  LayoutDashboard,
  Boxes,
  History,
  ClipboardCheck,
  BookOpen,
  ShoppingBag,
  Receipt,
  BarChart3,
  FolderOpen,
  Monitor,
  UserCog,
  Users,
  Layers,
  LayoutGrid,
  Sparkles,
  Sliders,
  Tag,
  ReceiptText,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  QrCode,
  ChefHat,
  Flame,
  Printer,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { StaffCallPanel } from '@/features/tables/components/StaffCallPanel'
import { KitchenNotificationsPanel } from '@/features/tables/components/KitchenNotificationsPanel'
import { useKitchenAlertsStore } from '@/features/tables/store/kitchenAlertsStore'
import { QrOrderNotificationPanel } from '@/features/qr/components/QrOrderNotificationPanel'

interface SidebarNavItem {
  to: string
  label: string
  icon: LucideIcon
  visible: boolean
  isActiveOverride?: boolean
}

interface SidebarNavGroup {
  id: string
  title: string
  items: SidebarNavItem[]
}

const getNavLinkClassName = ({
  isActive,
  collapsed,
}: {
  isActive: boolean
  collapsed?: boolean
}) =>
  cn(
    'flex items-center rounded-md text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
    collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2',
    isActive
      ? 'bg-surface text-primary font-semibold shadow-[inset_3px_0_0_var(--color-accent)]'
      : 'text-text hover:bg-surface/50'
  )

export function StaffLayout() {
  const { user, clearAuth } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const isReportsPage = Boolean(useMatch('/owner/reports/*'))

  const [isCollapsed, setIsCollapsed] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [activePanel, setActivePanel] = useState<'qr' | 'ready' | 'calls' | null>(null)
  const mainRef = useRef<HTMLElement>(null)

  const closeAllPanels = useCallback(() => setActivePanel(null), [])
  const toggleQrPanel = useCallback(
    () => setActivePanel((prev) => (prev === 'qr' ? null : 'qr')),
    []
  )
  const toggleReadyPanel = useCallback(
    () => setActivePanel((prev) => (prev === 'ready' ? null : 'ready')),
    []
  )
  const toggleCallsPanel = useCallback(
    () => setActivePanel((prev) => (prev === 'calls' ? null : 'calls')),
    []
  )

  // Close mobile drawer and reset scroll position when route changes
  useEffect(() => {
    setIsMobileOpen(false)
    window.scrollTo(0, 0)
    mainRef.current?.scrollTo(0, 0)
  }, [location.pathname])

  const handleLogout = async () => {
    try {
      await authApi.logout()
    } catch {
      // ignore
    } finally {
      useKitchenAlertsStore.getState().clearAll()
      clearAuth()
      navigate('/login')
    }
  }

  const isOwner = user?.role === 'OWNER'
  const isCashierOrOwner = isOwner || user?.role === 'CASHIER_STAFF'
  const isServiceOrOwner = isOwner || user?.role === 'SERVICE_STAFF' || user?.role === 'CASHIER_STAFF'
  const isInventoryOrOwner = isOwner || user?.role === 'INVENTORY_STAFF'
  const canViewOrdersAndSessions = isServiceOrOwner || isInventoryOrOwner

  const navGroups: SidebarNavGroup[] = [
    {
      id: 'overview',
      title: 'Tổng quan & Báo cáo',
      items: [
        { to: '/owner/dashboard', label: 'Tổng quan', icon: LayoutDashboard, visible: isOwner },
        {
          to: '/owner/reports/revenue',
          label: 'Báo cáo & Thống kê',
          icon: BarChart3,
          visible: isOwner,
          isActiveOverride: isReportsPage,
        },
      ],
    },
    {
      id: 'finance',
      title: 'Tài chính',
      items: [
        { to: '/bills', label: 'Lịch sử hóa đơn', icon: ReceiptText, visible: isCashierOrOwner },
        { to: '/expenses', label: 'Quản lý chi phí', icon: Receipt, visible: isCashierOrOwner },
      ],
    },
    {
      id: 'operations',
      title: 'Vận hành bàn & Đơn',
      items: [
        { to: '/tables', label: 'Sơ đồ bàn', icon: Layers, visible: isServiceOrOwner },
        { to: '/staff/qr-orders', label: 'Xác nhận đơn QR', icon: QrCode, visible: isServiceOrOwner },
        { to: '/staff/orders', label: 'Danh sách đơn', icon: ClipboardList, visible: canViewOrdersAndSessions },
        { to: '/sessions/history', label: 'Lịch sử phiên bàn', icon: History, visible: canViewOrdersAndSessions },
        { to: '/ai-assistant', label: 'Trợ lý AI', icon: Sparkles, visible: isServiceOrOwner },
      ],
    },
    {
      id: 'menu',
      title: 'Thực đơn & Khuyến mãi',
      items: [
        { to: '/owner/categories', label: 'Danh mục món', icon: FolderOpen, visible: isOwner },
        { to: '/owner/menu-items', label: 'Danh sách món', icon: UtensilsCrossed, visible: isOwner },
        { to: '/owner/recipes', label: 'Công thức món (BOM)', icon: BookOpen, visible: isOwner },
        { to: '/owner/promotions', label: 'Khuyến mãi', icon: Tag, visible: isOwner },
      ],
    },
    {
      id: 'inventory',
      title: 'Kho & Nhập hàng',
      items: [
        { to: '/inventory/ingredients', label: 'Nguyên vật liệu & Tồn kho', icon: Boxes, visible: isInventoryOrOwner },
        { to: '/inventory/production-batches', label: 'Phiếu chế biến BTS', icon: Flame, visible: isInventoryOrOwner },
        { to: '/inventory/purchases', label: 'Phiếu nhập hàng', icon: ShoppingBag, visible: isInventoryOrOwner },
        { to: '/inventory/checks', label: 'Kiểm kê kho', icon: ClipboardCheck, visible: isInventoryOrOwner },
        { to: '/inventory/movements', label: 'Biến động kho', icon: History, visible: isInventoryOrOwner },
      ],
    },
    {
      id: 'system',
      title: 'Hệ thống',
      items: [
        { to: '/kitchen/cooking', label: 'Bếp', icon: ChefHat, visible: isOwner },
        { to: '/owner/kitchen-stations', label: 'Trạm bếp (KDS)', icon: Monitor, visible: isOwner },
        { to: '/owner/users', label: 'Quản lý tài khoản', icon: Users, visible: isOwner },
        { to: '/owner/tables', label: 'Quản lý bàn & khu vực', icon: LayoutGrid, visible: isOwner },
        { to: '/owner/qr-tables', label: 'Quản lý QR bàn', icon: QrCode, visible: isOwner },
        { to: '/owner/print-templates', label: 'Quản lý phiếu in', icon: Printer, visible: isOwner },
        { to: '/settings/printers', label: 'Cài đặt máy in', icon: Printer, visible: isServiceOrOwner },
        { to: '/owner/settings', label: 'Cài đặt & Thuế', icon: Sliders, visible: isOwner },
      ],
    },
  ]

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.visible),
    }))
    .filter((group) => group.items.length > 0)

  const renderNavLinks = (collapsed: boolean) => (
    <>
      {visibleGroups.map((group, groupIndex) => (
        <div
          key={group.id}
          className={cn(
            'flex flex-col gap-1',
            groupIndex > 0 && 'mt-2 pt-2 border-t border-border/60'
          )}
        >
          {!collapsed && (
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted/80 select-none">
              {group.title}
            </div>
          )}
          {group.items.map((item) => {
            const Icon = item.icon
            if (item.isActiveOverride !== undefined) {
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  aria-current={item.isActiveOverride ? 'page' : undefined}
                  className={() =>
                    getNavLinkClassName({ isActive: item.isActiveOverride!, collapsed })
                  }
                >
                  <Icon className="w-4 h-4 text-accent shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              )
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) => getNavLinkClassName({ isActive, collapsed })}
              >
                <Icon className="w-4 h-4 text-accent shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            )
          })}
        </div>
      ))}

      {/* Bottom Profile Link */}
      <NavLink
        to="/profile"
        title={collapsed ? 'Hồ sơ & Bảo mật' : undefined}
        className={({ isActive }) =>
          cn(
            getNavLinkClassName({ isActive, collapsed }),
            'mt-auto pt-2 border-t border-border'
          )
        }
      >
        <UserCog className="w-4 h-4 text-accent shrink-0" />
        {!collapsed && <span className="truncate">Hồ sơ & Bảo mật</span>}
      </NavLink>
    </>
  )

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Header */}
      <header className="bg-primary text-white h-16 px-4 md:px-6 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            className="md:hidden p-2 -ml-1 rounded-lg text-white hover:bg-primary-hover transition-colors"
            aria-label="Mở menu điều hướng"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="w-9 h-9 rounded bg-accent/20 flex items-center justify-center text-accent">
            <UtensilsCrossed className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight">ROMS</span>
            <span className="text-xs text-surface ml-2 hidden sm:inline">
              | Vận hành Nhà hàng
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          {isServiceOrOwner && (
            <>
              <QrOrderNotificationPanel
                isOpen={activePanel === 'qr'}
                onToggle={toggleQrPanel}
                onClose={closeAllPanels}
              />
              <KitchenNotificationsPanel
                isOpen={activePanel === 'ready'}
                onToggle={toggleReadyPanel}
                onClose={closeAllPanels}
              />
              <StaffCallPanel
                isOpen={activePanel === 'calls'}
                onToggle={toggleCallsPanel}
                onClose={closeAllPanels}
              />
            </>
          )}
          <Link
            to="/profile"
            className="text-right text-xs hover:opacity-80 transition-opacity p-1 rounded hidden sm:block"
            title="Xem hồ sơ cá nhân"
          >
            <div className="font-medium text-white">{user?.fullName || user?.username}</div>
            <div className="text-surface/80">{user?.role}</div>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="text-white hover:bg-primary-hover hover:text-white"
          >
            <LogOut className="w-4 h-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </Button>
        </div>
      </header>

      {/* Mobile Sidebar Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setIsMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-card border-r border-border p-4 flex flex-col gap-1 shadow-2xl overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded bg-primary flex items-center justify-center text-white">
                  <UtensilsCrossed className="w-4 h-4" />
                </div>
                <span className="font-bold text-sm text-primary">ROMS Menu</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                className="p-1.5 rounded-lg text-muted hover:text-text hover:bg-surface transition-colors"
                aria-label="Đóng menu điều hướng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderNavLinks(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex">
        {/* Desktop Side Nav */}
        <aside
          className={cn(
            'hidden md:flex bg-card border-r border-border flex-col gap-1 transition-all duration-200 shrink-0',
            isCollapsed ? 'w-16 p-2' : 'w-56 p-4'
          )}
        >
          <div
            className={cn(
              'flex items-center mb-2 pb-2 border-b border-border/60',
              isCollapsed ? 'justify-center' : 'justify-between'
            )}
          >
            {!isCollapsed && (
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted px-1">
                Điều hướng
              </span>
            )}
            <button
              type="button"
              onClick={() => setIsCollapsed((prev) => !prev)}
              className="p-1.5 rounded-md text-muted hover:text-text hover:bg-surface transition-colors"
              title={isCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              aria-label={isCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
            >
              {isCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {renderNavLinks(isCollapsed)}
        </aside>

        {/* Page Content */}
        <main ref={mainRef} className="flex-1 p-4 md:p-6 overflow-auto min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
