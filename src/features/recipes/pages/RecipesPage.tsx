import { useEffect, useState, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/app/store/authStore'
import { useKdsSettingsStore } from '@/features/kitchen/store/kdsSettingsStore'
import { recipeApi } from '@/features/recipes/api/recipeApi'
import type { RecipeMenuItem } from '@/features/recipes/types/recipe.types'
import { RecipeEditorDrawer } from '@/features/recipes/components/RecipeEditorDrawer'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Badge } from '@/shared/components/ui/badge'
import { fetchAllPages, scrollPageToTop } from '@/shared/utils/pagination'
import {
  Search,
  Filter,
  RefreshCw,
  UtensilsCrossed,
  Layers,
  ChefHat,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Eye,
  SlidersHorizontal,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

const PAGE_SIZE = 30

export function RecipesPage() {
  const { user } = useAuthStore()
  const location = useLocation()
  const isKitchenMode = location.pathname.startsWith('/kitchen')
  const selectedStationIds = useKdsSettingsStore((s) => s.selectedStationIds)
  const canManage = user?.role === 'OWNER' || user?.role === 'KITCHEN_STAFF'

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL')
  const [page, setPage] = useState(0)

  // Drawer state
  const [activeMenuItem, setActiveMenuItem] = useState<RecipeMenuItem | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  // Fetch all Menu Items across pages
  const {
    data: menuData,
    isLoading: isLoadingMenu,
    isRefetching,
    refetch: refetchMenuItems,
  } = useQuery({
    queryKey: ['recipes', 'menu-items'],
    queryFn: () => fetchAllPages((p) => recipeApi.getMenuItems({ page: p, size: 100 })),
  })

  // Fetch Categories
  const { data: categoryData, refetch: refetchCategories } = useQuery({
    queryKey: ['recipes', 'categories'],
    queryFn: () => recipeApi.getCategories(),
  })

  const categories = categoryData?.content || []
  const menuItems = useMemo(() => menuData?.content || [], [menuData])

  // Filter menu items locally
  const filteredMenuItems = useMemo(() => {
    return menuItems.filter((item) => {
      // KDS Station filter (only when opened inside /kitchen/recipes)
      if (isKitchenMode && selectedStationIds.length > 0) {
        if (item.effectiveStationId == null || !selectedStationIds.includes(item.effectiveStationId)) {
          return false
        }
      }

      // Search
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim()
        if (!item.name.toLowerCase().includes(query)) return false
      }

      // Category
      if (selectedCategory !== 'ALL') {
        const catId = Number(selectedCategory)
        if (item.category?.id !== catId) return false
      }

      // Status
      if (selectedStatus !== 'ALL') {
        if (item.status !== selectedStatus) return false
      }

      return true
    })
  }, [menuItems, isKitchenMode, selectedStationIds, searchQuery, selectedCategory, selectedStatus])

  useEffect(() => {
    setPage(0)
  }, [selectedStationIds, searchQuery, selectedCategory, selectedStatus])

  const totalPages = Math.max(1, Math.ceil(filteredMenuItems.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages - 1)
  const paginatedMenuItems = useMemo(() => {
    const start = currentPage * PAGE_SIZE
    return filteredMenuItems.slice(start, start + PAGE_SIZE)
  }, [filteredMenuItems, currentPage])

  const handleOpenDrawer = (item: RecipeMenuItem) => {
    setActiveMenuItem(item)
    setIsDrawerOpen(true)
  }

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false)
  }

  // Stats
  const totalCount = menuItems.length
  const availableCount = menuItems.filter((m) => m.status === 'AVAILABLE').length
  const sellableCount = menuItems.filter((m) => m.availability?.sellable).length

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-text">
              Quản lý Công thức Món (BOM)
            </h1>
            <Badge
              variant="outline"
              className={
                canManage
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-surface text-muted-foreground border-border'
              }
            >
              {canManage ? (
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  Quyền Quản lý ({user?.role === 'OWNER' ? 'OWNER' : 'KITCHEN'})
                </span>
              ) : (
                <span className="flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  Chỉ đọc ({user?.role})
                </span>
              )}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Thiết lập định lượng nguyên vật liệu tiêu hao cho từng món để tự động tính toán tồn kho và khấu trừ khi bán hàng.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void Promise.all([refetchMenuItems(), refetchCategories()])}
            disabled={isRefetching}
            className="text-xs flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
        </div>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border p-4 rounded-xl flex items-center gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-accent/15 border border-accent/20 flex items-center justify-center text-accent">
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground font-medium">Tổng món trong thực đơn</div>
            <div className="text-xl font-bold text-text">{totalCount}</div>
          </div>
        </div>

        <div className="bg-card border border-border p-4 rounded-xl flex items-center gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground font-medium">Đang mở bán</div>
            <div className="text-xl font-bold text-text">{availableCount}</div>
          </div>
        </div>

        <div className="bg-card border border-border p-4 rounded-xl flex items-center gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-400">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground font-medium">Đủ nguyên vật liệu phục vụ</div>
            <div className="text-xl font-bold text-text">{sellableCount}</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card border border-border p-4 rounded-xl space-y-3 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          {/* Search box */}
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Tìm kiếm món theo tên hoặc mô tả..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>

          {/* Category dropdown */}
          <div className="sm:col-span-3">
            <div className="relative">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full h-9 px-3 rounded-md border border-input bg-card text-xs text-text focus:outline-none focus:ring-2 focus:ring-accent"
              >
                <option value="ALL">-- Tất cả danh mục --</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Status dropdown */}
          <div className="sm:col-span-3">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full h-9 px-3 rounded-md border border-input bg-card text-xs text-text focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="ALL">-- Tất cả trạng thái --</option>
              <option value="AVAILABLE">Đang phục vụ (AVAILABLE)</option>
              <option value="TEMPORARILY_UNAVAILABLE">Tạm ngưng (UNAVAILABLE)</option>
              <option value="DISCONTINUED">Ngừng bán (DISCONTINUED)</option>
            </select>
          </div>
        </div>

        {/* Applied filters summary */}
        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/50">
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-accent" />
            <span>
              Hiển thị <strong>{filteredMenuItems.length}</strong> / {totalCount} món
            </span>
          </div>
          {(searchQuery || selectedCategory !== 'ALL' || selectedStatus !== 'ALL') && (
            <button
              onClick={() => {
                setSearchQuery('')
                setSelectedCategory('ALL')
                setSelectedStatus('ALL')
              }}
              className="text-accent hover:underline text-xs"
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      </div>

      {/* Menu Items Table */}
      <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-xs">
            <thead className="bg-surface/50 border-b border-border text-muted-foreground font-medium">
              <tr>
                <th className="px-4 py-3 text-left w-16">ID</th>
                <th className="px-4 py-3 text-left">Món</th>
                <th className="px-4 py-3 text-left">Danh mục</th>
                <th className="px-4 py-3 text-right">Giá bán</th>
                <th className="px-4 py-3 text-center">Trạng thái bán</th>
                <th className="px-4 py-3 text-center">Khả năng phục vụ</th>
                <th className="px-4 py-3 text-right">Định lượng (BOM)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoadingMenu ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-accent" />
                      <span>Đang tải danh sách món...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredMenuItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <UtensilsCrossed className="w-8 h-8 text-muted-foreground/40" />
                      <span className="font-medium text-sm">Không tìm thấy món nào phù hợp</span>
                      <span className="text-xs">Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc danh mục.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedMenuItems.map((item) => {
                  const isAvailable = item.status === 'AVAILABLE'
                  const isTempUnavailable = item.status === 'TEMPORARILY_UNAVAILABLE'
                  const isDiscontinued = item.status === 'DISCONTINUED'

                  const sellable = item.availability?.sellable ?? false
                  const maxPossible = item.availability?.maxPossibleQuantity
                  const reason = item.availability?.reason || ''
                  const isNoBom = !sellable && (reason.includes('BOM') || maxPossible === null)

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-surface/40 transition-colors group cursor-pointer"
                      onClick={() => handleOpenDrawer(item)}
                    >
                      {/* ID */}
                      <td className="px-4 py-3 text-muted-foreground font-mono">
                        #{item.id}
                      </td>

                      {/* Name & Desc */}
                      <td className="px-4 py-3">
                        <div className="font-semibold text-text text-sm group-hover:text-accent transition-colors">
                          {item.name}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3">
                        {item.category?.name ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] bg-surface border border-border text-text">
                            {item.category.name}
                          </span>
                        ) : (
                          <span className="text-muted-foreground italic">—</span>
                        )}
                      </td>

                      {/* Price */}
                      <td className="px-4 py-3 text-right font-medium text-text">
                        {new Intl.NumberFormat('vi-VN', {
                          style: 'currency',
                          currency: 'VND',
                        }).format(item.price)}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3 text-center">
                        {isAvailable && (
                          <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-[10px]">
                            Đang bán
                          </Badge>
                        )}
                        {isTempUnavailable && (
                          <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 text-[10px]">
                            Tạm ngưng
                          </Badge>
                        )}
                        {isDiscontinued && (
                          <Badge className="bg-slate-500/10 text-slate-700 dark:text-slate-400 border border-slate-500/20 text-[10px]">
                            Ngừng bán
                          </Badge>
                        )}
                      </td>

                      {/* Availability based on stock */}
                      <td className="px-4 py-3 text-center">
                        {isNoBom ? (
                          <div
                            className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 text-xs font-medium cursor-pointer hover:underline"
                            title={reason || 'Món chưa được thiết lập định lượng nguyên vật liệu (BOM)'}
                            onClick={(e) => {
                              e.stopPropagation()
                              handleOpenDrawer(item)
                            }}
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Chưa có BOM</span>
                          </div>
                        ) : sellable ? (
                          <div className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {maxPossible != null ? `Tối đa ${maxPossible} suất` : 'Sẵn sàng'}
                            </span>
                          </div>
                        ) : (
                          <div
                            className="inline-flex items-center gap-1 text-rose-500 text-xs font-medium"
                            title={reason || 'Hết nguyên vật liệu tồn kho'}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>
                              {maxPossible != null && maxPossible === 0
                                ? 'Hết nguyên vật liệu (0 suất)'
                                : maxPossible != null && maxPossible > 0
                                  ? `Kho còn ${maxPossible} suất (Tạm ngưng)`
                                  : 'Hết nguyên vật liệu'}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Action */}
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm"
                          variant={canManage ? 'primary' : 'outline'}
                          onClick={() => handleOpenDrawer(item)}
                          className={
                            canManage
                              ? 'h-8 px-3 text-xs bg-accent hover:bg-accent-hover text-white flex items-center gap-1.5'
                              : 'h-8 px-3 text-xs flex items-center gap-1.5'
                          }
                        >
                          {canManage ? (
                            <>
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              <span>Định lượng</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5 text-accent" />
                              <span>Xem công thức</span>
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/30 px-4 py-3 text-xs text-muted-foreground">
            <span>
              Trang <strong className="text-text">{currentPage + 1}</strong> / {totalPages} ({filteredMenuItems.length} món)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs"
                disabled={currentPage <= 0}
                onClick={() => {
                  setPage((p) => Math.max(0, p - 1))
                  scrollPageToTop()
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-1" />
                Trước
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs"
                disabled={currentPage >= totalPages - 1}
                onClick={() => {
                  setPage((p) => Math.min(totalPages - 1, p + 1))
                  scrollPageToTop()
                }}
              >
                Sau
                <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Recipe Editor Drawer */}
      <RecipeEditorDrawer
        menuItem={activeMenuItem}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        onRecipeUpdated={() => {
          refetchMenuItems()
        }}
      />
    </div>
  )
}
