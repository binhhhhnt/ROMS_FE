import { Ban, RotateCcw, Percent, MessageSquareWarning } from 'lucide-react'
import type { CancelReturnAuditSummary } from '@/features/dashboard/types/dashboard.types'

interface CancelReturnSummaryCardsProps {
  summary?: CancelReturnAuditSummary
  isLoading: boolean
}

const formatVnd = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)

export function CancelReturnSummaryCards({ summary, isLoading }: CancelReturnSummaryCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-card border border-border rounded-2xl p-5 animate-pulse">
            <div className="h-3 w-28 bg-border rounded mb-3" />
            <div className="h-7 w-24 bg-border rounded mb-2" />
            <div className="h-3 w-36 bg-border rounded" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Tổng giá trị Hủy món
          </span>
          <span className="p-2 rounded-xl bg-status-cancelled/10 text-status-cancelled">
            <Ban className="w-4 h-4" />
          </span>
        </div>
        <div className="text-2xl font-black text-text tabular-nums">
          {formatVnd(summary?.totalCancelledAmount ?? 0)}
        </div>
        <p className="text-xs text-muted mt-1.5">
          {summary?.totalCancelledQty ?? 0} phần bị hủy trước khi trả khách
        </p>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Tổng giá trị Kiểm đồ / Trả
          </span>
          <span className="p-2 rounded-xl bg-amber-500/10 text-amber-600">
            <RotateCcw className="w-4 h-4" />
          </span>
        </div>
        <div className="text-2xl font-black text-text tabular-nums">
          {formatVnd(summary?.totalReturnedAmount ?? 0)}
        </div>
        <p className="text-xs text-muted mt-1.5">
          Chế biến: {summary?.cookedReturnedQty ?? 0} ({formatVnd(summary?.cookedReturnedAmount ?? 0)}) · Đóng gói: {summary?.directReturnedQty ?? 0}
        </p>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Tỷ lệ Hủy & Trả
          </span>
          <span className="p-2 rounded-xl bg-primary/10 text-primary">
            <Percent className="w-4 h-4" />
          </span>
        </div>
        <div className="text-2xl font-black text-text tabular-nums">
          {(summary?.cancelReturnRatePercent ?? 0).toFixed(2)}%
        </div>
        <p className="text-xs text-muted mt-1.5">
          Trên tổng giá trị gọi món trong kỳ
        </p>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Lý do phổ biến nhất
          </span>
          <span className="p-2 rounded-xl bg-slate-500/10 text-slate-600">
            <MessageSquareWarning className="w-4 h-4" />
          </span>
        </div>
        <div
          className="text-base font-bold text-text truncate"
          title={summary?.topReason || 'Chưa có dữ liệu'}
        >
          {summary?.topReason || 'Chưa có dữ liệu'}
        </div>
        <p className="text-xs text-muted mt-2">
          {summary?.topReasonCount ? `${summary.topReasonCount} lần ghi nhận trong kỳ` : 'Không có ghi nhận hủy/trả'}
        </p>
      </div>
    </div>
  )
}
