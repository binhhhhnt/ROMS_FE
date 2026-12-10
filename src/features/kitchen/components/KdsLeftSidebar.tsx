import { Link, NavLink } from 'react-router-dom'
import {
  ChefHat,
  Monitor,
  SlidersHorizontal,
  UserCog,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useKdsSettingsStore, type KdsBellMode } from '@/features/kitchen/store/kdsSettingsStore'
import { handleNumericKeyDown, handleNumericPaste } from '@/shared/utils/numericInput'
import { cn } from '@/shared/utils/cn'

export interface KdsNavItem {
  path: string
  label: string
  icon: LucideIcon
  badgeCount?: number
}

const KDS_BELL_MODE_OPTIONS: {
  value: KdsBellMode
  label: string
  description: string
}[] = [
    {
      value: 'single',
      label: 'Kêu 1 lần khi có đơn mới',
      description: 'Phát tiếng chuông 1 lần mỗi khi có order mới gửi vào bếp.',
    },
    {
      value: 'until_ok',
      label: 'Kêu liên tục tới khi bấm OK',
      description: 'Chuông lặp liên tục kèm thông báo nổi cho tới khi bếp bấm xác nhận.',
    },
    {
      value: 'off',
      label: 'Tắt tiếng chuông',
      description: 'Chỉ cập nhật đơn mới trên màn hình, không phát âm thanh.',
    },
  ]

interface KdsLeftSidebarProps {
  isOpen: boolean
  currentPath: string
  navItems: KdsNavItem[]
  extraNavItems?: KdsNavItem[]
  showStationSection: boolean
  currentStationLabel: string
  onClose: () => void
  onOpenStationPicker: () => void
}

export function KdsLeftSidebar({
  isOpen,
  currentPath,
  navItems,
  extraNavItems = [],
  showStationSection,
  currentStationLabel,
  onClose,
  onOpenStationPicker,
}: KdsLeftSidebarProps) {
  const { overdueMinutes, setOverdueMinutes, bellMode, setBellMode } = useKdsSettingsStore()

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-80 max-w-[85vw] bg-card border-r border-border p-4 flex flex-col gap-4 shadow-2xl overflow-y-auto">
        {/* Drawer Header */}
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded bg-primary flex items-center justify-center text-white">
              <ChefHat className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm text-primary">ROMS KDS</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer"
            aria-label="Đóng menu KDS"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Navigation */}
        <div className="lg:hidden flex flex-col gap-1 pb-3 border-b border-border">
          <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted/80 select-none">
            Màn hình Bếp
          </div>
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = currentPath === item.path
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={cn(
                  'flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors',
                  isActive
                    ? 'bg-surface text-primary font-semibold shadow-[inset_3px_0_0_var(--color-accent)]'
                    : 'text-text hover:bg-surface/50'
                )}
              >
                <Icon className="w-4 h-4 text-accent shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white tabular-nums">
                    {item.badgeCount > 99 ? '99+' : item.badgeCount}
                  </span>
                )}
              </Link>
            )
          })}
        </div>

        {/* Quản lý thực đơn & công thức (hiển thị trên mọi kích thước màn hình) */}
        {extraNavItems.length > 0 && (
          <div className="flex flex-col gap-1 pb-3 border-b border-border">
            <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted/80 select-none">
              Thực đơn &amp; Định lượng
            </div>
            {extraNavItems.map((item) => {
              const Icon = item.icon
              const isActive = currentPath === item.path
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors',
                    isActive
                      ? 'bg-surface text-primary font-semibold shadow-[inset_3px_0_0_var(--color-accent)]'
                      : 'text-text hover:bg-surface/50'
                  )}
                >
                  <Icon className="w-4 h-4 text-accent shrink-0" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </div>
        )}

        {/* Section 1: Đổi trạm bếp (chỉ hiện khi có >= 2 trạm active) */}
        {showStationSection && (
          <div className="flex flex-col gap-2 pb-3 border-b border-border">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted/80 select-none">
              Trạm bếp (KDS)
            </div>
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenStationPicker()
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-border bg-surface/40 hover:bg-surface transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Monitor className="w-4 h-4 text-accent shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-primary truncate">
                    Đổi trạm bếp
                  </div>
                  <div className="text-[11px] text-muted truncate">
                    Đang chọn: <strong className="text-text">{currentStationLabel}</strong>
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-accent shrink-0">Đổi</span>
            </button>
          </div>
        )}

        {/* Section 2: Cài đặt chung (2 cấu hình thời gian & chuông) */}
        <div className="flex flex-col gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted/80 select-none">
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
            <span>Cài đặt chung</span>
          </div>

          <div className="p-3 rounded-lg border border-border bg-surface/40 space-y-2">
            <label
              htmlFor="kds-overdue-minutes"
              className="block text-xs font-semibold text-text"
            >
              Cảnh báo đơn quá giờ (phút)
            </label>
            <input
              id="kds-overdue-minutes"
              type="number"
              min={1}
              max={180}
              value={overdueMinutes}
              onKeyDown={(e) => handleNumericKeyDown(e, 'integer')}
              onPaste={(e) => handleNumericPaste(e, 'integer')}
              onChange={(e) => {
                const parsed = Number(e.target.value)
                if (!Number.isNaN(parsed) && parsed >= 0) {
                  setOverdueMinutes(parsed)
                }
              }}
              className="w-full px-3 py-1.5 text-sm font-mono font-semibold bg-card border border-border rounded-md text-text focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <p className="text-[11px] text-muted leading-relaxed">
              Card đơn ở màn Xử lý chưa hoàn thành sẽ tự chuyển đỏ khi vượt quá số phút này.
            </p>
          </div>

          <div className="p-3 rounded-lg border border-border bg-surface/40 space-y-2.5">
            <span className="block text-xs font-semibold text-text">
              Chế độ chuông báo đơn mới
            </span>
            <div className="space-y-2">
              {KDS_BELL_MODE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    'flex items-start gap-2.5 p-2 rounded-md border cursor-pointer transition-colors',
                    bellMode === option.value
                      ? 'bg-primary/10 border-primary'
                      : 'bg-card border-border hover:border-primary/40'
                  )}
                >
                  <input
                    type="radio"
                    name="kds-bell-mode"
                    value={option.value}
                    checked={bellMode === option.value}
                    onChange={() => setBellMode(option.value)}
                    className="mt-0.5 accent-primary"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-text leading-snug">
                      {option.label}
                    </div>
                    <div className="text-[11px] text-muted leading-snug mt-0.5">
                      {option.description}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Section 3: Tài khoản (Hồ sơ & Bảo mật giống StaffLayout) */}
        <div className="flex flex-col gap-1 mt-auto pt-1">
          <div className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted/80 select-none">
            Tài khoản
          </div>
          <NavLink
            to="/kitchen/profile"
            onClick={onClose}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors',
                isActive
                  ? 'bg-surface text-primary font-semibold shadow-[inset_3px_0_0_var(--color-accent)]'
                  : 'text-text hover:bg-surface/50'
              )
            }
          >
            <UserCog className="w-4 h-4 text-accent shrink-0" />
            <span>Hồ sơ &amp; Bảo mật</span>
          </NavLink>
        </div>
      </aside>
    </div>
  )
}
