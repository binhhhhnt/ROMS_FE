import { useState, useEffect } from 'react'
import { CheckCircle2, Minus, Plus } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'

interface PartialReadyModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (quantity: number) => Promise<void>
  itemName: string
  tableLabel?: string
  maxQuantity: number
  isLoading?: boolean
}

export function PartialReadyModal({
  isOpen,
  onClose,
  onConfirm,
  itemName,
  tableLabel,
  maxQuantity,
  isLoading = false,
}: PartialReadyModalProps) {
  const [readyQty, setReadyQty] = useState(1)

  useEffect(() => {
    if (isOpen) {
      setReadyQty(1)
    }
  }, [isOpen, maxQuantity])

  if (!isOpen) return null

  const quickOptions = Array.from(
    { length: Math.min(maxQuantity, 6) },
    (_, idx) => idx + 1
  )

  const handleSubmit = async () => {
    await onConfirm(readyQty)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-xl p-5 max-w-sm w-full shadow-xl flex flex-col gap-4 text-left text-text"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-status-ready shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-base text-text">
              Báo xong từng phần
            </h3>
            <p className="text-sm font-semibold text-primary mt-0.5 truncate">
              {itemName}
            </p>
            {tableLabel && (
              <span className="text-xs text-muted block mt-0.5">
                {tableLabel} • Đang nấu: {maxQuantity} phần
              </span>
            )}
          </div>
        </div>

        {/* Quick pick buttons for touch screens */}
        <div className="flex flex-wrap gap-2">
          {quickOptions.map((n) => (
            <button
              key={n}
              type="button"
              disabled={isLoading}
              onClick={() => setReadyQty(n)}
              className={`h-10 min-w-[2.75rem] px-3 rounded-lg font-mono font-bold text-sm border transition-colors cursor-pointer ${
                readyQty === n
                  ? 'bg-status-ready text-white border-status-ready'
                  : 'bg-surface/40 text-text border-border hover:border-status-ready'
              }`}
            >
              {n}x
            </button>
          ))}
        </div>

        {/* Fine-tune stepper */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-surface/40 border border-border">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReadyQty((q) => Math.max(1, q - 1))}
              disabled={readyQty <= 1 || isLoading}
              className="w-9 h-9 rounded-lg border border-border bg-card flex items-center justify-center text-text hover:border-accent disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-10 text-center font-mono font-extrabold text-lg text-text tabular-nums">
              {readyQty}
            </span>
            <button
              type="button"
              onClick={() => setReadyQty((q) => Math.min(maxQuantity, q + 1))}
              disabled={readyQty >= maxQuantity || isLoading}
              className="w-9 h-9 rounded-lg border border-border bg-card flex items-center justify-center text-text hover:border-accent disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="text-right text-xs text-muted">
            {readyQty < maxQuantity ? (
              <>
                Còn lại nấu:{' '}
                <strong className="text-status-cooking font-mono">
                  {maxQuantity - readyQty}x
                </strong>
              </>
            ) : (
              <strong className="text-status-ready">Ra hết toàn bộ</strong>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isLoading}
            className="h-10 px-4 text-xs"
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="ready"
            size="sm"
            isLoading={isLoading}
            onClick={handleSubmit}
            className="h-10 px-4 text-xs font-semibold"
          >
            Xác nhận xong {readyQty} phần
          </Button>
        </div>
      </div>
    </div>
  )
}
