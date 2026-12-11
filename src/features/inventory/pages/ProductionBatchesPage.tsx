import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Flame,
  Plus,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Filter,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { toast } from 'sonner'

import { productionBatchApi } from '@/features/inventory/api/productionBatchApi'
import { ingredientApi } from '@/features/inventory/api/ingredientApi'
import type {
  ProductionBatchResponse,
  ProductionBatchStatus,
} from '@/features/inventory/types/productionBatch.types'
import { CreateProductionBatchModal } from '@/features/inventory/components/CreateProductionBatchModal'
import { CompleteBatchModal } from '@/features/inventory/components/CompleteBatchModal'
import { useAuthStore } from '@/app/store/authStore'
import { Button } from '@/shared/components/ui/button'
import { Badge } from '@/shared/components/ui/badge'
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { scrollPageToTop } from '@/shared/utils/pagination'

const PAGE_SIZE = 12

export function ProductionBatchesPage() {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const canExecute = user?.role === 'OWNER' || user?.role === 'KITCHEN_STAFF'

  const [page, setPage] = useState(0)
  const [statusFilter, setStatusFilter] = useState<'ALL' | ProductionBatchStatus>('ALL')
  const [prepFilter, setPrepFilter] = useState<string>('')

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [completingBatch, setCompletingBatch] = useState<ProductionBatchResponse | null>(null)
  const [cancellingBatch, setCancellingBatch] = useState<ProductionBatchResponse | null>(null)
  const [isCancelling, setIsCancelling] = useState(false)

  const { data: prepsData } = useQuery({
    queryKey: ['preparations-filter'],
    queryFn: () =>
      ingredientApi.getIngredients({
        ingredientType: 'PREPARATION',
        size: 100,
        sort: 'name,asc',
      }),
  })

  const {
    data: pageData,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['production-batches', { statusFilter, prepFilter, page, size: PAGE_SIZE }],
    queryFn: () =>
      productionBatchApi.getBatches({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        preparationId: prepFilter ? Number(prepFilter) : undefined,
        page,
        size: PAGE_SIZE,
        sort: 'createdAt,desc',
      }),
  })

  const handleConfirmCancel = async () => {
    if (!cancellingBatch) return
    try {
      setIsCancelling(true)
      await productionBatchApi.cancelBatch(cancellingBatch.id)
      toast.success(`Đã hủy phiếu chế biến ${cancellingBatch.batchCode}`)
      setCancellingBatch(null)
      queryClient.invalidateQueries({ queryKey: ['production-batches'] })
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setIsCancelling(false)
    }
  }

  const formatNumber = (num: number | null | undefined) => {
    if (num === null || num === undefined) return '—'
    return Number(num).toLocaleString('vi-VN', { maximumFractionDigits: 3 })
  }

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return '—'
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateStr))
  }

  const renderStatusBadge = (status: ProductionBatchStatus) => {
    switch (status) {
      case 'IN_PROGRESS':
        return (
          <Badge variant="outline" className="border-status-pending text-status-pending bg-status-pending/10">
            Đang chế biến
          </Badge>
        )
      case 'COMPLETED':
        return (
          <Badge variant="outline" className="border-status-ready text-status-ready bg-status-ready/10">
            Hoàn thành
          </Badge>
        )
      case 'CANCELLED':
        return (
          <Badge variant="outline" className="border-status-cancelled text-status-cancelled bg-status-cancelled/10">
            Đã hủy
          </Badge>
        )
    }
  }

  const batches = pageData?.content ?? []

  return (
    <div className="flex flex-col gap-6 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-surface text-primary shadow-xs">
            <Flame className="w-6 h-6 text-accent" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-primary">
              Phiếu chế biến bán thành phẩm
            </h1>
            <p className="text-xs md:text-sm text-muted">
              Ghi nhận quá trình sơ chế, chế biến số lượng lớn và tự động cập nhật tồn kho khi hoàn thành.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-1.5 text-xs font-semibold h-9"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>

          {canExecute && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsCreateOpen(true)}
              className="gap-1.5 text-xs font-semibold h-9 shadow-xs"
            >
              <Plus className="h-4 w-4" />
              Tạo phiếu chế biến
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card border border-border rounded-xl p-4 shadow-xs flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-text">
          <Filter className="w-4 h-4 text-accent" />
          <span>Bộ lọc:</span>
        </div>

        <select
          value={prepFilter}
          onChange={(e) => {
            setPrepFilter(e.target.value)
            setPage(0)
          }}
          className="text-xs border border-border rounded-lg px-2.5 py-1.5 bg-background text-text focus:outline-none focus:border-accent"
        >
          <option value="">Tất cả bán thành phẩm</option>
          {(prepsData?.content ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | ProductionBatchStatus)
            setPage(0)
          }}
          className="text-xs border border-border rounded-lg px-2.5 py-1.5 bg-background text-text focus:outline-none focus:border-accent"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="IN_PROGRESS">Đang chế biến</option>
          <option value="COMPLETED">Hoàn thành</option>
          <option value="CANCELLED">Đã hủy</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-surface/60 border-b border-border text-xs uppercase text-primary font-semibold tracking-wider">
              <tr>
                <th className="py-3 px-4">Mã phiếu</th>
                <th className="py-3 px-4">Bán thành phẩm</th>
                <th className="py-3 px-4">Nguyên liệu đầu vào</th>
                <th className="py-3 px-4 text-right">Dự kiến / Thực tế</th>
                <th className="py-3 px-4 text-center">Trạng thái</th>
                <th className="py-3 px-4">Thời gian</th>
                {canExecute && <th className="py-3 px-4 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td colSpan={canExecute ? 7 : 6} className="py-4 px-4">
                      <div className="h-4 bg-surface/70 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : batches.length === 0 ? (
                <tr>
                  <td colSpan={canExecute ? 7 : 6} className="py-12 text-center text-muted">
                    <Flame className="w-10 h-10 mx-auto text-muted/60 mb-2" />
                    <p className="font-medium">Chưa có phiếu chế biến nào</p>
                  </td>
                </tr>
              ) : (
                batches.map((batch) => (
                  <tr key={batch.id} className="hover:bg-surface/20 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-primary">
                      {batch.batchCode}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-text">{batch.preparationName}</div>
                      {batch.note && (
                        <div className="text-[11px] text-muted truncate max-w-[200px]">
                          {batch.note}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-text/90">
                      <div className="flex flex-col gap-0.5">
                        {batch.inputs.map((inp) => (
                          <span key={inp.id}>
                            • {inp.ingredientName}:{' '}
                            <strong className="font-mono">
                              {formatNumber(inp.actualQuantity)} {inp.unit}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs">
                      <div className="text-muted">
                        Dự kiến: {formatNumber(batch.expectedYield)} {batch.preparationUnit}
                      </div>
                      <div className="font-bold text-text text-sm">
                        Thực tế: {formatNumber(batch.actualYield)}{' '}
                        {batch.actualYield !== null ? batch.preparationUnit : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">{renderStatusBadge(batch.status)}</td>
                    <td className="py-3.5 px-4 text-xs text-muted">
                      <div>Tạo: {formatDateTime(batch.createdAt)}</div>
                      {batch.completedAt && <div>Xong: {formatDateTime(batch.completedAt)}</div>}
                    </td>
                    {canExecute && (
                      <td className="py-3.5 px-4 text-right">
                        {batch.status === 'IN_PROGRESS' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setCompletingBatch(batch)}
                              className="h-8 px-2.5 text-xs text-status-ready border-status-ready/40 hover:bg-status-ready/10 gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Hoàn thành
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setCancellingBatch(batch)}
                              className="h-8 px-2 text-xs text-status-cancelled hover:bg-status-cancelled/10"
                              title="Hủy phiếu"
                            >
                              <XCircle className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pageData && pageData.totalPages > 1 && (
          <div className="p-3.5 border-t border-border flex items-center justify-between text-xs text-muted">
            <div>
              Trang {pageData.page + 1} / {pageData.totalPages} (Tổng {pageData.totalElements} phiếu)
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPage((p) => Math.max(0, p - 1))
                  scrollPageToTop()
                }}
                disabled={pageData.page === 0}
                className="h-8 px-2"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Trước</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPage((p) => Math.min(pageData.totalPages - 1, p + 1))
                  scrollPageToTop()
                }}
                disabled={pageData.page >= pageData.totalPages - 1}
                className="h-8 px-2"
              >
                <span>Sau</span>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <CreateProductionBatchModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />

      <CompleteBatchModal
        isOpen={Boolean(completingBatch)}
        onClose={() => setCompletingBatch(null)}
        batch={completingBatch}
      />

      <ConfirmDialog
        isOpen={Boolean(cancellingBatch)}
        onClose={() => setCancellingBatch(null)}
        onConfirm={handleConfirmCancel}
        isLoading={isCancelling}
        title="Hủy phiếu chế biến"
        description={
          cancellingBatch
            ? `Bạn có chắc muốn hủy phiếu "${cancellingBatch.batchCode}" (${cancellingBatch.preparationName})? Phiếu đang chế biến chưa trừ tồn kho.`
            : ''
        }
        confirmText="Xác nhận hủy"
      />
    </div>
  )
}

export default ProductionBatchesPage
