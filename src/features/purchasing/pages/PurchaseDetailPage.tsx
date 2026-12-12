import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuthStore } from '@/app/store/authStore'
import { purchaseApi } from '@/features/purchasing/api/purchaseApi'
import type { PurchaseItemResponse } from '@/features/purchasing/types/purchase.types'
import { CorrectPurchaseItemModal } from '@/features/purchasing/components/CorrectPurchaseItemModal'
import { CancelPurchaseModal } from '@/features/purchasing/components/CancelPurchaseModal'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { Badge } from '@/shared/components/ui/badge'
import {
  ArrowLeft,
  Receipt,
  FileText,
  Edit3,
  RefreshCw,
  History,
  CheckCircle2,
  Ban,
  AlertCircle,
} from 'lucide-react'

export function PurchaseDetailPage() {
  const { purchaseId } = useParams<{ purchaseId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const isOwner = user?.role === 'OWNER'
  const id = Number(purchaseId)

  // Modal correction & cancel state
  const [selectedItem, setSelectedItem] = useState<PurchaseItemResponse | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false)

  // Fetch purchase detail
  const {
    data: purchase,
    isLoading,
    isRefetching,
    refetch,
    isError,
  } = useQuery({
    queryKey: ['purchase', id],
    queryFn: () => purchaseApi.getPurchaseById(id),
    enabled: !isNaN(id),
  })

  const handleOpenCorrection = (item: PurchaseItemResponse) => {
    setSelectedItem(item)
    setIsModalOpen(true)
  }

  const handleCloseCorrection = () => {
    setIsModalOpen(false)
    setSelectedItem(null)
  }

  const cancelMutation = useMutation({
    mutationFn: (reason: string) =>
      purchaseApi.cancelPurchase(id, { cancelReason: reason }),
    onSuccess: () => {
      toast.success('Đã hủy phiếu nhập hàng và hoàn trả tồn kho thành công!')
      queryClient.invalidateQueries({ queryKey: ['purchase', id] })
      queryClient.invalidateQueries({ queryKey: ['purchases'] })
      queryClient.invalidateQueries({ queryKey: ['ingredients'] })
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setIsCancelModalOpen(false)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-muted-foreground gap-3">
        <RefreshCw className="w-8 h-8 animate-spin text-accent" />
        <span className="text-sm font-medium">Đang tải thông tin chi tiết phiếu nhập #{purchaseId}...</span>
      </div>
    )
  }

  if (isError || !purchase) {
    return (
      <div className="max-w-md mx-auto py-24 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
          <Receipt className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-text">Không tìm thấy phiếu nhập</h2>
        <p className="text-xs text-muted-foreground">
          Phiếu nhập hàng #{purchaseId} không tồn tại hoặc bạn không có quyền truy cập.
        </p>
        <Button size="sm" onClick={() => navigate('/inventory/purchases')} className="text-xs">
          Quay lại danh sách
        </Button>
      </div>
    )
  }

  const isCancelled = purchase.status === 'CANCELLED'
  const canOwnerModify = isOwner && !isCancelled

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Tầng 1: Top Header & Back Link */}
      <div className="pb-3 border-b border-border">
        <Link to="/inventory/purchases" className="inline-block mb-3">
          <Button type="button" variant="outline" size="sm" className="h-9 px-3 text-xs font-medium gap-1.5">
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Quay lại danh sách phiếu nhập</span>
          </Button>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-text">
                Phiếu Nhập Hàng #{purchase.id}
              </h1>
              {isCancelled ? (
                <Badge variant="cancelled">Đã hủy</Badge>
              ) : (
                <Badge variant="completed">Đã nhập kho</Badge>
              )}
            </div>
            <p className="text-xs text-muted">
              Mã giao dịch kho: #{purchase.id} • Tạo bởi: <strong className="text-text">{purchase.createdByName || '—'}</strong>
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

            <Link to="/inventory/movements">
              <Button variant="outline" size="sm" className="h-9 px-3 text-xs gap-1.5">
                <History className="w-3.5 h-3.5" />
                <span>Xem biến động kho</span>
              </Button>
            </Link>

            {canOwnerModify && (
              <Button
                type="button"
                variant="destructiveOutline"
                size="sm"
                onClick={() => setIsCancelModalOpen(true)}
                className="h-9 px-3 text-xs gap-1.5"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Hủy phiếu</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Tầng 2: Metrics Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border p-4 rounded-lg">
          <div className="text-xs text-muted font-medium">Tổng giá trị đơn nhập</div>
          <div
            className={`text-xl font-bold tabular-nums mt-1 ${
              isCancelled ? 'line-through text-muted' : 'text-status-completed'
            }`}
          >
            {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
              purchase.totalAmount
            )}
          </div>
        </div>

        <div className="bg-card border border-border p-4 rounded-lg">
          <div className="text-xs text-muted font-medium">Ngày nhập hàng</div>
          <div className="text-base font-semibold text-text tabular-nums mt-1">{purchase.purchaseDate}</div>
        </div>

        <div className="bg-card border border-border p-4 rounded-lg">
          <div className="text-xs text-muted font-medium">Người lập phiếu</div>
          <div className="text-base font-semibold text-text mt-1">
            {purchase.createdByName || '—'}
          </div>
        </div>

        <div className="bg-card border border-border p-4 rounded-lg">
          <div className="text-xs text-muted font-medium">Số loại nguyên vật liệu</div>
          <div className="text-base font-semibold text-text tabular-nums mt-1">
            {purchase.items?.length || 0} nguyên vật liệu
          </div>
        </div>
      </div>

      {/* Note Banner */}
      {purchase.note && (
        <div className="bg-card border border-border p-4 rounded-lg flex items-start gap-3">
          <FileText className="w-4 h-4 text-muted mt-0.5 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-text">Ghi chú đơn nhập</div>
            <p className="text-xs text-muted mt-0.5">{purchase.note}</p>
          </div>
        </div>
      )}

      {/* Cancelled Banner */}
      {isCancelled && (
        <div className="bg-status-cancelled/10 border border-status-cancelled/30 p-4 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-status-cancelled mt-0.5 shrink-0" />
          <div className="min-w-0 text-xs space-y-1">
            <div className="font-semibold text-status-cancelled">
              Phiếu nhập đã bị hủy bởi {purchase.cancelledByName || 'Chủ quán'}
              {purchase.cancelledAt ? ` lúc ${new Date(purchase.cancelledAt).toLocaleString('vi-VN')}` : ''}
            </div>
            <p className="text-text">
              Lý do hủy: <strong>{purchase.cancelReason || 'Không có lý do'}</strong>
            </p>
          </div>
        </div>
      )}

      {/* Tầng 3: Purchase Items Table Card */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="px-4 py-3 sm:px-5 border-b border-border flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text">
            Chi tiết các mặt hàng trong phiếu
          </h2>
          {canOwnerModify && (
            <span className="text-xs text-muted">
              Bấm <strong className="text-text">&ldquo;Sửa&rdquo;</strong> để điều chỉnh thực tế
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-surface/60 border-b border-border text-muted font-medium">
              <tr>
                <th className="px-3 py-2.5 text-center w-10">STT</th>
                <th className="px-4 py-2.5 text-left">Nguyên vật liệu</th>
                <th className="px-3 py-2.5 text-center w-20 whitespace-nowrap">ĐVT</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Số lượng nhập</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Thành tiền</th>
                <th className="px-4 py-2.5 text-left whitespace-nowrap">Cập nhật lần cuối</th>
                <th className="px-4 py-2.5 text-left whitespace-nowrap">Lý do điều chỉnh</th>
                {canOwnerModify && (
                  <th className="px-3 py-2.5 text-right w-24 whitespace-nowrap">Thao tác</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {purchase.items && purchase.items.length > 0 ? (
                purchase.items.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-muted-bg/40 transition-colors">
                    <td className="px-3 py-3 text-center text-muted tabular-nums">
                      {idx + 1}
                    </td>

                    <td className="px-4 py-3 font-semibold text-text">
                      {item.ingredientName}
                    </td>

                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <Badge variant="outline">{item.unit}</Badge>
                    </td>

                    <td className="px-4 py-3 text-right font-medium text-text tabular-nums whitespace-nowrap">
                      {item.quantity} <span className="text-muted">{item.unit}</span>
                    </td>

                    <td className="px-4 py-3 text-right font-semibold text-status-completed tabular-nums whitespace-nowrap">
                      {new Intl.NumberFormat('vi-VN', {
                        style: 'currency',
                        currency: 'VND',
                      }).format(item.subtotal)}
                    </td>

                    <td className="px-4 py-3 text-muted tabular-nums whitespace-nowrap">
                      {new Date(item.updatedAt || item.createdAt).toLocaleString('vi-VN')}
                    </td>

                    <td className="px-4 py-3 text-muted max-w-[220px]">
                      <p className="line-clamp-2 text-xs leading-relaxed" title={item.adjustmentReason || ''}>
                        {item.adjustmentReason || '—'}
                      </p>
                    </td>

                    {canOwnerModify && (
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenCorrection(item)}
                          className="h-8 px-2.5 text-xs gap-1"
                          title="Điều chỉnh số lượng / tổng tiền"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Sửa</span>
                        </Button>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={canOwnerModify ? 8 : 7} className="py-8 text-center text-muted">
                    Không có dòng nguyên vật liệu nào trong phiếu này.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary */}
        <div className="px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-border bg-card">
          <div className="text-xs text-muted flex items-center gap-1.5">
            {isCancelled ? (
              <>
                <AlertCircle className="w-4 h-4 text-status-cancelled shrink-0" />
                <span>Phiếu nhập này đã bị hủy và đã hoàn trả tồn kho.</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-status-completed shrink-0" />
                <span>Tất cả dòng nguyên vật liệu đã được cộng dồn vào tồn kho thực tế.</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 tabular-nums">
            <span className="text-xs text-muted font-medium">
              Tổng thanh toán:
            </span>
            <span
              className={`text-lg font-bold ${
                isCancelled ? 'line-through text-muted' : 'text-status-completed'
              }`}
            >
              {new Intl.NumberFormat('vi-VN', {
                style: 'currency',
                currency: 'VND',
              }).format(purchase.totalAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Item Correction Modal (Owner only) */}
      <CorrectPurchaseItemModal
        purchaseId={id}
        item={selectedItem}
        isOpen={isModalOpen}
        onClose={handleCloseCorrection}
        onSuccess={() => refetch()}
      />

      {/* Cancel Purchase Modal (Owner only) */}
      <CancelPurchaseModal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        onConfirm={async (reason) => {
          await cancelMutation.mutateAsync(reason)
        }}
        purchase={purchase}
        isLoading={cancelMutation.isPending}
      />
    </div>
  )
}
