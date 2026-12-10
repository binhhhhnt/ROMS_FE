import { useEffect, useState } from 'react'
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

interface InputDraft {
  ingredientId: number
  ingredientName: string
  unit: string
  baseQuantity: number
  actualQuantity: string
}

export function CreateProductionBatchModal({
  isOpen,
  onClose,
}: CreateProductionBatchModalProps) {
  const queryClient = useQueryClient()
  const [selectedPrepId, setSelectedPrepId] = useState<string>('')
  const [scaleFactor, setScaleFactor] = useState<string>('1')
  const [expectedYield, setExpectedYield] = useState<string>('')
  const [note, setNote] = useState<string>('')
  const [inputs, setInputs] = useState<InputDraft[]>([])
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

  const stockByIngredientId = new Map(
    (allIngredientsData?.content ?? []).map((ing) => [ing.id, ing.currentStock])
  )

  useEffect(() => {
    if (!isOpen) {
      setSelectedPrepId('')
      setScaleFactor('1')
      setExpectedYield('')
      setNote('')
      setInputs([])
    }
  }, [isOpen])

  useEffect(() => {
    if (!recipeData) {
      setInputs([])
      setExpectedYield('')
      return
    }
    const scale = Number(scaleFactor) > 0 ? Number(scaleFactor) : 1
    if (recipeData.expectedYield) {
      setExpectedYield(String(Number((recipeData.expectedYield * scale).toFixed(3))))
    }
    setInputs(
      recipeData.items.map((item) => ({
        ingredientId: item.inputIngredientId,
        ingredientName: item.inputIngredientName,
        unit: item.inputIngredientUnit,
        baseQuantity: item.quantityRequired,
        actualQuantity: String(Number((item.quantityRequired * scale).toFixed(3))),
      }))
    )
  }, [recipeData, scaleFactor])

  if (!isOpen) return null

  const preparations = prepsData?.content ?? []
  const selectedPrep = preparations.find((p) => String(p.id) === selectedPrepId)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPrepId) {
      toast.error('Vui lòng chọn bán thành phẩm cần nấu')
      return
    }
    if (inputs.length === 0) {
      toast.error('Bán thành phẩm này chưa có công thức chế biến')
      return
    }

    const parsedYield = Number(expectedYield)
    if (!expectedYield || isNaN(parsedYield) || parsedYield <= 0) {
      toast.error('Sản lượng dự kiến phải > 0')
      return
    }

    const parsedInputs: Array<{ ingredientId: number; actualQuantity: number }> = []
    for (const row of inputs) {
      const qty = Number(row.actualQuantity)
      if (!row.actualQuantity || isNaN(qty) || qty <= 0) {
        toast.error(`Số lượng thực tế của "${row.ingredientName}" phải > 0`)
        return
      }
      parsedInputs.push({ ingredientId: row.ingredientId, actualQuantity: qty })
    }

    try {
      setIsSubmitting(true)
      await productionBatchApi.createBatch({
        preparationId: Number(selectedPrepId),
        expectedYield: parsedYield,
        note: note.trim() || undefined,
        inputs: parsedInputs,
      })
      toast.success(`Đã tạo mẻ chế biến "${selectedPrep?.name ?? ''}"`)
      queryClient.invalidateQueries({ queryKey: ['production-batches'] })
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
              <h3 className="font-bold text-lg text-text">Tạo mẻ chế biến mới</h3>
              <p className="text-xs text-muted">
                Mẻ mới ở trạng thái Đang nấu — tồn kho chỉ thay đổi khi xác nhận Hoàn thành.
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
            <label className="text-xs font-semibold text-text">Bán thành phẩm</label>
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
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-text">Hệ số mẻ (tùy chọn)</label>
                  <Input
                    type="number"
                    step="any"
                    min="0.001"
                    value={scaleFactor}
                    onChange={(e) => setScaleFactor(e.target.value)}
                    placeholder="1"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-text">
                    Sản lượng dự kiến ({selectedPrep?.unit})
                  </label>
                  <Input
                    type="number"
                    step="any"
                    min="0.001"
                    value={expectedYield}
                    onChange={(e) => setExpectedYield(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold text-text">
                  Nguyên liệu đầu vào (theo công thức)
                </label>
                {isLoadingRecipe ? (
                  <div className="text-xs text-muted py-3">Đang nạp công thức...</div>
                ) : inputs.length === 0 ? (
                  <div className="p-3 rounded-lg bg-status-cancelled/10 border border-status-cancelled/30 text-xs text-status-cancelled flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Bán thành phẩm này chưa được thiết lập công thức.</span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 bg-surface/30 border border-border rounded-xl p-3">
                    {inputs.map((row, idx) => {
                      const currentStock = stockByIngredientId.get(row.ingredientId)
                      const isInsufficient =
                        currentStock !== undefined &&
                        Number(row.actualQuantity) > currentStock
                      return (
                        <div key={row.ingredientId} className="grid grid-cols-12 gap-2 items-center">
                          <div className="col-span-7 min-w-0">
                            <div className="text-xs font-medium text-text truncate">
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
                          <div className="col-span-5 flex items-center gap-1.5">
                            <Input
                              type="number"
                              step="any"
                              min="0.001"
                              value={row.actualQuantity}
                              onChange={(e) => {
                                const val = e.target.value
                                setInputs((prev) =>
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
                  maxLength={500}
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
              disabled={!selectedPrepId || inputs.length === 0}
            >
              Tạo mẻ chế biến
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
