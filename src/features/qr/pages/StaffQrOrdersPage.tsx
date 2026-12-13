import { useState } from 'react'
import axios from 'axios'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Check,
  Clock,
  Loader2,
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { qrApi } from '../api/qrApi'
import { settingsApi } from '@/features/settings/api/settingsApi'
import type { QrOrderRequestItemResponse, QrOrderRequestResponse } from '../types/qr.types'
import { Button } from '@/shared/components/ui/button'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { cn } from '@/shared/utils/cn'

const formatPrice = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)

interface CardConfirmError {
  message: string
  affectedMenuItemIds: number[]
}

function parseConfirmError(err: unknown): CardConfirmError {
  if (axios.isAxiosError(err)) {
    const errorObj = (err.response?.data as {
      error?: { code?: string; details?: Record<string, unknown> }
    } | undefined)?.error
    const code = errorObj?.code
    const details = errorObj?.details

    if (code === 'INSUFFICIENT_STOCK' && details) {
      const affectedItems = Array.isArray(details.affectedMenuItems)
        ? (details.affectedMenuItems as Array<{ menuItemId?: number; name?: string }>)
        : []
      const insufficientIngs = Array.isArray(details.insufficientIngredients)
        ? (details.insufficientIngredients as Array<{
          name?: string
          currentStock?: number
          requiredStock?: number
          unit?: string
        }>)
        : []

      const itemNames = Array.from(
        new Set(affectedItems.map((i) => i.name).filter((n): n is string => Boolean(n)))
      )
      const affectedMenuItemIds = affectedItems
        .map((i) => i.menuItemId)
        .filter((id): id is number => typeof id === 'number')

      const ingSummary = insufficientIngs
        .map((ing) => {
          const unit = ing.unit ? ` ${ing.unit}` : ''
          return `${ing.name ?? 'Nguyên vật liệu'} (còn ${ing.currentStock ?? 0}${unit}, cần ${ing.requiredStock ?? 0}${unit})`
        })
        .join('; ')

      const itemPart = itemNames.length > 0 ? `Món ${itemNames.join(', ')} không đủ nguyên vật liệu` : 'Không đủ nguyên vật liệu'
      const ingPart = ingSummary ? `: ${ingSummary}` : ''
      return {
        message: `${itemPart}${ingPart}. Vui lòng giảm số lượng hoặc xóa món lỗi.`,
        affectedMenuItemIds,
      }
    }

    if (code === 'MENU_ITEM_UNAVAILABLE' && details) {
      const menuItemId = typeof details.menuItemId === 'number' ? details.menuItemId : undefined
      const name = typeof details.name === 'string' ? details.name : undefined
      const status = typeof details.status === 'string' ? details.status : undefined
      const statusText =
        status === 'DISCONTINUED'
          ? 'đã ngừng kinh doanh'
          : 'đang tạm ngưng phục vụ'
      return {
        message: name
          ? `Món "${name}" ${statusText}. Vui lòng xóa món này hoặc hủy yêu cầu.`
          : 'Có món trong đơn hiện không thể phục vụ. Vui lòng kiểm tra lại.',
        affectedMenuItemIds: menuItemId !== undefined ? [menuItemId] : [],
      }
    }
  }

  return {
    message: getApiErrorMessage(err),
    affectedMenuItemIds: [],
  }
}

