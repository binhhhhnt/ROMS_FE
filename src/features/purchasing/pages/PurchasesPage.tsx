import { useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { scrollPageToTop } from '@/shared/utils/pagination'
import { useAuthStore } from '@/app/store/authStore'
import { purchaseApi } from '@/features/purchasing/api/purchaseApi'
import type { PurchaseResponse } from '@/features/purchasing/types/purchase.types'
import { CancelPurchaseModal } from '@/features/purchasing/components/CancelPurchaseModal'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Badge } from '@/shared/components/ui/badge'
import {
  ShoppingBag,
  Plus,
  Calendar,
  RefreshCw,
  Receipt,
  Banknote,
  ArrowRight,
  User,
  Clock,
  ChevronLeft,
  ChevronRight,
  Filter,
  Ban,
  Info,
  AlertCircle,
} from 'lucide-react'

export function PurchasesPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const isOwner = user?.role === 'OWNER'
  const [fromDate, setFromDate] = useState<string>('')
  const [toDate, setToDate] = useState<string>('')
  const [page, setPage] = useState<number>(0)
  const [cancellingPurchase, setCancellingPurchase] = useState<PurchaseResponse | null>(null)
  const [viewingCancelReason, setViewingCancelReason] = useState<PurchaseResponse | null>(null)
  const pageSize = 15

  // Fetch Purchases
  const {
    data: purchasesData,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['purchases', fromDate, toDate, page],
    queryFn: () =>
      purchaseApi.getPurchases({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        size: pageSize,
        sort: 'purchaseDate,desc',
      }),
  })

  const purchases = useMemo(() => purchasesData?.content || [], [purchasesData])
  const totalElements = purchasesData?.totalElements || 0
  const totalPages = purchasesData?.totalPages || 0

  // Calculate sum of active total amount on current page
  const pageTotalAmount = useMemo(() => {
    return purchases
      .filter((item) => item.status !== 'CANCELLED')
      .reduce((sum, item) => sum + (Number(item.totalAmount) || 0), 0)
  }, [purchases])

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      purchaseApi.cancelPurchase(id, { cancelReason: reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] })
      queryClient.invalidateQueries({ queryKey: ['ingredients'] })
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Đã hủy phiếu nhập hàng thành công!')
      setCancellingPurchase(null)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const handleConfirmCancel = async (reason: string) => {
    if (cancellingPurchase) {
      await cancelMutation.mutateAsync({ id: cancellingPurchase.id, reason })
    }
  }

  // Quick Date Range Helpers
  const handleSetToday = () => {
    const today = new Date().toISOString().split('T')[0]
    setFromDate(today)
    setToDate(today)
    setPage(0)
  }

  const handleSetLast7Days = () => {
    const today = new Date()
    const past = new Date()
    past.setDate(today.getDate() - 7)
    setFromDate(past.toISOString().split('T')[0])
    setToDate(today.toISOString().split('T')[0])
    setPage(0)
  }

  const handleSetThisMonth = () => {
    const today = new Date()
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1)
    setFromDate(firstDay.toISOString().split('T')[0])
    setToDate(today.toISOString().split('T')[0])
    setPage(0)
  }

  const handleClearFilter = () => {
    setFromDate('')
    setToDate('')
    setPage(0)
  }

  return (
    <div className="space-y-5">
      {/* Tầng 1: Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-border">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-text">
              Quản lý phiếu nhập hàng
            </h1>
            <Badge variant="outline" className="text-muted">
              Thực tế kho
            </Badge>
          </div>
          <p className="text-xs text-muted mt-0.5">
            Lịch sử các đợt nhập nguyên vật liệu thực tế vào kho và cập nhật số dư tồn kho.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="h-9 px-3 text-xs flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/inventory/purchases/new')}
            className="h-9 px-3.5 text-xs font-semibold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Tạo phiếu nhập mới
          </Button>
        </div>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border p-4 rounded-lg flex items-center justify-between">
          <div>
            <div className="text-xs text-muted font-medium">Tổng số phiếu (Kỳ này)</div>
            <div className="text-xl font-bold text-text tabular-nums mt-0.5">{totalElements}</div>
          </div>
          <Receipt className="w-5 h-5 text-muted/60 shrink-0" />
        </div>

        <div className="bg-card border border-border p-4 rounded-lg flex items-center justify-between">
          <div>
            <div className="text-xs text-muted font-medium">Tổng tiền hiện tại</div>
            <div className="text-xl font-bold text-status-completed tabular-nums mt-0.5">
              {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
                pageTotalAmount
              )}
            </div>
          </div>
          <Banknote className="w-5 h-5 text-status-completed/60 shrink-0" />
        </div>

        <div className="bg-card border border-border p-4 rounded-lg flex items-center justify-between">
          <div>
            <div className="text-xs text-muted font-medium">Trạng thái</div>
            <div className="text-sm font-semibold text-text mt-1">Đã nhập trực tiếp vào kho</div>
          </div>
          <ShoppingBag className="w-5 h-5 text-muted/60 shrink-0" />
        </div>
      </div>

      {/* Tầng 2: Filters Bar */}
      <div className="bg-card border border-border p-4 rounded-lg space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3 space-y-1">
            <label className="text-xs font-medium text-text flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-muted" />
              Từ ngày
            </label>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value)
                setPage(0)
              }}
              className="h-9 text-xs"
            />
          </div>

          <div className="sm:col-span-3 space-y-1">
            <label className="text-xs font-medium text-text flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-muted" />
              Đến ngày
            </label>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value)
                setPage(0)
              }}
              className="h-9 text-xs"
            />
          </div>

          <div className="sm:col-span-6 flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSetToday}
              className="h-9 text-xs px-3"
            >
              Hôm nay
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSetLast7Days}
              className="h-9 text-xs px-3"
            >
              7 ngày qua
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSetThisMonth}
              className="h-9 text-xs px-3"
            >
              Tháng này
            </Button>
            {(fromDate || toDate) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClearFilter}
                className="h-9 text-xs px-3 text-muted hover:text-text"
              >
                Đặt lại
              </Button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-muted pt-2 border-t border-border">
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 shrink-0" />
            <span>
              Tìm thấy <strong className="text-text tabular-nums">{totalElements}</strong> phiếu nhập
              {fromDate && toDate && ` từ ${fromDate} đến ${toDate}`}
            </span>
          </div>
        </div>
      </div>

      {/* Tầng 3: Purchases Data Table */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-xs">
            <thead className="bg-surface/60 border-b border-border text-muted font-medium">
              <tr>
                <th className="px-4 py-3 text-left w-24 whitespace-nowrap">Mã phiếu</th>
                <th className="px-4 py-3 text-left whitespace-nowrap">Ngày nhập</th>
                <th className="px-4 py-3 text-left whitespace-nowrap">Người tạo</th>
                <th className="px-4 py-3 text-left">Ghi chú</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Tổng tiền</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">Trạng thái</th>
                <th className="px-4 py-3 text-left whitespace-nowrap">Thời gian ghi nhận</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-muted">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-primary" />
                      <span>Đang tải danh sách phiếu nhập...</span>
                    </div>
                  </td>
                </tr>
              ) : purchases.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-muted">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <ShoppingBag className="w-8 h-8 text-muted/40" />
                      <span className="font-medium text-sm text-text">Chưa có phiếu nhập hàng nào</span>
                      <span className="text-xs">
                        Tạo phiếu nhập mới để cập nhật nguyên vật liệu thực tế vào kho.
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => navigate('/inventory/purchases/new')}
                        className="mt-2 text-xs"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Tạo phiếu nhập ngay
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                purchases.map((purchase) => {
                  const isCancelled = purchase.status === 'CANCELLED'
                  return (
                  <tr
                    key={purchase.id}
                    className="hover:bg-muted-bg/40 transition-colors cursor-pointer"
                    onClick={() => navigate(`/inventory/purchases/${purchase.id}`)}
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-primary whitespace-nowrap">
                      #{purchase.id}
                    </td>

                    <td className="px-4 py-3 font-medium text-text tabular-nums whitespace-nowrap">
                      {purchase.purchaseDate}
                    </td>

                    <td className="px-4 py-3 text-text whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-muted shrink-0" />
                        <span>{purchase.createdByName || '—'}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-muted">
                      {purchase.note ? (
                        <span className="line-clamp-1 max-w-xs">{purchase.note}</span>
                      ) : (
                        <span>—</span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <span
                        className={`font-semibold text-sm tabular-nums ${
                          isCancelled ? 'line-through text-muted' : 'text-status-completed'
                        }`}
                      >
                        {new Intl.NumberFormat('vi-VN', {
                          style: 'currency',
                          currency: 'VND',
                        }).format(purchase.totalAmount)}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      {isCancelled ? (
                        <Badge
                          variant="cancelled"
                          className="cursor-pointer"
                          onClick={() => setViewingCancelReason(purchase)}
                        >
                          Đã hủy
                        </Badge>
                      ) : (
                        <Badge variant="ready">Hoạt động</Badge>
                      )}
                    </td>

                    <td className="px-4 py-3 text-muted tabular-nums whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-muted/70 shrink-0" />
                        <span>{new Date(purchase.createdAt).toLocaleString('vi-VN')}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <Link to={`/inventory/purchases/${purchase.id}`}>
                          <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs gap-1">
                            <span>Chi tiết</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                        {isOwner && !isCancelled && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setCancellingPurchase(purchase)}
                            className="h-8 w-8 p-0 text-status-cancelled hover:text-status-cancelled/80 hover:bg-status-cancelled/10"
                            title="Hủy phiếu nhập"
                          >
                            <Ban className="w-4 h-4" />
                          </Button>
                        )}
                        {isCancelled && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewingCancelReason(purchase)}
                            className="h-8 px-2 text-xs text-muted hover:text-text"
                            title="Xem lý do hủy"
                          >
                            <Info className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-border bg-card flex items-center justify-between text-xs text-muted">
            <div>
              Trang <strong className="text-text tabular-nums">{page + 1}</strong> /{' '}
              <span className="tabular-nums">{totalPages}</span> (Tổng{' '}
              <span className="tabular-nums">{totalElements}</span> phiếu)
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPage((p) => Math.max(0, p - 1))
                  scrollPageToTop()
                }}
                disabled={page === 0}
                className="h-8 px-2.5 text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-0.5" />
                Trước
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPage((p) => Math.min(totalPages - 1, p + 1))
                  scrollPageToTop()
                }}
                disabled={page >= totalPages - 1}
                className="h-8 px-2.5 text-xs"
              >
                Sau
                <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Cancel Purchase Modal (Owner only) */}
      <CancelPurchaseModal
        isOpen={Boolean(cancellingPurchase)}
        onClose={() => setCancellingPurchase(null)}
        onConfirm={handleConfirmCancel}
        purchase={cancellingPurchase}
        isLoading={cancelMutation.isPending}
      />

      {/* Cancel Details Modal */}
      {viewingCancelReason && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-xl p-5 max-w-sm w-full shadow-2xl flex flex-col gap-3 text-left">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-full bg-status-cancelled/15 text-status-cancelled">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-text">Thông tin hủy phiếu nhập</h4>
                <p className="text-[11px] text-muted">Phiếu nhập #{viewingCancelReason.id}</p>
              </div>
            </div>

            <div className="bg-muted-bg/50 border border-border rounded-lg p-3 text-xs flex flex-col gap-2">
              <div>
                <span className="text-muted block">Người hủy:</span>
                <span className="font-semibold text-text">{viewingCancelReason.cancelledByName || 'Chủ quán'}</span>
              </div>
              <div>
                <span className="text-muted block">Thời gian hủy:</span>
                <span className="text-text">
                  {viewingCancelReason.cancelledAt
                    ? new Date(viewingCancelReason.cancelledAt).toLocaleString('vi-VN')
                    : '—'}
                </span>
              </div>
              <div>
                <span className="text-muted block">Lý do hủy:</span>
                <span className="text-status-cancelled font-medium">
                  {viewingCancelReason.cancelReason || 'Không có lý do'}
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setViewingCancelReason(null)}
              className="mt-1"
            >
              Đóng
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
