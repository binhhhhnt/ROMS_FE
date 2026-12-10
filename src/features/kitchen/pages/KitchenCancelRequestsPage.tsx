import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Ban, Check, X, Clock, AlertTriangle } from 'lucide-react'

import { kitchenApi } from '@/features/kitchen/api/kitchenApi'
import type { KitchenCancelRequestItem } from '@/features/kitchen/types/kitchen.types'
import { useKdsSettingsStore } from '@/features/kitchen/store/kdsSettingsStore'
import { useActiveKitchenStations } from '@/features/kitchen/hooks/useKitchenStations'
import { subscribeToTopic } from '@/shared/lib/stomp'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { Badge } from '@/shared/components/ui/badge'

const QUICK_REJECT_REASONS = [
  'Đã lên chảo nấu dở, không thể hủy',
  'Món sắp xong chuẩn bị ra quầy',
  'Đã sơ chế riêng theo ghi chú của khách',
  'Lý do khác',
]

export function KitchenCancelRequestsPage() {
  const queryClient = useQueryClient()
  const selectedStationIds = useKdsSettingsStore((s) => s.selectedStationIds)
  const { data: activeStations = [] } = useActiveKitchenStations()
  const showStationBadge = activeStations.length >= 2

  const [processingItemId, setProcessingItemId] = useState<number | null>(null)
  const [rejectTarget, setRejectTarget] = useState<KitchenCancelRequestItem | null>(null)
  const [selectedRejectReason, setSelectedRejectReason] = useState(QUICK_REJECT_REASONS[0])
  const [customRejectReason, setCustomRejectReason] = useState('')

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['kitchen', 'cancel-requests', 'pending', selectedStationIds],
    queryFn: () => kitchenApi.getPendingCancelRequests(selectedStationIds),
    staleTime: 0,
    refetchOnMount: 'always',
  })

  useEffect(() => {
    const unsub = subscribeToTopic('/topic/kitchen/orders', () => {
      queryClient.invalidateQueries({ queryKey: ['kitchen', 'cancel-requests'] })
    })
    return () => unsub()
  }, [queryClient])

  const handleApprove = async (item: KitchenCancelRequestItem) => {
    setProcessingItemId(item.orderItemId)
    try {
      await kitchenApi.approveCancelRequest(item.orderItemId)
      toast.success(
        `Đã duyệt hủy ${item.cancelRequestQuantity}x "${item.menuItemName}" (Bàn ${item.tableCode || item.tableId})!`
      )
      await queryClient.invalidateQueries({ queryKey: ['kitchen', 'cancel-requests'] })
      await queryClient.invalidateQueries({ queryKey: ['kitchen', 'orders'] })
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setProcessingItemId(null)
    }
  }

  const openRejectModal = (item: KitchenCancelRequestItem) => {
    setRejectTarget(item)
    setSelectedRejectReason(QUICK_REJECT_REASONS[0])
    setCustomRejectReason('')
  }

  const handleConfirmReject = async () => {
    if (!rejectTarget) return
    const finalReason =
      selectedRejectReason === 'Lý do khác' && customRejectReason.trim()
        ? customRejectReason.trim()
        : selectedRejectReason === 'Lý do khác'
          ? 'Bếp đang chế biến / không thể hủy'
          : selectedRejectReason

    setProcessingItemId(rejectTarget.orderItemId)
    try {
      await kitchenApi.rejectCancelRequest(rejectTarget.orderItemId, finalReason)
      toast.info(
        `Đã từ chối yêu cầu hủy "${rejectTarget.menuItemName}" (Bàn ${rejectTarget.tableCode || rejectTarget.tableId})`
      )
      setRejectTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['kitchen', 'cancel-requests'] })
      await queryClient.invalidateQueries({ queryKey: ['kitchen', 'orders'] })
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setProcessingItemId(null)
    }
  }

  const formatElapsed = (iso?: string | null) => {
    if (!iso) return ''
    const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
    return mins === 0 ? 'Vừa gửi' : `${mins} phút trước`
  }

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card px-4 sm:px-5 py-4 rounded-xl border border-border shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-black text-text tracking-tight flex items-center gap-2">
            <Ban className="w-6 h-6 text-status-cancelled shrink-0" />
            YÊU CẦU HỦY MÓN
          </h1>
          <span className="px-3 py-1 rounded-full text-xs font-black bg-status-cancelled text-white tabular-nums">
            {requests.length} YÊU CẦU CHỜ DUYỆT
          </span>
        </div>
        <p className="text-xs text-muted">
          Xác nhận hủy nếu chưa lên chảo, hoặc từ chối nếu món đang nấu dở để báo lại Sảnh.
        </p>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-60 bg-card border border-border rounded-xl animate-pulse" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-16 text-center flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-surface text-primary flex items-center justify-center mb-4">
            <Ban className="w-8 h-8 opacity-60" />
          </div>
          <h2 className="text-lg font-bold text-text mb-1">
            Không có yêu cầu hủy món nào đang chờ!
          </h2>
          <p className="text-xs text-muted max-w-md">
            Khi nhân viên Sảnh gửi yêu cầu hủy cho món đang chế biến, thông báo sẽ hiện tại đây kèm chuông báo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {requests.map((req) => {
            const isBusy = processingItemId === req.orderItemId
            const isPartial = req.cancelRequestQuantity < req.currentQuantity
            return (
              <div
                key={req.orderItemId}
                className="bg-card border-2 border-red-300 rounded-xl overflow-hidden flex flex-col shadow-xs"
              >
                {/* Card Header */}
                <div className="px-4 py-3 bg-red-50 border-b border-red-200 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-bold text-base text-text block truncate">
                      {req.tableCode ? `Bàn ${req.tableCode}` : `Bàn #${req.tableId}`}
                    </span>
                    <span className="text-[11px] font-mono text-muted">
                      Đơn #{req.orderId}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-red-200 text-[11px] font-semibold text-status-cancelled shrink-0">
                    <Clock className="w-3 h-3" />
                    {formatElapsed(req.requestedAt)}
                  </span>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className="font-mono font-extrabold text-lg text-status-cancelled shrink-0 tabular-nums">
                      {req.cancelRequestQuantity}x
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-sm text-text leading-snug">
                        {req.menuItemName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {isPartial && (
                          <Badge variant="pending">
                            Xin hủy {req.cancelRequestQuantity}/{req.currentQuantity} phần
                          </Badge>
                        )}
                        {showStationBadge && req.stationName && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-accent/10 text-accent">
                            {req.stationName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="bg-surface/40 border border-border rounded-lg p-2.5 text-xs space-y-1">
                    <div>
                      <span className="text-muted">Lý do: </span>
                      <span className="font-semibold text-text">
                        {req.reason || 'Không có ghi chú'}
                      </span>
                    </div>
                    {req.requestedByName && (
                      <div className="text-[11px] text-muted">
                        Người gửi: <strong className="text-text">{req.requestedByName}</strong>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer: 2 big touch buttons */}
                <div className="px-4 py-3 border-t border-border bg-surface/20 grid grid-cols-2 gap-2 mt-auto">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => openRejectModal(req)}
                    className="h-10 text-xs font-semibold gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    Từ chối
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    isLoading={isBusy}
                    onClick={() => handleApprove(req)}
                    className="h-10 text-xs font-semibold gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Đồng ý hủy
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="bg-card border border-border rounded-xl p-5 max-w-md w-full shadow-xl flex flex-col gap-4 text-left text-text"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-status-pending shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-base text-text">
                  Từ chối yêu cầu hủy món
                </h3>
                <p className="text-sm font-semibold text-primary mt-0.5">
                  {rejectTarget.cancelRequestQuantity}x {rejectTarget.menuItemName} •{' '}
                  {rejectTarget.tableCode ? `Bàn ${rejectTarget.tableCode}` : `Bàn #${rejectTarget.tableId}`}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text">
                Chọn lý do báo lại Sảnh:
              </label>
              {QUICK_REJECT_REASONS.map((r) => (
                <label
                  key={r}
                  className="flex items-center gap-2.5 text-xs text-text p-2 rounded-lg border border-border hover:bg-surface/30 cursor-pointer"
                >
                  <input
                    type="radio"
                    name="reject_cancel_reason"
                    checked={selectedRejectReason === r}
                    onChange={() => setSelectedRejectReason(r)}
                    className="accent-primary"
                  />
                  <span>{r}</span>
                </label>
              ))}

              {selectedRejectReason === 'Lý do khác' && (
                <textarea
                  rows={2}
                  value={customRejectReason}
                  onChange={(e) => setCustomRejectReason(e.target.value)}
                  placeholder="Nhập lý do cụ thể..."
                  className="text-xs p-2.5 border border-border rounded-lg bg-card text-text focus:outline-none focus:border-accent mt-1"
                />
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRejectTarget(null)}
                disabled={processingItemId === rejectTarget.orderItemId}
                className="h-9 px-3.5 text-xs"
              >
                Đóng
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={processingItemId === rejectTarget.orderItemId}
                onClick={handleConfirmReject}
                className="h-9 px-4 text-xs font-semibold"
              >
                Xác nhận từ chối
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
export default KitchenCancelRequestsPage
