import { useEffect, useState, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { scrollPageToTop } from '@/shared/utils/pagination'
import {
  Boxes,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Filter,
  Edit2,
  Power,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  FileCheck,
  FileSpreadsheet,
  Upload,
  ChefHat,
} from 'lucide-react'
import { toast } from 'sonner'

import { ingredientApi } from '@/features/inventory/api/ingredientApi'
import type {
  IngredientResponse,
  IngredientType,
  StockStatus,
} from '@/features/inventory/types/ingredient.types'
import { IngredientFormModal } from '@/features/inventory/components/IngredientFormModal'
import { PreparationRecipeModal } from '@/features/inventory/components/PreparationRecipeModal'
import { ImportIngredientsModal } from '@/features/inventory/components/ImportIngredientsModal'
import { DeactivateIngredientModal } from '@/features/inventory/components/DeactivateIngredientModal'
import { useAuthStore } from '@/app/store/authStore'
import { Button } from '@/shared/components/ui/button'
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog'
import { Input } from '@/shared/components/ui/input'
import { Badge } from '@/shared/components/ui/badge'
import { getApiErrorMessage } from '@/shared/lib/axios'

const PAGE_SIZE = 12

export function IngredientsPage() {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()

  // State
  const [page, setPage] = useState(0)
  const [typeFilter, setTypeFilter] = useState<'ALL' | IngredientType>('ALL')
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')
  const [stockStatusFilter, setStockStatusFilter] = useState<'ALL' | StockStatus>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim())
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchQuery])

  // Modals & Excel state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [recipePreparation, setRecipePreparation] = useState<IngredientResponse | null>(null)
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false)
  const [isExportingExcel, setIsExportingExcel] = useState(false)
  const [editingIngredient, setEditingIngredient] = useState<IngredientResponse | null>(null)
  const [deactivatingIngredient, setDeactivatingIngredient] = useState<IngredientResponse | null>(null)
  const [activatingIngredient, setActivatingIngredient] = useState<IngredientResponse | null>(null)
  const [isActivating, setIsActivating] = useState(false)

  // API Query
  const isOwner = user?.role === 'OWNER'
  const isInventoryStaff = user?.role === 'INVENTORY_STAFF'
  const canModify = isOwner || isInventoryStaff

  const activeParam =
    activeFilter === 'ACTIVE' ? true : activeFilter === 'INACTIVE' ? false : undefined
  const typeParam = typeFilter === 'ALL' ? undefined : typeFilter

  const hasStockFilter = stockStatusFilter !== 'ALL'

  const {
    data: pageData,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: [
      'ingredients',
      {
        activeParam,
        typeParam,
        search: debouncedSearch || undefined,
        page: hasStockFilter ? 0 : page,
        size: hasStockFilter ? 500 : PAGE_SIZE,
      },
    ],
    queryFn: () =>
      ingredientApi.getIngredients({
        isActive: activeParam,
        ingredientType: typeParam,
        search: debouncedSearch || undefined,
        page: hasStockFilter ? 0 : page,
        size: hasStockFilter ? 500 : PAGE_SIZE,
        sort: 'name,asc',
      }),
  })

  // Filter content by stock status locally only when stockStatusFilter is active
  const filteredItems = useMemo(() => {
    if (!pageData?.content) return []
    if (!hasStockFilter) return pageData.content
    return pageData.content.filter((item) => item.stockStatus === stockStatusFilter)
  }, [pageData, hasStockFilter, stockStatusFilter])

  const totalPages = hasStockFilter
    ? Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE))
    : (pageData?.totalPages ?? 1)
  const currentPage = hasStockFilter
    ? Math.min(page, totalPages - 1)
    : (pageData?.page ?? page)
  const totalElements = hasStockFilter
    ? filteredItems.length
    : (pageData?.totalElements ?? 0)
  const displayedItems = useMemo(() => {
    if (!hasStockFilter) return filteredItems
    return filteredItems.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)
  }, [hasStockFilter, filteredItems, currentPage])

  // Aggregate stats across current page content
  const stats = useMemo(() => {
    const list = pageData?.content || []
    return {
      total: pageData?.totalElements || 0,
      active: list.filter((i) => i.isActive).length,
      low: list.filter((i) => i.stockStatus === 'LOW').length,
      out: list.filter((i) => i.stockStatus === 'OUT_OF_STOCK').length,
    }
  }, [pageData])

  const handleOpenCreate = () => {
    setEditingIngredient(null)
    setIsFormModalOpen(true)
  }

  const handleOpenEdit = (ingredient: IngredientResponse) => {
    setEditingIngredient(ingredient)
    setIsFormModalOpen(true)
  }

  const handleOpenDeactivate = (ingredient: IngredientResponse) => {
    setDeactivatingIngredient(ingredient)
  }

  const handleConfirmActivate = async () => {
    if (!activatingIngredient) return
    try {
      setIsActivating(true)
      await ingredientApi.activateIngredient(activatingIngredient.id)
      toast.success(`Đã kích hoạt lại nguyên vật liệu "${activatingIngredient.name}"`)
      setActivatingIngredient(null)
      handleMutationSuccess()
    } catch (err) {
      toast.error(getApiErrorMessage(err) || 'Không thể kích hoạt lại nguyên vật liệu')
    } finally {
      setIsActivating(false)
    }
  }

  const handleMutationSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['ingredients'] })
  }

  const handleDownloadTemplate = async () => {
    try {
      setIsDownloadingTemplate(true)
      const blob = await ingredientApi.downloadTemplate()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'ingredients_template.xlsx'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      toast.success('Đã tải file mẫu Excel nguyên vật liệu!')
    } catch (err) {
      toast.error('Lỗi khi tải file mẫu: ' + getApiErrorMessage(err))
    } finally {
      setIsDownloadingTemplate(false)
    }
  }

  const handleExportExcel = async () => {
    try {
      setIsExportingExcel(true)
      const blob = await ingredientApi.exportExcel()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `ingredients_export_${new Date().toISOString().split('T')[0]}.xlsx`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      toast.success('Đã xuất danh sách nguyên vật liệu ra file Excel!')
    } catch (err) {
      toast.error('Lỗi khi xuất file Excel: ' + getApiErrorMessage(err))
    } finally {
      setIsExportingExcel(false)
    }
  }

  const formatNumber = (num: number | null | undefined) => {
    if (num === null || num === undefined) return '—'
    return Number(num).toLocaleString('vi-VN', {
      maximumFractionDigits: 3,
    })
  }

  return (
    <div className="flex flex-col gap-6 text-left">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-surface text-primary shadow-xs">
              <Boxes className="w-6 h-6 text-accent" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-primary">
                Nguyên vật liệu & Tồn kho
              </h1>
              <p className="text-xs md:text-sm text-muted">
                Quản lý danh mục nguyên vật liệu, theo dõi mức tồn thực tế và xuất nhập file Excel.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            disabled={isDownloadingTemplate}
            onClick={handleDownloadTemplate}
            className="gap-1.5 text-xs font-semibold h-9"
          >
            <FileCheck className="h-3.5 w-3.5 text-accent" />
            {isDownloadingTemplate ? 'Đang tải...' : 'Tải file mẫu'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={isExportingExcel}
            onClick={handleExportExcel}
            className="gap-1.5 text-xs font-semibold h-9"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-primary" />
            {isExportingExcel ? 'Đang xuất...' : 'Xuất Excel'}
          </Button>

          {canModify && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsImportModalOpen(true)}
              className="gap-1.5 text-xs font-semibold h-9"
            >
              <Upload className="h-3.5 w-3.5 text-status-ready" />
              Nhập Excel
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-1.5 text-xs font-semibold h-9"
            title="Làm mới dữ liệu"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>

          {canModify && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenCreate}
              className="gap-1.5 text-xs font-semibold h-9 shadow-xs"
            >
              <Plus className="h-4 w-4" />
              Thêm nguyên vật liệu
            </Button>
          )}
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-card border border-border rounded-xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted">Tổng nguyên vật liệu</p>
            <p className="text-2xl font-black text-primary mt-1">{stats.total}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-surface flex items-center justify-center text-accent">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted">Đang hoạt động</p>
            <p className="text-2xl font-black text-status-ready mt-1">{stats.active}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-status-ready/15 flex items-center justify-center text-status-ready">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted">Sắp hết hàng (LOW)</p>
            <p className="text-2xl font-black text-status-pending mt-1">{stats.low}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-status-pending/15 flex items-center justify-center text-status-pending">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted">Hết hàng (OUT OF STOCK)</p>
            <p className="text-2xl font-black text-status-cancelled mt-1">{stats.out}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-status-cancelled/15 flex items-center justify-center text-status-cancelled">
            <XCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card border border-border rounded-xl p-4 shadow-xs flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Input
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setPage(0)
            }}
            placeholder="Tìm theo tên nguyên vật liệu, đơn vị tính..."
            leftIcon={<Search className="w-4 h-4 text-muted" />}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Type filter */}
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'ALL' | IngredientType)
              setPage(0)
            }}
            className="text-xs border border-border rounded-lg px-2.5 py-1.5 bg-background text-text focus:outline-none focus:border-accent"
          >
            <option value="ALL">Tất cả loại</option>
            <option value="RAW">Nguyên liệu thô</option>
            <option value="PREPARATION">Bán thành phẩm</option>
          </select>

          {/* Active status filter */}
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Filter className="w-3.5 h-3.5 text-accent" />
            <span>Trạng thái:</span>
          </div>
          <select
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')
              setPage(0)
            }}
            className="text-xs border border-border rounded-lg px-2.5 py-1.5 bg-background text-text focus:outline-none focus:border-accent"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang sử dụng</option>
            <option value="INACTIVE">Đã ngưng</option>
          </select>

          {/* Stock status filter */}
          <select
            value={stockStatusFilter}
            onChange={(e) => {
              setStockStatusFilter(e.target.value as 'ALL' | StockStatus)
              setPage(0)
            }}
            className="text-xs border border-border rounded-lg px-2.5 py-1.5 bg-background text-text focus:outline-none focus:border-accent"
          >
            <option value="ALL">Tất cả mức tồn</option>
            <option value="NORMAL">Bình thường (NORMAL)</option>
            <option value="LOW">Tồn thấp (LOW)</option>
            <option value="OUT_OF_STOCK">Hết hàng (OUT OF STOCK)</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-surface/60 border-b border-border text-xs uppercase text-primary font-semibold tracking-wider">
              <tr>
                <th className="py-3 px-4 w-16">STT</th>
                <th className="py-3 px-4">Tên</th>
                <th className="py-3 px-4 w-36">Loại</th>
                <th className="py-3 px-4 w-28">Đơn vị</th>
                <th className="py-3 px-4 w-36 text-right">Tồn hiện tại</th>
                <th className="py-3 px-4 w-36 text-right">Mức tối thiểu</th>
                <th className="py-3 px-4 w-36 text-center">Tình trạng tồn</th>
                <th className="py-3 px-4 w-32 text-center">Hoạt động</th>
                {canModify && <th className="py-3 px-4 w-32 text-left">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td colSpan={canModify ? 9 : 8} className="py-4 px-4">
                      <div className="h-4 bg-surface/70 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : displayedItems.length === 0 ? (
                <tr>
                  <td colSpan={canModify ? 9 : 8} className="py-12 text-center text-muted">
                    <Boxes className="w-10 h-10 mx-auto text-muted/60 mb-2" />
                    <p className="font-medium">Không tìm thấy nguyên vật liệu phù hợp</p>
                    <p className="text-xs text-muted/80 mt-1">
                      Thử điều chỉnh bộ lọc hoặc bấm "Thêm nguyên vật liệu" để bắt đầu.
                    </p>
                  </td>
                </tr>
              ) : (
                displayedItems.map((item, index) => {
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-surface/20 transition-colors"
                    >
                      {/* Row number across pages */}
                      <td className="py-3.5 px-4 font-mono text-xs text-muted">
                        {currentPage * PAGE_SIZE + index + 1}
                      </td>

                      {/* Name */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-text">{item.name}</div>
                      </td>

                      {/* Type */}
                      <td className="py-3.5 px-4">
                        {item.ingredientType === 'PREPARATION' ? (
                          <Badge variant="outline" className="border-accent text-accent bg-accent/10 text-xs">
                            Bán thành phẩm
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-border text-muted text-xs">
                            Nguyên liệu thô
                          </Badge>
                        )}
                      </td>

                      {/* Unit */}
                      <td className="py-3.5 px-4 font-medium text-text/80">
                        {item.unit}
                      </td>

                      {/* Current Stock */}
                      <td className="py-3.5 px-4 text-right">
                        <span
                          className={`font-mono font-bold text-base ${item.stockStatus === 'OUT_OF_STOCK'
                            ? 'text-status-cancelled'
                            : item.stockStatus === 'LOW'
                              ? 'text-status-pending'
                              : 'text-text'
                            }`}
                        >
                          {formatNumber(item.currentStock)}
                        </span>
                        <span className="text-xs text-muted ml-1">{item.unit}</span>
                      </td>

                      {/* Minimum Stock */}
                      <td className="py-3.5 px-4 text-right font-mono text-muted">
                        {formatNumber(item.minimumStock)}
                        {item.minimumStock !== null && (
                          <span className="text-xs text-muted ml-1">{item.unit}</span>
                        )}
                      </td>

                      {/* Stock Status */}
                      <td className="py-3.5 px-4 text-center">
                        {item.stockStatus === 'NORMAL' && (
                          <Badge variant="outline" className="border-status-ready text-status-ready bg-status-ready/10">
                            Bình thường
                          </Badge>
                        )}
                        {item.stockStatus === 'LOW' && (
                          <Badge variant="outline" className="border-status-pending text-status-pending bg-status-pending/10">
                            Tồn thấp
                          </Badge>
                        )}
                        {item.stockStatus === 'OUT_OF_STOCK' && (
                          <Badge variant="outline" className="border-status-cancelled text-status-cancelled bg-status-cancelled/10">
                            Hết hàng
                          </Badge>
                        )}
                      </td>

                      {/* Active Status */}
                      <td className="py-3.5 px-4 text-center">
                        {item.isActive ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-status-ready">
                            <span className="w-1.5 h-1.5 rounded-full bg-status-ready" />
                            Đang dùng
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                            <span className="w-1.5 h-1.5 rounded-full bg-muted" />
                            Đã ngưng
                          </span>
                        )}
                      </td>

                      {/* Action buttons */}
                      {canModify && (
                        <td className="py-3.5 px-4 text-left">
                          <div className="flex items-center justify-start gap-1">
                            {(isOwner || item.ingredientType !== 'PREPARATION') && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenEdit(item)}
                                className="text-accent hover:bg-surface/50 p-1.5 h-auto"
                                title="Sửa thông tin"
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                            )}

                            {/* Toggle active / inactive button: Only for OWNER */}
                            {isOwner && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  item.isActive
                                    ? handleOpenDeactivate(item)
                                    : setActivatingIngredient(item)
                                }
                                className={`p-1.5 h-auto hover:bg-surface/50 ${item.isActive ? 'text-status-completed' : 'text-muted'
                                  }`}
                                title={
                                  item.isActive
                                    ? 'Ngưng sử dụng nguyên vật liệu'
                                    : 'Kích hoạt lại nguyên vật liệu'
                                }
                              >
                                <Power className="w-4 h-4" />
                              </Button>
                            )}

                            {isOwner && item.ingredientType === 'PREPARATION' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setRecipePreparation(item)}
                                className="text-primary hover:bg-surface/50 p-1.5 h-auto"
                                title="Cấu hình công thức chế biến"
                                aria-label="Cấu hình công thức chế biến"
                              >
                                <ChefHat className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination bar */}
        {pageData && totalPages > 1 && (
          <div className="p-3.5 border-t border-border flex items-center justify-between text-xs text-muted">
            <div>
              Hiển thị trang {currentPage + 1} / {totalPages} (Tổng{' '}
              {totalElements} nguyên vật liệu)
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPage((prev) => Math.max(0, prev - 1))
                  scrollPageToTop()
                }}
                disabled={currentPage === 0}
                className="h-8 px-2"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Trước</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPage((prev) => Math.min(totalPages - 1, prev + 1))
                  scrollPageToTop()
                }}
                disabled={currentPage >= totalPages - 1}
                className="h-8 px-2"
              >
                <span>Sau</span>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {canModify && isImportModalOpen && (
        <ImportIngredientsModal
          onClose={() => setIsImportModalOpen(false)}
          onSuccess={handleMutationSuccess}
        />
      )}

      <IngredientFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        initialData={editingIngredient}
        onSuccess={handleMutationSuccess}
      />

      <PreparationRecipeModal
        isOpen={Boolean(recipePreparation)}
        onClose={() => setRecipePreparation(null)}
        preparation={recipePreparation}
      />

      <DeactivateIngredientModal
        isOpen={Boolean(deactivatingIngredient)}
        onClose={() => setDeactivatingIngredient(null)}
        ingredient={deactivatingIngredient}
        onSuccess={handleMutationSuccess}
      />

      <ConfirmDialog
        isOpen={Boolean(activatingIngredient)}
        onClose={() => setActivatingIngredient(null)}
        onConfirm={handleConfirmActivate}
        isLoading={isActivating}
        title="Kích hoạt lại nguyên vật liệu"
        description={
          activatingIngredient
            ? `Bạn có chắc muốn kích hoạt lại nguyên vật liệu "${activatingIngredient.name}" để tiếp tục nhập kho và sử dụng trong công thức?`
            : ''
        }
        confirmText="Kích hoạt lại"
      />
    </div>
  )
}

export default IngredientsPage
