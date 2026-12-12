import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { X, PackagePlus, Edit3, AlertCircle, Info, Plus, Trash2, ChefHat } from 'lucide-react'
import { toast } from 'sonner'

import {
  ingredientSchema,
  type IngredientFormValues,
} from '@/features/inventory/schemas/ingredientSchema'
import { ingredientApi } from '@/features/inventory/api/ingredientApi'
import type { IngredientResponse } from '@/features/inventory/types/ingredient.types'
import { useAuthStore } from '@/app/store/authStore'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'

interface IngredientFormModalProps {
  isOpen: boolean
  onClose: () => void
  initialData?: IngredientResponse | null
  onSuccess: () => void
}

interface RecipeDraftRow {
  inputIngredientId: string
  quantityRequired: string
}

export function IngredientFormModal({
  isOpen,
  onClose,
  initialData,
  onSuccess,
}: IngredientFormModalProps) {
  const queryClient = useQueryClient()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [createdDraft, setCreatedDraft] = useState<IngredientResponse | null>(null)
  const [recipeRows, setRecipeRows] = useState<RecipeDraftRow[]>([
    { inputIngredientId: '', quantityRequired: '' },
  ])
  const { user } = useAuthStore()
  const isOwner = user?.role === 'OWNER'
  const effectiveData = initialData ?? createdDraft
  const isEdit = Boolean(effectiveData)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<IngredientFormValues>({
    resolver: zodResolver(ingredientSchema),
    defaultValues: {
      name: '',
      unit: '',
      ingredientType: 'RAW',
      expectedYield: '',
      minimumStock: '',
    },
  })

  const selectedType = watch('ingredientType')
  const isPreparation = selectedType === 'PREPARATION'

  const { data: recipeData, isLoading: isLoadingRecipe } = useQuery({
    queryKey: ['preparation-recipe', effectiveData?.id],
    queryFn: () => ingredientApi.getPreparationRecipe(effectiveData!.id),
    enabled: isOpen && isPreparation && Boolean(effectiveData?.id),
  })

  const { data: allIngredientsData } = useQuery({
    queryKey: ['ingredients-for-prep-recipe'],
    queryFn: () => ingredientApi.getIngredients({ isActive: true, size: 200, sort: 'name,asc' }),
    enabled: isOpen && isPreparation,
  })

  useEffect(() => {
    if (!isOpen) {
      setCreatedDraft(null)
      setRecipeRows([{ inputIngredientId: '', quantityRequired: '' }])
      return
    }

    if (initialData) {
      reset({
        name: initialData.name,
        unit: initialData.unit,
        ingredientType: initialData.ingredientType ?? 'RAW',
        expectedYield:
          initialData.expectedYield !== null && initialData.expectedYield !== undefined
            ? String(initialData.expectedYield)
            : '',
        minimumStock:
          initialData.minimumStock !== null && initialData.minimumStock !== undefined
            ? String(initialData.minimumStock)
            : '',
      })
    } else {
      reset({
        name: '',
        unit: '',
        ingredientType: 'RAW',
        expectedYield: '',
        minimumStock: '',
      })
      setRecipeRows([{ inputIngredientId: '', quantityRequired: '' }])
    }
  }, [initialData, reset, isOpen])

  useEffect(() => {
    if (!isPreparation || !effectiveData?.id) return
    if (recipeData?.items) {
      if (recipeData.items.length > 0) {
        setRecipeRows(
          recipeData.items.map((item) => ({
            inputIngredientId: String(item.inputIngredientId),
            quantityRequired: String(item.quantityRequired),
          }))
        )
      } else {
        setRecipeRows([{ inputIngredientId: '', quantityRequired: '' }])
      }
    }
  }, [recipeData, isPreparation, effectiveData?.id])

  if (!isOpen) return null

  const availableInputs = (allIngredientsData?.content ?? []).filter(
    (ing) => ing.id !== effectiveData?.id
  )

  const handleAddRecipeRow = () => {
    setRecipeRows((prev) => [...prev, { inputIngredientId: '', quantityRequired: '' }])
  }

  const handleRemoveRecipeRow = (idx: number) => {
    setRecipeRows((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleChangeRecipeRow = (idx: number, field: keyof RecipeDraftRow, value: string) => {
    setRecipeRows((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)))
  }

  const validateAndBuildRecipePayload = (): Array<{
    inputIngredientId: number
    quantityRequired: number
  }> | null => {
    const nonEmptyRows = recipeRows.filter(
      (r) => r.inputIngredientId !== '' || r.quantityRequired !== ''
    )
    if (nonEmptyRows.length === 0) {
      toast.error('Công thức bán thành phẩm phải có ít nhất 1 nguyên liệu')
      return null
    }

    const seenIds = new Set<number>()
    const payloadItems: Array<{ inputIngredientId: number; quantityRequired: number }> = []
    for (const row of nonEmptyRows) {
      const ingId = Number(row.inputIngredientId)
      const qty = Number(row.quantityRequired)
      if (!ingId || isNaN(qty) || qty <= 0) {
        toast.error('Vui lòng chọn nguyên liệu và nhập định lượng > 0 cho tất cả các dòng')
        return null
      }
      if (seenIds.has(ingId)) {
        toast.error('Không được chọn trùng lặp cùng một nguyên liệu trong công thức')
        return null
      }
      seenIds.add(ingId)
      payloadItems.push({ inputIngredientId: ingId, quantityRequired: qty })
    }
    return payloadItems
  }

  const onSubmit = async (values: IngredientFormValues) => {
    const recipePayload = isPreparation ? validateAndBuildRecipePayload() : null
    if (isPreparation && !recipePayload) {
      return
    }

    setIsSubmitting(true)
    const parsedMinStock =
      values.minimumStock && values.minimumStock.trim() !== ''
        ? Number(values.minimumStock)
        : null
    const parsedExpectedYield =
      isPreparation && values.expectedYield && values.expectedYield.trim() !== ''
        ? Number(values.expectedYield)
        : null

    try {
      let targetId: number
      if (isEdit && effectiveData) {
        await ingredientApi.updateIngredient(effectiveData.id, {
          name: values.name.trim(),
          unit: values.unit.trim(),
          minimumStock: parsedMinStock,
          expectedYield: parsedExpectedYield,
        })
        targetId = effectiveData.id
      } else {
        const created = await ingredientApi.createIngredient({
          name: values.name.trim(),
          unit: values.unit.trim(),
          minimumStock: parsedMinStock,
          ingredientType: values.ingredientType,
          expectedYield: parsedExpectedYield,
        })
        targetId = created.id
        if (isPreparation) {
          // Keep created record in case recipe save fails, avoiding duplicate creation on retry
          setCreatedDraft(created)
          onSuccess()
        }
      }

      if (isPreparation && recipePayload) {
        await ingredientApi.updatePreparationRecipe(targetId, { items: recipePayload })
        queryClient.invalidateQueries({ queryKey: ['preparation-recipe', targetId] })
      }

      toast.success(
        isEdit
          ? `Đã cập nhật "${values.name.trim()}"`
          : `Đã thêm mới "${values.name.trim()}"`
      )
      onSuccess()
      onClose()
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className={`bg-card border border-border rounded-2xl p-6 w-full shadow-2xl flex flex-col gap-5 text-left max-h-[90vh] ${
          isPreparation ? 'max-w-2xl' : 'max-w-lg'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-border shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-surface text-primary">
              {isEdit ? (
                <Edit3 className="w-5 h-5 text-accent" />
              ) : (
                <PackagePlus className="w-5 h-5 text-accent" />
              )}
            </div>
            <div>
              <h3 className="font-bold text-lg text-text">
                {isEdit ? 'Chỉnh sửa nguyên vật liệu' : 'Thêm nguyên vật liệu mới'}
              </h3>
              <p className="text-xs text-muted">
                {isEdit
                  ? `Mã nguyên vật liệu: #${effectiveData?.id}`
                  : 'Nhập thông tin danh mục nguyên vật liệu kho'}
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

        {/* Scrollable body */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-4 overflow-y-auto pr-1 flex-1"
        >
          {/* Note info */}
          <div className="p-3 rounded-lg bg-surface/50 border border-surface flex items-start gap-2.5 text-xs text-text">
            <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <span>
              <strong>Lưu ý:</strong> Tồn kho thực tế được quản lý tự động qua <em>Nhập hàng</em>,{' '}
              <em>Phiếu chế biến</em> và <em>Kiểm kê</em>.
            </span>
          </div>

          {/* Loại nguyên vật liệu */}
          {!isEdit && isOwner && (
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text">Phân loại</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setValue('ingredientType', 'RAW')}
                  className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    selectedType === 'RAW'
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-border bg-background text-muted hover:text-text'
                  }`}
                >
                  Nguyên liệu thô
                </button>
                <button
                  type="button"
                  onClick={() => setValue('ingredientType', 'PREPARATION')}
                  className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    selectedType === 'PREPARATION'
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-border bg-background text-muted hover:text-text'
                  }`}
                >
                  Bán thành phẩm
                </button>
              </div>
            </div>
          )}

          {/* Tên nguyên vật liệu */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="name"
              className="text-xs font-semibold text-text flex items-center justify-between"
            >
              <span>Tên nguyên vật liệu</span>
              <span className="text-[11px] font-normal text-status-cancelled">* Bắt buộc</span>
            </label>
            <Input
              id="name"
              placeholder={
                isPreparation
                  ? 'Ví dụ: Cơm trắng, Pate, Nước dùng phở...'
                  : 'Ví dụ: Thịt bò Wagyu, Gạo ST25, Sữa chua...'
              }
              error={Boolean(errors.name)}
              {...register('name')}
            />
            {errors.name && (
              <span className="text-xs text-status-cancelled flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.name.message}
              </span>
            )}
          </div>

          {/* Đơn vị tính & Mức tồn tối thiểu */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="unit"
                className="text-xs font-semibold text-text flex items-center justify-between"
              >
                <span>Đơn vị tính</span>
                <span className="text-[11px] font-normal text-status-cancelled">* Bắt buộc</span>
              </label>
              <Input
                id="unit"
                placeholder={isPreparation ? 'Ví dụ: bát, kg, lít...' : 'Ví dụ: kg, g, lít, quả...'}
                error={Boolean(errors.unit)}
                {...register('unit')}
              />
              {errors.unit && (
                <span className="text-xs text-status-cancelled flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.unit.message}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="minimumStock"
                className="text-xs font-semibold text-text flex items-center justify-between"
              >
                <span>Mức tồn tối thiểu</span>
                <span className="text-[11px] font-normal text-muted">Tùy chọn</span>
              </label>
              <Input
                id="minimumStock"
                type="number"
                step="any"
                min="0"
                placeholder="Ví dụ: 5.0"
                error={Boolean(errors.minimumStock)}
                {...register('minimumStock')}
              />
              {errors.minimumStock && (
                <span className="text-xs text-status-cancelled flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.minimumStock.message}
                </span>
              )}
            </div>
          </div>

          {/* Sản lượng định mức & Công thức chế biến (chỉ dành cho Bán thành phẩm) */}
          {isPreparation && (
            <>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="expectedYield"
                  className="text-xs font-semibold text-text flex items-center justify-between"
                >
                  <span>Sản lượng định mức mỗi lần chế biến</span>
                  <span className="text-[11px] font-normal text-status-cancelled">* Bắt buộc</span>
                </label>
                <Input
                  id="expectedYield"
                  type="number"
                  step="any"
                  min="0.001"
                  placeholder="Ví dụ: 30 (tính theo đơn vị tính ở trên)"
                  error={Boolean(errors.expectedYield)}
                  {...register('expectedYield')}
                />
                {errors.expectedYield && (
                  <span className="text-xs text-status-cancelled flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {errors.expectedYield.message}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2.5 pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <ChefHat className="w-4 h-4 text-accent" />
                    <span>Công thức chế biến (cho sản lượng định mức ở trên)</span>
                  </div>
                  <span className="text-[11px] text-status-cancelled">* Ít nhất 1 nguyên liệu</span>
                </div>

                {isEdit && isLoadingRecipe ? (
                  <div className="py-4 text-center text-xs text-muted">Đang tải công thức...</div>
                ) : (
                  <div className="flex flex-col gap-2 bg-surface/30 border border-border rounded-xl p-3">
                    <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold text-muted px-1">
                      <span className="col-span-7">Nguyên liệu đầu vào</span>
                      <span className="col-span-4">Định lượng</span>
                      <span className="col-span-1"></span>
                    </div>

                    {recipeRows.map((row, idx) => {
                      const selectedIng = availableInputs.find(
                        (i) => String(i.id) === row.inputIngredientId
                      )
                      return (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                          <div className="col-span-7">
                            <select
                              value={row.inputIngredientId}
                              onChange={(e) =>
                                handleChangeRecipeRow(idx, 'inputIngredientId', e.target.value)
                              }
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
                              onChange={(e) =>
                                handleChangeRecipeRow(idx, 'quantityRequired', e.target.value)
                              }
                            />
                            <span className="text-xs text-muted shrink-0 w-10 truncate">
                              {selectedIng?.unit ?? ''}
                            </span>
                          </div>

                          <div className="col-span-1 flex justify-end">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveRecipeRow(idx)}
                              disabled={recipeRows.length <= 1}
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
                      onClick={handleAddRecipeRow}
                      className="self-start gap-1.5 text-xs mt-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm nguyên liệu
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border mt-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Hủy bỏ
            </Button>
            <Button type="submit" variant="primary" size="md" isLoading={isSubmitting}>
              {isEdit ? 'Lưu thay đổi' : 'Thêm nguyên vật liệu'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
