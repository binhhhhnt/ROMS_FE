import { Link } from 'react-router-dom'
import { Search, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import type {
  CancelReturnAuditItem,
  CancelReturnEventType,
} from '@/features/dashboard/types/dashboard.types'

interface CancelReturnAuditTableProps {
  items: CancelReturnAuditItem[]
  isLoading: boolean
  typeFilter: CancelReturnEventType
  onTypeFilterChange: (type: CancelReturnEventType) => void
  keyword: string
  onKeywordChange: (keyword: string) => void
  page: number
  totalPages: number
  totalElements: number
  onPageChange: (nextPage: number) => void
}

const FILTER_OPTIONS: { value: CancelReturnEventType; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'CANCELLED', label: 'Hủy món' },
  { value: 'RETURN_COOKED', label: 'Trả đồ chế biến' },
  { value: 'RETURN_DIRECT', label: 'Trả đồ đóng gói' },
]

const EVENT_BADGE: Record<
  CancelReturnAuditItem['eventType'],
  { label: string; className: string }
> = {
  CANCELLED: {
    label: 'Hủy món',
    className: 'bg-status-cancelled/10 text-status-cancelled border-status-cancelled/20',
  },
  RETURN_COOKED: {
    label: 'Trả chế biến (Không hoàn kho)',
    className: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
  },
  RETURN_DIRECT: {
    label: 'Trả đóng gói (Hoàn kho)',
    className: 'bg-sky-500/10 text-sky-700 border-sky-500/20',
  },
}

const formatVnd = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)

const formatDateTime = (iso: string) => {
  if (!iso) return '—'
  const date = new Date(iso)
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function CancelReturnAuditTable({
  items,
  isLoading,
  typeFilter,
  onTypeFilterChange,
  keyword,
  onKeywordChange,
  page,
  totalPages,
  totalElements,
  onPageChange,
}: CancelReturnAuditTableProps) {
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => {
            const active = typeFilter === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onTypeFilterChange(opt.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-background text-muted hover:text-text border border-border'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
            placeholder="Tìm theo tên món..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-background border border-border rounded-xl text-text placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-background/60 text-[11px] font-bold uppercase tracking-wider text-muted">
              <th className="py-3 px-4">Thời gian</th>
              <th className="py-3 px-4">Loại</th>
              <th className="py-3 px-4">Món & SL</th>
              <th className="py-3 px-4 text-right">Giá trị</th>
              <th className="py-3 px-4">Bàn / Mã phiên</th>
              <th className="py-3 px-4">Người thực hiện</th>
              <th className="py-3 px-4">Lý do</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-xs">
            {isLoading ? (
              [...Array(6)].map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td colSpan={7} className="py-3.5 px-4">
                    <div className="h-4 bg-border/60 rounded w-full" />
                  </td>
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-muted text-sm">
                  Không có dữ liệu hủy món hoặc kiểm đồ trả món trong khoảng thời gian đã chọn.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const badge = EVENT_BADGE[item.eventType]
                return (
                  <tr
                    key={`${item.orderItemId}-${item.eventType}`}
                    className="hover:bg-background/50 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap text-muted tabular-nums">
                      {formatDateTime(item.occurredAt)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-text">
                        {item.menuItemName}{' '}
                        <span className="text-primary font-bold">x{item.quantity}</span>
                      </div>
                      <div className="text-[11px] text-muted tabular-nums">
                        Đơn giá: {formatVnd(item.unitPrice)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-text whitespace-nowrap tabular-nums">
                      {formatVnd(item.lossAmount)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <Link
                        to={`/sessions/${item.sessionId}`}
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                        title="Xem chi tiết phiên bàn"
                      >
                        <span>
                          {item.tableName} · {item.sessionCode}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-text">
                      {item.actorName}
                    </td>
                    <td className="py-3 px-4 text-muted max-w-xs">
                      {item.reason?.trim() ? item.reason : '—'}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination (50 items/page) */}
      <div className="px-4 py-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted">
        <div>
          Tổng cộng <span className="font-bold text-text">{totalElements}</span> bản ghi (50 dòng/trang)
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 0 || isLoading}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-background text-text disabled:opacity-40 hover:bg-card"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Trước
          </button>
          <span className="font-semibold text-text tabular-nums px-2">
            Trang {totalPages > 0 ? page + 1 : 0} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page + 1 >= totalPages || isLoading}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-background text-text disabled:opacity-40 hover:bg-card"
          >
            Sau
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
