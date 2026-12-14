import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { X, Flame, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'

import { ingredientApi } from '@/features/inventory/api/ingredientApi'
import { productionBatchApi } from '@/features/inventory/api/productionBatchApi'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'

interface CreateProductionBatchModalProps {
  isOpen: boolean
  onClose: () => void
}

const MEASURABLE_UNITS = new Set(['kg', 'g', 'gr', 'gram', 'l', 'lít', 'lit', 'ml'])

function isMeasurableUnit(unit?: string | null): boolean {
  if (!unit) return false
  return MEASURABLE_UNITS.has(unit.trim().toLowerCase())
}

export function CreateProductionBatchModal({
  isOpen,
  onClose,
}: CreateProductionBatchModalProps) {
  const queryClient = useQueryClient()
  const [selectedPrepId, setSelectedPrepId] = useState<string>('')
  const [targetYield, setTargetYield] = useState<string>('')
  const [note, setNote] = useState<string>('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { data: prepsData } = useQuery({
    queryKey: ['preparations-active'],
    queryFn: () =>
      ingredientApi.getIngredients({
        isActive: true,
        ingredientType: 'PREPARATION',
        size: 100,
        sort: 'name,asc',
      }),
    enabled: isOpen,
  })

  const { data: recipeData, isLoading: isLoadingRecipe } = useQuery({
    queryKey: ['preparation-recipe', selectedPrepId],
    queryFn: () => ingredientApi.getPreparationRecipe(Number(selectedPrepId)),
    enabled: isOpen && Boolean(selectedPrepId),
  })

  const { data: allIngredientsData } = useQuery({
    queryKey: ['ingredients-active-stock'],
    queryFn: () => ingredientApi.getIngredients({ isActive: true, size: 200 }),
    enabled: isOpen,
  })

  const stockByIngredientId = useMemo(
    () => new Map((allIngredientsData?.content ?? []).map((ing) => [ing.id, ing.currentStock])),
    [allIngredientsData]
  )

  useEffect(() => {
    if (!isOpen) {
      setSelectedPrepId('')
      setTargetYield('')
      setNote('')
    }
  }, [isOpen])

  useEffect(() => {
    if (!recipeData?.expectedYield) {
      setTargetYield('')
      return
    }
    setTargetYield(String(recipeData.expectedYield))
  }, [recipeData])

  const preparations = prepsData?.content ?? []
  const selectedPrep = preparations.find((p) => String(p.id) === selectedPrepId)
  const measurable = isMeasurableUnit(selectedPrep?.unit)

  const computedInputs = useMemo(() => {
    if (!recipeData?.items?.length || !recipeData.expectedYield) return []
    const parsedTarget = Number(targetYield)
    if (!targetYield || isNaN(parsedTarget) || parsedTarget <= 0) return []
    const baseYield = recipeData.expectedYield
    return recipeData.items.map((item) => {
      const qty = Math.round(((item.quantityRequired * parsedTarget) / baseYield) * 1000) / 1000
      return {
        ingredientId: item.inputIngredientId,
        ingredientName: item.inputIngredientName,
        unit: item.inputIngredientUnit,
        computedQuantity: qty,
      }
    })
  }, [recipeData, targetYield])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPrepId) {
      toast.error('Vui lòng chọn bán thành phẩm cần chế biến')
      return
    }
    if (!recipeData?.items?.length) {
      toast.error('Bán thành phẩm này chưa có công thức chế biến')
      return
    }

    const parsedTarget = Number(targetYield)
    if (!targetYield || isNaN(parsedTarget) || parsedTarget <= 0) {
      toast.error('Số lượng bán thành phẩm muốn chế biến phải > 0')
      return
    }

    if (!measurable && !Number.isInteger(parsedTarget)) {
      toast.error(`Đơn vị "${selectedPrep?.unit ?? ''}" bắt buộc nhập số nguyên`)
      return
    }

    if (computedInputs.some((i) => i.computedQuantity <= 0)) {
      toast.error('Số lượng thành phẩm quá nhỏ khiến lượng nguyên liệu tính được bị về 0')
      return
    }

    try {
      setIsSubmitting(true)
      await productionBatchApi.createBatch({
        preparationId: Number(selectedPrepId),
        targetYield: parsedTarget,
        note: note.trim() || undefined,
      })
      toast.success(`Đã tạo phiếu chế biến "${selectedPrep?.name ?? ''}"`)
      queryClient.invalidateQueries({ queryKey: ['production-batches'] })
      queryClient.invalidateQueries({ queryKey: ['ingredients'] })
      queryClient.invalidateQueries({ queryKey: ['ingredients-active-stock'] })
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
      <div className="bg-card border border-border rounded-2xl p-6 max-w-xl w-full shadow-2xl flex flex-col gap-5 text-left max-h-[90vh]">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-surface text-primary">
              <Flame className="w-5 h-5 text-accent" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-text">Tạo phiếu chế biến mới</h3>
              <p className="text-xs text-muted">
                Nhập số lượng thành phẩm — tạo phiếu sẽ trừ ngay nguyên liệu đầu vào trong kho.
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
              Bán thành phẩm <span className="text-status-cancelled">*</span>
            </label>
            <select
              value={selectedPrepId}
              onChange={(e) => setSelectedPrepId(e.target.value)}
              className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-background text-text focus:outline-none focus:border-accent"
            >
              <option value="">-- Chọn bán thành phẩm --</option>
              {preparations.map((prep) => (
                <option key={prep.id} value={prep.id}>
                  {prep.name} ({prep.unit}) — Tồn: {prep.currentStock} {prep.unit}
                </option>
              ))}
            </select>
          </div>

          {selectedPrepId && (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-text">
                  Số lượng {selectedPrep?.name} muốn chế biến ({selectedPrep?.unit}) <span className="text-status-cancelled">*</span>
                </label>
                <Input
                  type="number"
                  step={measurable ? '0.001' : '1'}
                  min={measurable ? '0.001' : '1'}
                  value={targetYield}
                  onChange={(e) => setTargetYield(e.target.value)}
                  placeholder={measurable ? 'Ví dụ: 5 hoặc 3.5' : 'Nhập số nguyên, ví dụ: 18'}
                />
                <span className="text-[11px] text-muted">
                  Định mức công thức: {recipeData?.expectedYield ?? '—'} {selectedPrep?.unit}
                  {!measurable && ' • Đơn vị đếm chỉ cho phép nhập số nguyên'}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold text-text">
                  Nguyên liệu cần sử dụng (tự tính theo công thức)
                </label>
                {isLoadingRecipe ? (
                  <div className="text-xs text-muted py-3">Đang nạp công thức...</div>
                ) : !recipeData?.items?.length ? (
                  <div className="p-3 rounded-lg bg-status-cancelled/10 border border-status-cancelled/30 text-xs text-status-cancelled flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Bán thành phẩm này chưa được thiết lập công thức.</span>
                  </div>
                ) : computedInputs.length === 0 ? (
                  <div className="text-xs text-muted py-2">
                    Nhập số lượng thành phẩm hợp lệ để xem định lượng nguyên liệu.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 bg-surface/30 border border-border rounded-xl p-3">
                    {computedInputs.map((row) => {
                      const currentStock = stockByIngredientId.get(row.ingredientId)
                      const isInsufficient =
                        currentStock !== undefined && row.computedQuantity > currentStock
                      return (
                        <div
                          key={row.ingredientId}
                          className="flex items-center justify-between gap-2 text-xs py-1 border-b last:border-b-0 border-border/50"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-text truncate">
                              {row.ingredientName}
                            </div>
                            {currentStock !== undefined && (
                              <div
                                className={`text-[11px] ${
                                  isInsufficient ? 'text-status-cancelled font-medium' : 'text-muted'
                                }`}
                              >
                                Tồn kho: {currentStock} {row.unit}
                              </div>
                            )}
                          </div>
                          <div className="font-mono font-bold text-primary shrink-0">
                            {row.computedQuantity.toLocaleString('vi-VN', {
                              maximumFractionDigits: 3,
                            })}{' '}
                            {row.unit}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-text">Ghi chú (tùy chọn)</label>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ví dụ: Nấu ca sáng..."
                  maxLength={1000}
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border mt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={!selectedPrepId || computedInputs.length === 0}
            >
              Tạo phiếu chế biến
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
