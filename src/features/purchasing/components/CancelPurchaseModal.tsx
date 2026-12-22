import { useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'

interface CancelPurchaseTarget {
  id: number
  purchaseDate: string
  totalAmount: number
  createdByName?: string | null
}

interface CancelPurchaseModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (reason: string) => Promise<void>
  purchase: CancelPurchaseTarget | null
  isLoading?: boolean
}

const COMMON_CANCEL_REASONS = [
  'Nhập nhầm số lượng hoặc tổng tiền nguyên vật liệu',
  'Trùng lặp phiếu nhập hàng đã tạo trước đó',
  'Nhà cung cấp hủy đơn hoặc không giao hàng thực tế',
  'Lý do khác (nhập bên dưới)',
]

export function CancelPurchaseModal({
  isOpen,
  onClose,
  onConfirm,
  purchase,
  isLoading = false,
}: CancelPurchaseModalProps) {
  const [selectedReason, setSelectedReason] = useState(COMMON_CANCEL_REASONS[0])
  const [customReason, setCustomReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!isOpen || !purchase) return null

  const handleConfirm = async () => {
    const finalReason =
      selectedReason === 'Lý do khác (nhập bên dưới)'
        ? customReason.trim()
        : selectedReason

    if (!finalReason) {
      setError('Vui lòng cung cấp lý do hủy phiếu nhập này.')
      return
    }

    if (finalReason.length > 1000) {
      setError('Lý do hủy không được vượt quá 1000 ký tự.')
      return
    }

    setError(null)
    await onConfirm(finalReason)
    onClose()
  }

  const formatVND = (num: number) =>
    new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(num)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4 text-left">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-full bg-status-cancelled/15 text-status-cancelled shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-base text-text">Xác nhận hủy phiếu nhập</h3>
              <p className="text-xs text-muted">Mã phiếu: #{purchase.id}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="p-1 rounded-md text-muted hover:text-text hover:bg-muted-bg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Purchase Info Card */}
        <div className="bg-muted-bg/60 border border-border rounded-lg p-3 text-xs flex flex-col gap-1.5">
          <div className="flex justify-between">
            <span className="text-muted">Người lập phiếu:</span>
            <span className="font-semibold text-text">{purchase.createdByName || '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Tổng giá trị:</span>
            <span className="font-bold text-status-cancelled">{formatVND(purchase.totalAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Ngày nhập kho:</span>
            <span className="text-text">{purchase.purchaseDate}</span>
          </div>
        </div>

        <p className="text-xs text-muted leading-relaxed">
          Phiếu nhập sau khi hủy sẽ chuyển sang trạng thái <strong className="text-status-cancelled">Đã hủy</strong>, tự động trừ lại số lượng đã nhập khỏi tồn kho hiện tại và không được tính vào báo cáo. Hành động này không thể hoàn tác.
        </p>

        {/* Reason selection */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-text">
            Chọn hoặc nhập lý do hủy: <span className="text-status-cancelled">*</span>
          </label>
          <div className="flex flex-col gap-1.5">
            {COMMON_CANCEL_REASONS.map((reason) => (
              <label
                key={reason}
                className="flex items-center gap-2.5 text-xs text-text p-2 rounded-lg border border-border/80 hover:bg-surface/30 cursor-pointer transition-colors"
              >
                <input
                  type="radio"
                  name="cancel_purchase_reason"
                  checked={selectedReason === reason}
                  onChange={() => {
                    setSelectedReason(reason)
                    setError(null)
                  }}
                  className="text-primary focus:ring-accent"
                />
                <span>{reason}</span>
              </label>
            ))}
          </div>

          {selectedReason === 'Lý do khác (nhập bên dưới)' && (
            <textarea
              rows={2}
              maxLength={1000}
              value={customReason}
              onChange={(e) => {
                setCustomReason(e.target.value)
                setError(null)
              }}
              placeholder="Nhập lý do cụ thể..."
              className="text-xs p-2.5 border border-border rounded-lg bg-card text-text focus:outline-none focus:border-accent mt-1"
            />
          )}

          {error && <span className="text-xs text-status-cancelled">{error}</span>}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border mt-1">
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onClose}
            disabled={isLoading}
          >
            Đóng
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="md"
            isLoading={isLoading}
            onClick={handleConfirm}
            className="font-bold shadow-sm"
          >
            Xác nhận hủy phiếu nhập
          </Button>
        </div>
      </div>
    </div>
  )
}
