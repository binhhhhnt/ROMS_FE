import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Minus, Search, UtensilsCrossed, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { getApiErrorMessage } from '@/shared/lib/axios'
import {
  useAssignStationMenuItems,
  useStationMenuTree,
} from '@/features/kitchen/hooks/useKitchenStations'
import type { KitchenStationResponse } from '@/features/kitchen/types/station.types'

interface KitchenStationAssignMenuModalProps {
  station: KitchenStationResponse
  onClose: () => void
}

export function KitchenStationAssignMenuModal({
  station,
  onClose,
}: KitchenStationAssignMenuModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { data: tree = [], isLoading, isFetching, isError, refetch } = useStationMenuTree(true)
  const assignMutation = useAssignStationMenuItems()

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [initialized, setInitialized] = useState(false)
  const [expandedCategoryIds, setExpandedCategoryIds] = useState<Set<number>>(new Set())
  const [searchQuery, setSearchQuery] = useState('')

  // Initialize selected items & expand all categories only after fresh fetch completes
  useEffect(() => {
    if (isFetching || tree.length === 0 || initialized) return
    const initialSelected = new Set<number>()
    const initialExpanded = new Set<number>()
    for (const cat of tree) {
      initialExpanded.add(cat.id)
      for (const item of cat.items) {
        if (item.effectiveStationId === station.id) {
          initialSelected.add(item.id)
        }
      }
    }
    setSelectedIds(initialSelected)
    setExpandedCategoryIds(initialExpanded)
    setInitialized(true)
  }, [tree, station.id, initialized, isFetching])

  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [])

  const filteredTree = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return tree
    return tree
      .map((cat) => {
        const catMatches = cat.name.toLowerCase().includes(q)
        if (catMatches) return cat
        const matchingItems = cat.items.filter((item) => item.name.toLowerCase().includes(q))
        if (matchingItems.length === 0) return null
        return { ...cat, items: matchingItems }
      })
      .filter((cat): cat is NonNullable<typeof cat> => cat !== null)
  }, [tree, searchQuery])

  const toggleExpand = (catId: number) => {
    setExpandedCategoryIds((prev) => {
      const next = new Set(prev)
      if (next.has(catId)) next.delete(catId)
      else next.add(catId)
      return next
    })
  }

  const toggleCategory = (itemIds: number[], allChecked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allChecked) {
        for (const id of itemIds) next.delete(id)
      } else {
        for (const id of itemIds) next.add(id)
      }
      return next
    })
  }

  const toggleItem = (itemId: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }

  const handleSave = async () => {
    try {
      await assignMutation.mutateAsync({
        stationId: station.id,
        menuItemIds: Array.from(selectedIds),
      })
      toast.success(`Đã cập nhật danh sách món cho trạm "${station.name}".`)
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="assign-menu-title"
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault()
        if (!assignMutation.isPending) onClose()
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-2xl overflow-hidden rounded-2xl border border-border bg-card p-0 text-left text-text shadow-xl backdrop:bg-primary/40 flex flex-col"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b border-border p-5 shrink-0">
        <div>
          <h2 id="assign-menu-title" className="text-lg font-bold text-primary flex items-center gap-2">
            <UtensilsCrossed className="w-5 h-5 text-accent" />
            Gán món cho trạm "{station.name}"
          </h2>
          <p className="mt-1 text-xs text-muted">
            Tích vào nhóm danh mục để chọn toàn bộ món trong nhóm, hoặc mở rộng để tích riêng từng món.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Đóng"
          onClick={onClose}
          disabled={assignMutation.isPending}
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      {/* Search */}
      <div className="px-5 py-3 border-b border-border bg-surface/30 shrink-0">
        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên danh mục hoặc tên món..."
            className="pl-9"
          />
        </div>
      </div>

      {/* Tree Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-2.5 min-h-[260px]">
        {isLoading || (isFetching && !initialized) ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-muted-bg/40 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <div className="text-center py-8 text-sm text-status-cancelled space-y-2">
            <p>Không thể tải danh sách món.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              Thử lại
            </Button>
          </div>
        ) : filteredTree.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted">
            Không tìm thấy danh mục hoặc món nào phù hợp.
          </div>
        ) : (
          filteredTree.map((cat) => {
            const catItemIds = cat.items.map((i) => i.id)
            const checkedCount = catItemIds.filter((id) => selectedIds.has(id)).length
            const allChecked = catItemIds.length > 0 && checkedCount === catItemIds.length
            const someChecked = checkedCount > 0 && checkedCount < catItemIds.length
            const isExpanded = searchQuery.trim().length > 0 || expandedCategoryIds.has(cat.id)

            return (
              <div
                key={cat.id}
                className="rounded-xl border border-border bg-card overflow-hidden"
              >
                {/* Parent Category Row */}
                <div className="flex items-center gap-2 px-3 py-2.5 bg-surface/50 hover:bg-surface/80 transition-colors">
                  <button
                    type="button"
                    onClick={() => toggleExpand(cat.id)}
                    className="p-1 rounded hover:bg-border/40 text-muted cursor-pointer"
                    aria-label={isExpanded ? 'Thu gọn danh mục' : 'Mở rộng danh mục'}
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleCategory(catItemIds, allChecked)}
                    className="flex-1 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          allChecked || someChecked
                            ? 'bg-primary border-primary text-white'
                            : 'border-border bg-card'
                        }`}
                      >
                        {allChecked ? (
                          <Check className="w-3 h-3" />
                        ) : someChecked ? (
                          <Minus className="w-3 h-3" />
                        ) : null}
                      </span>
                      <span className="font-bold text-sm text-primary truncate">
                        {cat.name}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-muted shrink-0">
                      {checkedCount}/{catItemIds.length} món
                    </span>
                  </button>
                </div>

                {/* Child MenuItems */}
                {isExpanded && cat.items.length > 0 && (
                  <div className="divide-y divide-border/50 border-t border-border/60 pl-9 pr-3">
                    {cat.items.map((item) => {
                      const checked = selectedIds.has(item.id)
                      const inOtherStation =
                        item.effectiveStationId != null &&
                        item.effectiveStationId !== station.id &&
                        item.effectiveStationName
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleItem(item.id)}
                          className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-surface/30 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                checked
                                  ? 'bg-accent border-accent text-white'
                                  : 'border-border bg-card'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <span className="text-sm text-text truncate">{item.name}</span>
                          </div>
                          {inOtherStation && (
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted-bg text-muted shrink-0">
                              Đang ở: {item.effectiveStationName}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4 bg-surface/30 shrink-0">
        <span className="text-xs font-semibold text-muted">
          Đã chọn <strong className="text-primary">{selectedIds.size}</strong> món cho trạm này
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={assignMutation.isPending}
          >
            Hủy
          </Button>
          <Button
            type="button"
            onClick={() => void handleSave()}
            disabled={assignMutation.isPending || isLoading}
          >
            {assignMutation.isPending ? 'Đang lưu...' : 'Lưu phân công'}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
