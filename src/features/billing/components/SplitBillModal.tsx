import { useEffect, useMemo, useState } from 'react'
import { Minus, Plus, Scissors, X } from 'lucide-react'

import type { BillPreviewItemDto } from '@/features/billing/types/bill.types'
import { Button } from '@/shared/components/ui/button'

interface SplitBillModalProps {
  isOpen: boolean
  onClose: () => void
  availableItems: BillPreviewItemDto[]
  onConfirm: (selectedQuantities: Record<number, number>) => void
}

interface GroupedSplitItem {
  groupKey: string
  itemName: string
  unitPrice: number
  totalQuantity: number
  sourceItems: BillPreviewItemDto[]
}

export function SplitBillModal({
  isOpen,
  onClose,
  availableItems,
  onConfirm,
}: SplitBillModalProps) {
  const [groupQuantities, setGroupQuantities] = useState<Record<string, number>>({})

  useEffect(() => {
    if (isOpen) {
      setGroupQuantities({})
    }
  }, [isOpen])

  const groupedItems = useMemo<GroupedSplitItem[]>(() => {
    const map = new Map<string, GroupedSplitItem>()
    for (const item of availableItems) {
      const key = `${item.menuItemId ?? item.itemName}::${item.unitPrice}::${item.taxRate}::${item.isVatInclusive}`
      const existing = map.get(key)
      if (existing) {
        existing.totalQuantity += item.quantity
        existing.sourceItems.push(item)
      } else {
        map.set(key, {
          groupKey: key,
          itemName: item.itemName,
          unitPrice: item.unitPrice,
          totalQuantity: item.quantity,
          sourceItems: [item],
        })
      }
    }
    return Array.from(map.values())
  }, [availableItems])

  const { selectedCount, estimatedSubtotal } = useMemo(() => {
    let count = 0
    let sum = 0
    for (const group of groupedItems) {
      const qty = groupQuantities[group.groupKey] || 0
      if (qty > 0) {
        count += qty
        sum += group.unitPrice * qty
      }
    }
    return { selectedCount: count, estimatedSubtotal: sum }
  }, [groupedItems, groupQuantities])

  if (!isOpen) return null

  const updateQty = (groupKey: string, maxQty: number, nextQty: number) => {
    const clamped = Math.max(0, Math.min(maxQty, nextQty))
    setGroupQuantities((prev) => ({ ...prev, [groupKey]: clamped }))
  }

  const handleConfirm = () => {
    const distributed: Record<number, number> = {}
    for (const group of groupedItems) {
      let remainingToAllocate = groupQuantities[group.groupKey] || 0
      if (remainingToAllocate <= 0) continue

      for (const src of group.sourceItems) {
        if (remainingToAllocate <= 0) break
        const take = Math.min(src.quantity, remainingToAllocate)
        if (take > 0) {
          distributed[src.orderItemId] = take
          remainingToAllocate -= take
        }
      }
    }
    if (Object.keys(distributed).length === 0) return
    onConfirm(distributed)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in-50 duration-200">
      <div className="bg-card border border-border shadow-2xl rounded-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-surface/30 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent/15 text-accent flex items-center justify-center">
              <Scissors className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-text">Tách hóa đơn theo món</h2>
              <span className="text-[11px] text-muted">
                Chọn món và số lượng để tạo tab hóa đơn mới ngay trên màn thanh toán
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Items 3-Column Table */}
        <div className="overflow-y-auto flex-1 text-left">
          {groupedItems.length === 0 ? (
            <p className="text-xs text-muted text-center py-8">
              Không còn món nào để tách thêm.
            </p>
          ) : (
            <div>
              <div className="grid grid-cols-12 items-center px-6 py-2.5 bg-surface/60 border-b border-border text-xs font-semibold text-muted sticky top-0">
                <span className="col-span-6">Tên món</span>
                <span className="col-span-2 text-center">SL gốc</span>
                <span className="col-span-4 text-right">SL tách</span>
              </div>

              <div className="divide-y divide-border px-6">
                {groupedItems.map((group) => {
                  const selectedQty = groupQuantities[group.groupKey] || 0
                  return (
                    <div
                      key={group.groupKey}
                      className="py-3 grid grid-cols-12 items-center gap-2"
                    >
                      <div className="col-span-6 min-w-0 pr-2">
                        <p className="text-sm font-semibold text-text truncate">
                          {group.itemName}
                        </p>
                        <p className="text-xs text-muted tabular-nums">
                          {group.unitPrice.toLocaleString('vi-VN')} đ
                        </p>
                      </div>

                      <div className="col-span-2 text-center text-sm font-bold text-text tabular-nums">
                        {group.totalQuantity}
                      </div>

                      <div className="col-span-4 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={selectedQty <= 0}
                          onClick={() => updateQty(group.groupKey, group.totalQuantity, selectedQty - 1)}
                          className="w-8 h-8 rounded-lg border border-border bg-surface flex items-center justify-center text-text hover:bg-muted-bg disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>

                        <span className="w-7 text-center text-sm font-bold text-text tabular-nums">
                          {selectedQty}
                        </span>

                        <button
                          type="button"
                          disabled={selectedQty >= group.totalQuantity}
                          onClick={() => updateQty(group.groupKey, group.totalQuantity, selectedQty + 1)}
                          className="w-8 h-8 rounded-lg border border-border bg-surface flex items-center justify-center text-text hover:bg-muted-bg disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-between gap-3 bg-surface/20 shrink-0">
          <div className="text-xs text-muted">
            <span>Đã chọn {selectedCount} món • Tạm tính: </span>
            <strong className="text-sm text-primary tabular-nums">
              {estimatedSubtotal.toLocaleString('vi-VN')} đ
            </strong>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={selectedCount === 0}
              onClick={handleConfirm}
            >
              Tạo tab bill mới
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
