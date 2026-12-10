import { useState, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Search, Filter } from 'lucide-react'

import { kitchenApi } from '@/features/kitchen/api/kitchenApi'
import type {
  MenuItemReadItem,
  MenuItemAvailabilityStatus,
} from '@/features/kitchen/types/kitchen.types'
import type { PageResponse } from '@/shared/types/api.types'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { fetchAllPages } from '@/shared/utils/pagination'
import { MenuAvailabilityCard } from '@/features/kitchen/components/MenuAvailabilityCard'
import {
  MenuStatusConfirmModal,
  type InFlightMenuSummary,
} from '@/features/kitchen/components/MenuStatusConfirmModal'
import { useKdsSettingsStore } from '@/features/kitchen/store/kdsSettingsStore'
import { Input } from '@/shared/components/ui/input'

export function KitchenMenuAvailabilityPage() {
  const queryClient = useQueryClient()
  const selectedStationIds = useKdsSettingsStore((s) => s.selectedStationIds)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL')

  // Modal State
  const [modalState, setModalState] = useState<{
    isOpen: boolean
    item: MenuItemReadItem | null
    targetStatus: MenuItemAvailabilityStatus
  }>({
    isOpen: false,
    item: null,
    targetStatus: 'AVAILABLE',
  })
  const [isUpdating, setIsUpdating] = useState(false)

  // Fetch Menu Items
  const {
    data: menuData,
    isLoading: isLoadingMenu,
  } = useQuery({
    queryKey: ['kitchen', 'menu-items'],
    queryFn: () => fetchAllPages((page) => kitchenApi.getMenuItems(undefined, page, 100)),
  })

  // Fetch active kitchen orders to warn about in-flight portions when pausing a dish
  const { data: kitchenOrders = [] } = useQuery({
    queryKey: ['kitchen', 'orders', 'availability-check'],
    queryFn: () => kitchenApi.getKitchenOrders(),
    staleTime: 10000,
  })

  const modalInFlightSummary = useMemo<InFlightMenuSummary | null>(() => {
    if (!modalState.isOpen || !modalState.item || modalState.targetStatus !== 'TEMPORARILY_UNAVAILABLE') {
      return null
    }
    const targetId = modalState.item.id
    const qtyByTable = new Map<string, number>()
    let totalPortions = 0

    kitchenOrders.forEach((order) => {
      order.items.forEach((oi) => {
        if (oi.menuItemId === targetId && (oi.status === 'PENDING' || oi.status === 'COOKING')) {
          totalPortions += oi.quantity
          const label = order.tableCode ? `Bàn ${order.tableCode}` : `Bàn #${order.tableId}`
          qtyByTable.set(label, (qtyByTable.get(label) ?? 0) + oi.quantity)
        }
      })
    })

    if (totalPortions === 0) return null
    return {
      totalPortions,
      tables: Array.from(qtyByTable.entries()).map(([tableLabel, quantity]) => ({
        tableLabel,
        quantity,
      })),
    }
  }, [modalState.isOpen, modalState.item, modalState.targetStatus, kitchenOrders])
  // Fetch Categories for Filter
  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => kitchenApi.getCategories(),
  })

  const menuItems = useMemo(() => {
    return menuData?.content || []
  }, [menuData])

  const categories = useMemo(() => {
    return categoriesData?.content || []
  }, [categoriesData])

  // KPI Counts
  const kpiCounts = useMemo(() => {
    const total = menuItems.length
    const available = menuItems.filter((i) => i.status === 'AVAILABLE').length
    const tempUnavailable = menuItems.filter(
      (i) => i.status === 'TEMPORARILY_UNAVAILABLE'
    ).length
    const discontinued = menuItems.filter(
      (i) => i.status === 'DISCONTINUED'
    ).length
    return { total, available, tempUnavailable, discontinued }
  }, [menuItems])

  // Filtered Menu Items
  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      // KDS Station filter
      if (selectedStationIds.length > 0) {
        if (item.effectiveStationId == null || !selectedStationIds.includes(item.effectiveStationId)) {
          return false
        }
      }

      // Category filter
      if (selectedCategory !== 'ALL') {
        const catId = Number(selectedCategory)
        if (item.category?.id !== catId) return false
      }

      // Status filter
      if (selectedStatus !== 'ALL') {
        if (item.status !== selectedStatus) return false
      }

      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase()
        const matchName = item.name.toLowerCase().includes(query)
        const matchCat = item.category?.name?.toLowerCase().includes(query)
        if (!matchName && !matchCat) return false
      }

      return true
    })
  }, [menuItems, selectedStationIds, selectedCategory, selectedStatus, searchQuery])

  // Open modal on toggle button click
  const handleToggleClick = (item: MenuItemReadItem) => {
    const nextStatus: MenuItemAvailabilityStatus =
      item.status === 'AVAILABLE' ? 'TEMPORARILY_UNAVAILABLE' : 'AVAILABLE'

    setModalState({
      isOpen: true,
      item,
      targetStatus: nextStatus,
    })
  }

  // Execute status update with instant Optimistic Update
  const handleConfirmStatusChange = async () => {
    if (!modalState.item) return

    const targetItem = modalState.item
    const targetStatus = modalState.targetStatus

    // Close modal immediately for instant UI feedback
    setModalState({ isOpen: false, item: null, targetStatus: 'AVAILABLE' })

    // Optimistically update React Query cache immediately
    queryClient.setQueryData(
      ['kitchen', 'menu-items'],
      (oldData: PageResponse<MenuItemReadItem> | undefined) => {
        if (!oldData) return oldData
        return {
          ...oldData,
          content: oldData.content.map((item) =>
            item.id === targetItem.id ? { ...item, status: targetStatus } : item
          ),
        }
      }
    )

    setIsUpdating(true)
    try {
      await kitchenApi.updateMenuStatus(targetItem.id, targetStatus)
      toast.success(
        targetStatus === 'AVAILABLE'
          ? `Đã mở bán lại món "${targetItem.name}"!`
          : `Đã tạm ngưng món "${targetItem.name}"!`
      )
    } catch (err) {
      // Rollback cache on error
      queryClient.setQueryData(
        ['kitchen', 'menu-items'],
        (oldData: PageResponse<MenuItemReadItem> | undefined) => {
          if (!oldData) return oldData
          return {
            ...oldData,
            content: oldData.content.map((item) =>
              item.id === targetItem.id
                ? { ...item, status: targetItem.status }
                : item
            ),
          }
        }
      )
      const msg = getApiErrorMessage(err)
      toast.error(msg)
    } finally {
      setIsUpdating(false)
    }
  }

  const statusTabs = [
    { label: 'Tất cả món', value: 'ALL', count: kpiCounts.total },
    {
      label: 'Đang phục vụ',
      value: 'AVAILABLE',
      count: kpiCounts.available,
    },
    {
      label: 'Tạm ngưng',
      value: 'TEMPORARILY_UNAVAILABLE',
      count: kpiCounts.tempUnavailable,
    },
    {
      label: 'Ngừng kinh doanh',
      value: 'DISCONTINUED',
      count: kpiCounts.discontinued,
    },
  ]

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-5">
      {/* Tầng 1: Top Header */}
      <div className="pb-3 border-b border-border">
        <h1 className="text-xl sm:text-2xl font-bold text-text tracking-tight">
          Trạng thái món
        </h1>
        <p className="text-xs text-muted mt-0.5">
          Bật / tắt nhanh khả năng đặt món tại bếp khi hết nguyên vật liệu đột xuất hoặc mở bán lại
        </p>
      </div>

      {/* Tầng 2: Search and Filters Toolbar */}
      <div className="bg-card border border-border rounded-lg p-4 flex flex-col gap-3.5">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-border">
          {statusTabs.map((tab) => {
            const isActive = selectedStatus === tab.value
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setSelectedStatus(tab.value)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-2 cursor-pointer border ${isActive
                  ? 'bg-primary text-white border-primary'
                  : 'bg-card text-muted border-border hover:bg-muted-bg hover:text-text'
                  }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${isActive ? 'text-white/80' : 'text-muted'
                    }`}
                >
                  ({tab.count})
                </span>
              </button>
            )
          })}
        </div>

        {/* Search & Category Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-8 relative">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              placeholder="Tìm kiếm theo tên món..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-xs h-10"
            />
          </div>

          <div className="sm:col-span-4 flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted shrink-0" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full text-xs h-10 px-3 rounded-md border border-border bg-card text-text focus:outline-none focus:border-accent"
            >
              <option value="ALL">Tất cả danh mục món</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tầng 3: Menu Items Grid */}
      {isLoadingMenu ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="bg-card border border-border rounded-lg h-64 animate-pulse"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-lg p-12 text-center flex flex-col items-center justify-center">
          <h3 className="text-sm font-semibold text-text mb-1">
            Không tìm thấy món nào
          </h3>
          <p className="text-xs text-muted max-w-sm">
            Không có món nào phù hợp với bộ lọc hiện tại. Thử thay đổi từ khóa hoặc đặt lại bộ lọc.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredItems.map((item) => (
            <MenuAvailabilityCard
              key={item.id}
              item={item}
              onToggleClick={handleToggleClick}
            />
          ))}
        </div>
      )}

      {/* Confirmation Modal */}
      <MenuStatusConfirmModal
        isOpen={modalState.isOpen}
        onClose={() =>
          setModalState((prev) => ({ ...prev, isOpen: false, item: null }))
        }
        onConfirm={handleConfirmStatusChange}
        item={modalState.item}
        targetStatus={modalState.targetStatus}
        inFlightSummary={modalInFlightSummary}
        isLoading={isUpdating}
      />
    </div>
  )
}
export default KitchenMenuAvailabilityPage
