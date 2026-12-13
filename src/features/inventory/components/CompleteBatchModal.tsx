import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { X, CheckCircle2, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'

import { productionBatchApi } from '@/features/inventory/api/productionBatchApi'
import type { ProductionBatchResponse } from '@/features/inventory/types/productionBatch.types'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'

interface CompleteBatchModalProps {
  isOpen: boolean
  onClose: () => void
  batch: ProductionBatchResponse | null
}

export function CompleteBatchModal({ isOpen, onClose, batch }: CompleteBatchModalProps) {
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (batch) {
      setNote(batch.note ?? '')
    }
  }, [batch, isOpen])

  if (!isOpen || !batch) return null

  const formatNumber = (num: number | null | undefined) => {
    if (num === null || num === undefined) return '—'
    return Number(num).toLocaleString('vi-VN', { maximumFractionDigits: 3 })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setIsSubmitting(true)
      await productionBatchApi.completeBatch(batch.id, {
        note: note.trim() || undefined,
      })
      toast.success(`Đã hoàn thành phiếu ${batch.batchCode}! Kho đã được cập nhật.`)
      queryClient.invalidateQueries({ queryKey: ['production-batches'] })
      queryClient.invalidateQueries({ queryKey: ['ingredients'] })
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-lg w-full shadow-2xl flex flex-col gap-5 text-left max-h-[90vh]">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-status-ready/15 text-status-ready">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-text">
                Hoàn thành phiếu {batch.batchCode}
              </h3>
              <p className="text-xs text-muted">
                Bán thành phẩm: <strong className="text-text">{batch.preparationName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-muted hover:text-text hover:bg-surface/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 flex flex-col gap-4 pr-1">
          <div className="p-3 rounded-xl bg-surface/40 border border-border flex items-center justify-between">
            <span className="text-xs font-semibold text-text">Sản lượng nhập kho bán thành phẩm</span>
            <span className="font-mono font-bold text-base text-status-ready">
              +{formatNumber(batch.expectedYield)} {batch.preparationUnit}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-text">
              Nguyên liệu đã xuất cho phiếu
            </label>
            <div className="flex flex-col gap-2 bg-surface/30 border border-border rounded-xl p-3">
              {batch.inputs.map((row) => (
                <div
                  key={row.ingredientId}
                  className="flex items-center justify-between gap-2 text-xs py-1 border-b last:border-b-0 border-border/50"
                >
                  <span className="font-medium text-text truncate">{row.ingredientName}</span>
                  <span className="font-mono font-semibold text-muted shrink-0">
                    -{formatNumber(row.actualQuantity)} {row.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-text">Ghi chú</label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              placeholder="Ghi chú thêm (nếu có)"
            />
          </div>

          <div className="p-3 rounded-lg bg-status-pending/10 border border-status-pending/30 flex items-start gap-2 text-xs text-text">
            <AlertTriangle className="w-4 h-4 text-status-pending shrink-0 mt-0.5" />
            <span>
              Sau khi xác nhận hoàn thành, hệ thống sẽ trừ nguyên liệu đầu vào, cộng thành phẩm vào kho và <strong>không thể sửa hoặc hủy phiếu</strong>.
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Đóng
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Xác nhận hoàn thành
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
