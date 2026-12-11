import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { X, ChefHat, Plus, Trash2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'

import { ingredientApi } from '@/features/inventory/api/ingredientApi'
import type { IngredientResponse } from '@/features/inventory/types/ingredient.types'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'

interface PreparationRecipeModalProps {
  isOpen: boolean
  onClose: () => void
  preparation: IngredientResponse | null
}

interface RecipeDraftRow {
  inputIngredientId: string
  quantityRequired: string
}

export function PreparationRecipeModal({
  isOpen,
  onClose,
  preparation,
}: PreparationRecipeModalProps) {
  const queryClient = useQueryClient()
  const [rows, setRows] = useState<RecipeDraftRow[]>([])
  const [isSaving, setIsSaving] = useState(false)

  const { data: recipeData, isLoading: isLoadingRecipe } = useQuery({
    queryKey: ['preparation-recipe', preparation?.id],
    queryFn: () => ingredientApi.getPreparationRecipe(preparation!.id),
    enabled: isOpen && Boolean(preparation?.id),
  })

  const { data: allIngredientsData } = useQuery({
    queryKey: ['ingredients-for-prep-recipe'],
    queryFn: () => ingredientApi.getIngredients({ isActive: true, size: 200, sort: 'name,asc' }),
    enabled: isOpen,
  })

  useEffect(() => {
    if (recipeData?.items) {
      if (recipeData.items.length > 0) {
        setRows(
          recipeData.items.map((item) => ({
            inputIngredientId: String(item.inputIngredientId),
            quantityRequired: String(item.quantityRequired),
          }))
        )
      } else {
        setRows([{ inputIngredientId: '', quantityRequired: '' }])
      }
    }
  }, [recipeData])

  if (!isOpen || !preparation) return null

  const availableInputs = (allIngredientsData?.content ?? []).filter(
    (ing) => ing.id !== preparation.id
  )

  const handleAddRow = () => {
    setRows((prev) => [...prev, { inputIngredientId: '', quantityRequired: '' }])
  }

  const handleRemoveRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleChangeRow = (idx: number, field: keyof RecipeDraftRow, value: string) => {
    setRows((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)))
  }

  const handleSave = async () => {
    const validRows = rows.filter((r) => r.inputIngredientId !== '' || r.quantityRequired !== '')
    if (validRows.length === 0) {
      toast.error('Công thức bán thành phẩm phải có ít nhất 1 nguyên liệu')
      return
    }

    const seenIds = new Set<number>()
    const payloadItems: Array<{ inputIngredientId: number; quantityRequired: number }> = []

    for (const row of validRows) {
      const ingId = Number(row.inputIngredientId)
      const qty = Number(row.quantityRequired)
      if (!ingId || isNaN(qty) || qty <= 0) {
        toast.error('Vui lòng chọn nguyên liệu và nhập định lượng > 0 cho tất cả các dòng')
        return
      }
      if (seenIds.has(ingId)) {
        toast.error('Không được chọn trùng lặp cùng một nguyên liệu trong công thức')
        return
      }
      seenIds.add(ingId)
      payloadItems.push({ inputIngredientId: ingId, quantityRequired: qty })
    }

    try {
      setIsSaving(true)
      await ingredientApi.updatePreparationRecipe(preparation.id, { items: payloadItems })
      toast.success(`Đã lưu công thức cho "${preparation.name}"`)
      queryClient.invalidateQueries({ queryKey: ['preparation-recipe', preparation.id] })
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-2xl w-full shadow-2xl flex flex-col gap-5 text-left max-h-[90vh]">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-surface text-primary">
              <ChefHat className="w-5 h-5 text-accent" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-text">
                Công thức chế biến: {preparation.name}
              </h3>
              <p className="text-xs text-muted">
                Sản lượng dự kiến mặc định:{' '}
                <strong className="text-text">
                  {preparation.expectedYield ?? '—'} {preparation.unit}
                </strong>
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

        <div className="overflow-y-auto flex-1 flex flex-col gap-3 pr-1">
          {isLoadingRecipe ? (
            <div className="py-8 text-center text-xs text-muted">Đang tải công thức...</div>
          ) : (
            <>
              <div className="grid grid-cols-12 gap-2 text-xs font-semibold text-muted px-1">
                <span className="col-span-7">Nguyên liệu đầu vào</span>
                <span className="col-span-4">Định lượng / lần</span>
                <span className="col-span-1 text-right"></span>
              </div>

              {rows.map((row, idx) => {
                const selectedIng = availableInputs.find(
                  (i) => String(i.id) === row.inputIngredientId
                )
                return (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-7">
                      <select
                        value={row.inputIngredientId}
                        onChange={(e) => handleChangeRow(idx, 'inputIngredientId', e.target.value)}
                        className="w-full text-xs border border-border rounded-lg px-2.5 py-2 bg-background text-text focus:outline-none focus:border-accent"
                      >
                        <option value="">-- Chọn nguyên liệu --</option>
                        {availableInputs.map((ing) => (
                          <option key={ing.id} value={ing.id}>
                            {ing.name} ({ing.unit}) —{' '}
                            {ing.ingredientType === 'PREPARATION'
                              ? 'Bán thành phẩm'
                              : 'Nguyên liệu thô'}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-4 flex items-center gap-1.5">
                      <Input
                        type="number"
                        step="any"
                        min="0.001"
                        placeholder="Số lượng"
                        value={row.quantityRequired}
                        onChange={(e) => handleChangeRow(idx, 'quantityRequired', e.target.value)}
                      />
                      <span className="text-xs text-muted shrink-0 w-12 truncate">
                        {selectedIng?.unit ?? ''}
                      </span>
                    </div>

                    <div className="col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveRow(idx)}
                        disabled={rows.length <= 1}
                        className="p-1.5 h-auto text-status-cancelled hover:bg-status-cancelled/10"
                        title="Xóa dòng"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )
              })}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddRow}
                className="self-start gap-1.5 text-xs mt-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm nguyên liệu
              </Button>
            </>
          )}
        </div>

        <div className="p-3 rounded-lg bg-surface/40 border border-border flex items-start gap-2 text-xs text-muted">
          <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <span>
            Định lượng được tính theo đúng đơn vị của từng nguyên liệu đầu vào. Hệ thống tự động chặn công thức tham chiếu vòng lặp.
          </span>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            Đóng
          </Button>
          <Button type="button" variant="primary" onClick={handleSave} isLoading={isSaving}>
            Lưu công thức
          </Button>
        </div>
      </div>
    </div>
  )
}