export function StaffQrOrdersPage() {
  const queryClient = useQueryClient()
  const [processingId, setProcessingId] = useState<number | null>(null)
  const [cancelTarget, setCancelTarget] = useState<QrOrderRequestResponse | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [draftItemsByReq, setDraftItemsByReq] = useState<Record<number, QrOrderRequestItemResponse[]>>({})
  const [cardErrors, setCardErrors] = useState<Record<number, CardConfirmError>>({})

  const {
    data: pendingRequests = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['staffPendingQrOrders'],
    queryFn: qrApi.getPendingRequests,
    refetchInterval: 15000,
  })

  const { data: settings, refetch: refetchSettings } = useQuery({
    queryKey: ['restaurant-settings'],
    queryFn: () => settingsApi.getSettings(),
  })
  const qrOrderingEnabled = settings?.qrOrderingEnabled ?? true

  const getDisplayItems = (req: QrOrderRequestResponse): QrOrderRequestItemResponse[] =>
    draftItemsByReq[req.id] ?? req.items

  const hasItemEdits = (req: QrOrderRequestResponse): boolean => {
    const draft = draftItemsByReq[req.id]
    if (!draft) return false
    if (draft.length !== req.items.length) return true
    return draft.some((item, idx) => item.id !== req.items[idx]?.id || item.quantity !== req.items[idx]?.quantity)
  }

  const clearCardError = (reqId: number) => {
    setCardErrors((prev) => {
      if (!prev[reqId]) return prev
      const next = { ...prev }
      delete next[reqId]
      return next
    })
  }

  const updateItemQuantity = (req: QrOrderRequestResponse, itemId: number, delta: number) => {
    const current = getDisplayItems(req)
    const updated = current.map((item) =>
      item.id === itemId ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item
    )
    setDraftItemsByReq((prev) => ({ ...prev, [req.id]: updated }))
    clearCardError(req.id)
  }

  const removeItem = (req: QrOrderRequestResponse, itemId: number) => {
    const current = getDisplayItems(req)
    if (current.length <= 1) return
    setDraftItemsByReq((prev) => ({
      ...prev,
      [req.id]: current.filter((item) => item.id !== itemId),
    }))
    clearCardError(req.id)
  }

  const resetDraft = (reqId: number) => {
    setDraftItemsByReq((prev) => {
      const next = { ...prev }
      delete next[reqId]
      return next
    })
    clearCardError(reqId)
  }

  const handleConfirm = async (req: QrOrderRequestResponse) => {
    if (processingId !== null) return
    const itemsToConfirm = getDisplayItems(req)
    if (itemsToConfirm.length === 0) return
    setProcessingId(req.id)
    clearCardError(req.id)
    try {
      const payload = hasItemEdits(req)
        ? itemsToConfirm.map((i) => ({ id: i.id, quantity: i.quantity }))
        : undefined
      await qrApi.confirmQrOrder(req.id, payload)
      toast.success(`Đã xác nhận đơn QR bàn ${req.tableCode} và gửi xuống bếp!`)
      resetDraft(req.id)
      await queryClient.invalidateQueries({ queryKey: ['staffPendingQrOrders'] })
    } catch (err) {
      const parsed = parseConfirmError(err)
      toast.error(parsed.message)
      setCardErrors((prev) => ({ ...prev, [req.id]: parsed }))
      await queryClient.invalidateQueries({ queryKey: ['staffPendingQrOrders'] })
    } finally {
      setProcessingId(null)
    }
  }

  const handleCancelSubmit = async () => {
    if (!cancelTarget || !cancelReason.trim() || processingId !== null) return
    setProcessingId(cancelTarget.id)
    try {
      await qrApi.cancelQrOrder(cancelTarget.id, cancelReason.trim())
      toast.success(`Đã hủy yêu cầu QR bàn ${cancelTarget.tableCode}`)
      setCancelTarget(null)
      setCancelReason('')
      await queryClient.invalidateQueries({ queryKey: ['staffPendingQrOrders'] })
    } catch (err) {
      toast.error(getApiErrorMessage(err))
      await queryClient.invalidateQueries({ queryKey: ['staffPendingQrOrders'] })
    } finally {
      setProcessingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2">
            <QrCode className="w-6 h-6 text-primary" />
            Xác nhận đơn QR
          </h1>
          <p className="text-sm text-muted mt-1">
            Kiểm tra món khách đặt qua mã QR và xác nhận để gửi xuống bếp.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void Promise.all([refetch(), refetchSettings()])}
        >
          <RefreshCw className="w-4 h-4 mr-1.5" />
          Làm mới
        </Button>
      </div>

      {!qrOrderingEnabled && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3 text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">Chức năng gọi món QR hiện đang tắt</p>
              <p className="text-amber-800/90 mt-0.5">
                Khách hàng tại bàn không thể gửi yêu cầu gọi món mới qua QR. Bạn vẫn có thể xử lý các đơn đang chờ (nếu có).
              </p>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="py-16 flex flex-col items-center gap-2 text-muted">
          <Loader2 className="w-7 h-7 animate-spin text-accent" />
          <span>Đang tải danh sách yêu cầu QR...</span>
        </div>
      ) : pendingRequests.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-10 text-center space-y-2">
          <QrCode className="w-10 h-10 text-muted mx-auto opacity-60" />
          <p className="font-semibold text-text">Không có đơn QR nào chờ xác nhận</p>
          <p className="text-sm text-muted">
            Khi khách hàng quét QR và gửi món, yêu cầu sẽ xuất hiện tại đây theo thời gian thực.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {pendingRequests.map((req) => {
            const displayItems = getDisplayItems(req)
            const totalAmount = displayItems.reduce(
              (sum, i) => sum + i.unitPrice * i.quantity,
              0
            )
            const isBusy = processingId === req.id
            const isEdited = hasItemEdits(req)
            const cardError = cardErrors[req.id]

            return (
              <div
                key={req.id}
                className={cn(
                  'bg-card border rounded-xl p-4 flex flex-col justify-between gap-4 shadow-xs',
                  cardError ? 'border-red-300' : 'border-border'
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary">
                        Bàn {req.tableCode}
                      </span>
                      {req.area && (
                        <span className="text-xs text-muted ml-2">{req.area}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isEdited && (
                        <button
                          type="button"
                          onClick={() => resetDraft(req.id)}
                          disabled={processingId !== null}
                          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                          title="Khôi phục danh sách món gốc"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Hoàn tác
                        </button>
                      )}
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                        <Clock className="w-3 h-3" />
                        #{req.id}
                      </span>
                    </div>
                  </div>

                  {cardError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{cardError.message}</span>
                    </div>
                  )}

                  <div className="divide-y divide-border/70 border-y border-border/70 py-1">
                    {displayItems.map((item) => {
                      const isAffected = cardError?.affectedMenuItemIds.includes(item.menuItemId)
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            'py-2 flex items-start justify-between gap-2 text-sm rounded px-1 -mx-1',
                            isAffected && 'bg-red-50/80'
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className={cn('font-semibold', isAffected ? 'text-red-700' : 'text-text')}>
                              {item.menuItemName}
                            </p>
                            {item.note && (
                              <p className="text-xs text-amber-700 mt-0.5">
                                Ghi chú: {item.note}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <div className="inline-flex items-center rounded-md border border-border bg-background">
                              <button
                                type="button"
                                aria-label={`Giảm số lượng ${item.menuItemName}`}
                                disabled={processingId !== null || item.quantity <= 1}
                                onClick={() => updateItemQuantity(req, item.id, -1)}
                                className="p-1 text-muted hover:text-text disabled:opacity-40"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2 text-xs font-bold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Tăng số lượng ${item.menuItemName}`}
                                disabled={processingId !== null}
                                onClick={() => updateItemQuantity(req, item.id, 1)}
                                className="p-1 text-muted hover:text-text disabled:opacity-40"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              aria-label={`Xóa ${item.menuItemName}`}
                              title={
                                displayItems.length <= 1
                                  ? 'Không thể xóa món cuối cùng — hãy bấm Hủy để nhập lý do'
                                  : `Xóa ${item.menuItemName}`
                              }
                              disabled={processingId !== null || displayItems.length <= 1}
                              onClick={() => removeItem(req, item.id)}
                              className="p-1 rounded text-red-500 hover:bg-red-50 disabled:opacity-30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-semibold text-muted w-16 text-right tabular-nums">
                              {formatPrice(item.unitPrice * item.quantity)}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted">Tạm tính</span>
                    <span className="font-bold text-primary">{formatPrice(totalAmount)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    variant="outline"
                    className="flex-1 text-red-600 border-red-200 hover:bg-red-50"
                    disabled={processingId !== null}
                    onClick={() => {
                      setCancelTarget(req)
                      setCancelReason('')
                    }}
                  >
                    <XCircle className="w-4 h-4 mr-1.5" />
                    Hủy
                  </Button>
                  <Button
                    className="flex-1"
                    disabled={processingId !== null}
                    onClick={() => void handleConfirm(req)}
                  >
                    {isBusy ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4 mr-1.5" />
                    )}
                    Xác nhận
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Cancel Reason Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card border border-border rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <h2 className="font-bold text-base text-text">
              Hủy yêu cầu QR — Bàn {cancelTarget.tableCode}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-text mb-1">
                Lý do hủy (bắt buộc)
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ví dụ: Khách quét nhầm QR bàn khác..."
                className="w-full rounded-lg border border-border bg-background p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCancelTarget(null)}>
                Đóng
              </Button>
              <Button
                variant="destructive"
                disabled={!cancelReason.trim() || processingId !== null}
                onClick={() => void handleCancelSubmit()}
              >
                Xác nhận hủy
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
