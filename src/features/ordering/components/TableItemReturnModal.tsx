import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { X, CheckCircle, PackageOpen, AlertCircle, RefreshCw, Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { orderApi } from '@/features/ordering/api/orderApi'
import type { DirectSaleItemDto } from '@/features/ordering/types/ordering.types'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { Badge } from '@/shared/components/ui/badge'
import { handleNumericKeyDown, handleNumericPaste } from '@/shared/utils/numericInput'
import { cn } from '@/shared/utils/cn'

interface TableItemReturnModalProps {
  isOpen: boolean
  onClose: () => void
  sessionId: number
  sessionCode?: string
  tableCode?: string
  onSuccess?: () => void
}

interface AggregatedReturnItem {
  menuItemId: number
  menuItemName: string
  isDirectSale: boolean
  unitPrice: number
  totalOrdered: number
  totalReturned: number
  totalBilled: number
  maxReturnable: number
  existingReason: string
  rawItems: DirectSaleItemDto[]
}

const DIRECT_SALE_REASONS = [
  'Khách không dùng / Trả dư',
  'Bấm nhầm số lượng',
  'Lý do khác',
]

const COOKED_ITEM_REASONS = [
  'Món lỗi chất lượng',
  'Phục vụ bưng nhầm bàn',
  'Khách khiếu nại đổi trả',
  'Lý do khác',
]

export function TableItemReturnModal({
  isOpen,
  onClose,
  sessionId,
  sessionCode,
  tableCode,
  onSuccess,
}: TableItemReturnModalProps) {
  const queryClient = useQueryClient()

  const [returnInputs, setReturnInputs] = useState<Record<number, number>>({})
  const [reasonInputs, setReasonInputs] = useState<Record<number, string>>({})
  const [customReasons, setCustomReasons] = useState<Record<number, string>>({})

  const {
    data: returnableItems = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['sessionDirectSaleItems', sessionId],
    queryFn: () => orderApi.getSessionDirectSaleItems(sessionId),
    enabled: isOpen && !!sessionId,
  })

  const aggregatedItems = useMemo<AggregatedReturnItem[]>(() => {
    const map = new Map<number, AggregatedReturnItem>()

    returnableItems.forEach((item) => {
      let group = map.get(item.menuItemId)
      if (!group) {
        group = {
          menuItemId: item.menuItemId,
          menuItemName: item.menuItemName,
          isDirectSale: Boolean(item.isDirectSale),
          unitPrice: item.unitPrice,
          totalOrdered: 0,
          totalReturned: 0,
          totalBilled: 0,
          maxReturnable: 0,
          existingReason: '',
          rawItems: [],
        }
        map.set(item.menuItemId, group)
      }

      const billed = item.alreadyBilledQuantity ?? 0
      group.totalOrdered += item.orderedQuantity
      group.totalReturned += item.returnedQuantity || 0
      group.totalBilled += billed
      group.maxReturnable += Math.max(0, item.orderedQuantity - billed)
      if (!group.existingReason && item.returnReason) {
        group.existingReason = item.returnReason
      }
      group.rawItems.push(item)
    })

    map.forEach((group) => {
      group.rawItems.sort((a, b) => {
        if (a.orderCreatedAt && b.orderCreatedAt) {
          const timeA = new Date(a.orderCreatedAt).getTime()
          const timeB = new Date(b.orderCreatedAt).getTime()
          if (timeB !== timeA) return timeB - timeA
        }
        return b.orderItemId - a.orderItemId
      })
    })

    // Đồ hoàn kho (đóng gói) lên trên, món chế biến xuống dưới
    return Array.from(map.values()).sort((a, b) => Number(b.isDirectSale) - Number(a.isDirectSale))
  }, [returnableItems])

  const setGroupQuantity = (group: AggregatedReturnItem, nextQty: number) => {
    const clampedVal = Math.max(0, Math.min(nextQty, group.maxReturnable))
    setReturnInputs((prev) => ({
      ...prev,
      [group.menuItemId]: clampedVal,
    }))

    if (clampedVal > 0 && reasonInputs[group.menuItemId] === undefined) {
      const defaults = group.isDirectSale ? DIRECT_SALE_REASONS : COOKED_ITEM_REASONS
      setReasonInputs((prev) => ({
        ...prev,
        [group.menuItemId]: group.existingReason || defaults[0],
      }))
    }
  }

  const handleQuantityChange = (group: AggregatedReturnItem, valueStr: string) => {
    const val = valueStr.trim() === '' ? 0 : parseInt(valueStr, 10)
    setGroupQuantity(group, isNaN(val) ? 0 : val)
  }

  const getEffectiveReason = (group: AggregatedReturnItem): string => {
    const selected = reasonInputs[group.menuItemId] ?? group.existingReason
    if (selected === 'Lý do khác') {
      return (customReasons[group.menuItemId] ?? '').trim()
    }
    return (selected ?? '').trim()
  }

  const changedGroups = useMemo(() => {
    return aggregatedItems.filter((group) => {
      const target = returnInputs[group.menuItemId] ?? group.totalReturned
      return target !== group.totalReturned
    })
  }, [aggregatedItems, returnInputs])

  const missingReasonGroup = useMemo(() => {
    return changedGroups.find((group) => {
      const target = returnInputs[group.menuItemId] ?? group.totalReturned
      return target > 0 && getEffectiveReason(group) === ''
    })
  }, [changedGroups, returnInputs, reasonInputs, customReasons])

  const netDeltaAmount = useMemo(() => {
    return changedGroups.reduce((sum, group) => {
      const target = returnInputs[group.menuItemId] ?? group.totalReturned
      return sum + (target - group.totalReturned) * group.unitPrice
    }, 0)
  }, [changedGroups, returnInputs])

  const returnMutation = useMutation({
    mutationFn: async () => {
      const itemsToReturn: { orderItemId: number; returnQuantity: number; reason?: string }[] = []

      changedGroups.forEach((group) => {
        let remainingTarget = returnInputs[group.menuItemId] ?? group.totalReturned
        const reason = getEffectiveReason(group)

        for (const raw of group.rawItems) {
          const maxRaw = Math.max(0, raw.orderedQuantity - (raw.alreadyBilledQuantity ?? 0))
          const assignQty = Math.min(remainingTarget, maxRaw)
          remainingTarget -= assignQty

          if (assignQty !== (raw.returnedQuantity || 0)) {
            itemsToReturn.push({
              orderItemId: raw.orderItemId,
              returnQuantity: assignQty,
              reason: assignQty > 0 ? reason : undefined,
            })
          }
        }
      })

      if (itemsToReturn.length === 0) return

      return orderApi.returnSessionDirectSaleItems(sessionId, {
        items: itemsToReturn,
      })
    },
    onSuccess: () => {
      toast.success('Đã cập nhật kiểm đồ và trừ trực tiếp vào hóa đơn!')
      setReturnInputs({})
      setReasonInputs({})
      setCustomReasons({})
      queryClient.invalidateQueries({ queryKey: ['sessionOrders', sessionId] })
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      queryClient.invalidateQueries({ queryKey: ['sessionDetail', sessionId] })
      queryClient.invalidateQueries({ queryKey: ['sessionDirectSaleItems', sessionId] })
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      queryClient.invalidateQueries({ queryKey: ['ingredients'] })
      queryClient.invalidateQueries({ queryKey: ['tableDetail'] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
      if (onSuccess) onSuccess()
      onClose()
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err) || 'Không thể ghi nhận kiểm đồ trả món. Vui lòng thử lại.')
    },
  })

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div
        className="relative flex w-full max-w-3xl flex-col max-h-[88vh] rounded-2xl bg-card border border-border shadow-xl overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4 bg-card">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-text">
              Kiểm đồ &amp; Trả món {tableCode ? `— Bàn ${tableCode}` : ''}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Phiên {sessionCode || `#${sessionId}`} · Đồ đóng gói sẽ hoàn kho, món chế biến chỉ trừ tiền trên bill.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-muted-bg hover:text-text transition-colors shrink-0"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="flex h-48 flex-col items-center justify-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              <p className="text-sm text-muted">Đang tải danh sách món đã phục vụ...</p>
            </div>
          ) : isError ? (
            <div className="flex h-48 flex-col items-center justify-center gap-3 text-status-cancelled">
              <AlertCircle className="h-8 w-8" />
              <p className="text-sm font-medium">Không thể tải danh sách món</p>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                <RefreshCw className="h-4 w-4 mr-1.5" /> Thử lại
              </Button>
            </div>
          ) : aggregatedItems.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 text-center text-muted">
              <PackageOpen className="h-10 w-10 text-muted/40" />
              <p className="text-sm font-medium text-text">
                Chưa có món nào hoàn tất phục vụ để kiểm đồ
              </p>
              <p className="text-xs max-w-md">
                Các món đã phục vụ xong trong phiên này sẽ hiển thị tại đây để kiểm tra và trừ bill nếu khách trả lại.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-surface/70 text-[11px] font-bold uppercase tracking-wider text-muted border-b border-border">
                  <tr>
                    <th className="px-4 py-3">Món ăn / Đồ uống</th>
                    <th className="px-3 py-3 text-center whitespace-nowrap">Tình trạng</th>
                    <th className="px-3 py-3 text-center whitespace-nowrap">Đã gọi</th>
                    <th className="px-3 py-3 text-center whitespace-nowrap">SL trả</th>
                    <th className="px-3 py-3 text-center whitespace-nowrap">Thực dùng</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Đơn giá</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {aggregatedItems.map((group) => {
                    const alreadyReturned = group.totalReturned
                    const targetReturned = returnInputs[group.menuItemId] ?? alreadyReturned
                    const finalUsed = Math.max(0, group.totalOrdered - targetReturned)
                    const isChanged = targetReturned !== alreadyReturned
                    const showReasonInput = targetReturned > 0 && (isChanged || !group.existingReason)
                    const reasonChoices = group.isDirectSale ? DIRECT_SALE_REASONS : COOKED_ITEM_REASONS
                    const selectedReason = reasonInputs[group.menuItemId] ?? (group.existingReason || reasonChoices[0])

                    return (
                      <tr
                        key={group.menuItemId}
                        className={cn(
                          'transition-colors align-middle',
                          isChanged ? 'bg-primary/[0.03]' : 'hover:bg-muted-bg/30'
                        )}
                      >
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-text leading-snug">
                              {group.menuItemName}
                            </span>
                            {group.totalBilled > 0 && (
                              <Badge variant="outline">
                                Đã xuất bill: {group.totalBilled}
                              </Badge>
                            )}
                          </div>

                          {showReasonInput ? (
                            <div className="mt-2 flex flex-col sm:flex-row gap-1.5">
                              <select
                                value={reasonChoices.includes(selectedReason) ? selectedReason : 'Lý do khác'}
                                onChange={(e) => {
                                  const v = e.target.value
                                  setReasonInputs((prev) => ({ ...prev, [group.menuItemId]: v }))
                                }}
                                className="h-8 px-2.5 text-xs rounded-lg border border-border bg-background text-text focus:border-primary focus:outline-none"
                              >
                                {reasonChoices.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                              {(selectedReason === 'Lý do khác' || !reasonChoices.includes(selectedReason)) && (
                                <input
                                  type="text"
                                  value={customReasons[group.menuItemId] ?? (!reasonChoices.includes(selectedReason) ? selectedReason : '')}
                                  onChange={(e) => {
                                    setReasonInputs((prev) => ({ ...prev, [group.menuItemId]: 'Lý do khác' }))
                                    setCustomReasons((prev) => ({ ...prev, [group.menuItemId]: e.target.value }))
                                  }}
                                  placeholder="Nhập lý do trả món..."
                                  maxLength={255}
                                  className="h-8 flex-1 min-w-[160px] px-2.5 text-xs rounded-lg border border-border bg-background text-text focus:border-primary focus:outline-none"
                                />
                              )}
                            </div>
                          ) : targetReturned > 0 && group.existingReason ? (
                            <div className="mt-1 text-[11px] text-muted">
                              Lý do: <span className="text-text font-medium">{group.existingReason}</span>
                            </div>
                          ) : null}
                        </td>

                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          <Badge variant={group.isDirectSale ? 'ready' : 'pending'}>
                            {group.isDirectSale ? 'Hoàn kho' : 'Không hoàn kho'}
                          </Badge>
                        </td>

                        <td className="px-3 py-3 text-center text-sm font-semibold tabular-nums text-text whitespace-nowrap">
                          {group.totalOrdered}
                        </td>

                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          <div className="inline-flex items-center rounded-lg border border-border bg-background overflow-hidden">
                            <button
                              type="button"
                              onClick={() => setGroupQuantity(group, targetReturned - 1)}
                              disabled={targetReturned <= 0}
                              className="h-8 w-7 flex items-center justify-center text-muted hover:text-text hover:bg-muted-bg disabled:opacity-35 transition-colors"
                              aria-label="Giảm số lượng trả"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={targetReturned}
                              onKeyDown={(e) => handleNumericKeyDown(e, 'integer')}
                              onPaste={(e) => handleNumericPaste(e, 'integer')}
                              onChange={(e) => handleQuantityChange(group, e.target.value)}
                              className="w-10 h-8 text-center text-sm font-bold tabular-nums bg-transparent text-text focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setGroupQuantity(group, targetReturned + 1)}
                              disabled={targetReturned >= group.maxReturnable}
                              className="h-8 w-7 flex items-center justify-center text-muted hover:text-text hover:bg-muted-bg disabled:opacity-35 transition-colors"
                              aria-label="Tăng số lượng trả"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {group.maxReturnable < group.totalOrdered && (
                            <div className="text-[10px] text-muted mt-1 tabular-nums">
                              Tối đa {group.maxReturnable}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3 text-center text-sm font-bold tabular-nums text-text whitespace-nowrap">
                          {finalUsed}
                        </td>

                        <td className="px-4 py-3 text-right text-sm font-medium tabular-nums text-text whitespace-nowrap">
                          {group.unitPrice.toLocaleString('vi-VN')} đ
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border px-5 py-3.5 bg-surface/40">
          <div className="text-xs text-muted">
            {missingReasonGroup ? (
              <span className="text-status-cancelled font-medium">
                Vui lòng nhập lý do trả cho &ldquo;{missingReasonGroup.menuItemName}&rdquo;
              </span>
            ) : changedGroups.length > 0 ? (
              <span className="text-text font-medium">
                Cập nhật <strong className="text-primary">{changedGroups.length}</strong> món ·{' '}
                {netDeltaAmount >= 0 ? 'Trừ bill thêm' : 'Tăng bill lại'}:{' '}
                <strong className="text-primary tabular-nums">
                  {Math.abs(netDeltaAmount).toLocaleString('vi-VN')} đ
                </strong>
              </span>
            ) : (
              <span>Dùng nút - / + ở cột SL trả để điều chỉnh số lượng</span>
            )}
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={returnMutation.isPending}
              className="h-9 px-3.5 text-xs"
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => returnMutation.mutate()}
              disabled={changedGroups.length === 0 || Boolean(missingReasonGroup) || returnMutation.isPending}
              isLoading={returnMutation.isPending}
              className="h-9 px-4 text-xs font-semibold"
            >
              <CheckCircle className="h-3.5 w-3.5 mr-1.5" />
              Xác nhận kiểm đồ
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
