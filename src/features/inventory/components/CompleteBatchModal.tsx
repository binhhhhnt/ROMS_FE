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
  const [actualYield, setActualYield] = useState('')
  const [note, setNote] = useState('')
  const [inputValues, setInputValues] = useState<Array<{ ingredientId: number; name: string; unit: string; actualQuantity: string }>>([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (batch) {
      setActualYield(
        batch.actualYield !== null && batch.actualYield !== undefined
          ? String(batch.actualYield)
          : String(batch.expectedYield)
      )
      setNote(batch.note ?? '')
      setInputValues(
        batch.inputs.map((i) => ({
          ingredientId: i.ingredientId,
          name: i.ingredientName,
          unit: i.unit,
          actualQuantity: String(i.actualQuantity),
        }))
      )
    }
  }, [batch, isOpen])

  if (!isOpen || !batch) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsedYield = Number(actualYield)
    if (!actualYield || isNaN(parsedYield) || parsedYield <= 0) {
      toast.error('Sản lượng thực tế phải > 0')
      return
    }

    const payloadInputs: Array<{ ingredientId: number; actualQuantity: number }> = []
    for (const row of inputValues) {
      const qty = Number(row.actualQuantity)
      if (!row.actualQuantity || isNaN(qty) || qty <= 0) {
        toast.error(`Lượng thực tế của "${row.name}" phải > 0`)
        return
      }
      payloadInputs.push({ ingredientId: row.ingredientId, actualQuantity: qty })
    }

    try {
      setIsSubmitting(true)
      await productionBatchApi.completeBatch(batch.id, {
        actualYield: parsedYield,
        note: note.trim() || undefined,
        inputs: payloadInputs,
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
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-text">
              Sản lượng thực tế thu được ({batch.preparationUnit})
            </label>
            <Input
              type="number"
              step="any"
              min="0.001"
              value={actualYield}
              onChange={(e) => setActualYield(e.target.value)}
            />
            <span className="text-[11px] text-muted">
              Sản lượng dự kiến: {batch.expectedYield} {batch.preparationUnit}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-text">
              Nguyên liệu thực tế đã dùng
            </label>
            <div className="flex flex-col gap-2 bg-surface/30 border border-border rounded-xl p-3">
              {inputValues.map((row, idx) => (
                <div key={row.ingredientId} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-7 text-xs font-medium text-text truncate">
                    {row.name}
                  </div>
                  <div className="col-span-5 flex items-center gap-1.5">
                    <Input
                      type="number"
                      step="any"
                      min="0.001"
                      value={row.actualQuantity}
                      onChange={(e) => {
                        const val = e.target.value
                        setInputValues((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, actualQuantity: val } : item
                          )
                        )
                      }}
                    />
                    <span className="text-xs text-muted w-12 truncate shrink-0">
                      {row.unit}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-text">Ghi chú</label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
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
