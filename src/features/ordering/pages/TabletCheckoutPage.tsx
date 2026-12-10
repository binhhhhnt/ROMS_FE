import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, UtensilsCrossed, ShieldAlert } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { toast } from 'sonner'

import { useCartStore } from '@/features/ordering/store/cartStore'
import { useAuthStore } from '@/app/store/authStore'
import { orderApi } from '@/features/ordering/api/orderApi'
import { tableApi } from '@/features/tables/api/tableApi'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { getApiErrorCode, shouldRefreshMenuOnOrderError } from '@/shared/lib/errorMessages'
import { useRefreshMenu } from '@/features/menu/hooks/useMenu'
import type {
  InsufficientStockDetails,
} from '@/features/ordering/types/ordering.types'
import { StockConflictAlert } from '@/features/ordering/components/StockConflictAlert'
import { Button } from '@/shared/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/shared/components/ui/card'

export function TabletCheckoutPage() {
  const { items, getTotalAmount, getTotalItemCount, clearCart, removeItem } = useCartStore()
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const refreshMenu = useRefreshMenu()

  const [isLoading, setIsLoading] = useState(false)
  const [conflictDetails, setConflictDetails] = useState<InsufficientStockDetails | null>(null)
  const [unavailableItem, setUnavailableItem] = useState<{ menuItemId?: number; name?: string } | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Fetch current table information to get real-time activeSessionId
  const tableId = user?.tableId
  const { data: table } = useQuery({
    queryKey: ['tabletTableInfo', tableId],
    queryFn: () => tableApi.getTableById(tableId!),
    enabled: !!tableId,
  })

  // Fallback sessionId for non-table users or custom testing
  const [manualSessionId, setManualSessionId] = useState<number>(1)
  const effectiveSessionId = table?.activeSessionId || (user?.role === 'TABLE_ACCOUNT' ? table?.activeSessionId : manualSessionId)

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(amount)
  }

  const isEmpty = items.length === 0

  const handleConfirmOrder = async () => {
    if (isEmpty) {
      toast.error('Giỏ hàng đang trống, không thể tạo đơn')
      return
    }

    setIsLoading(true)
    setConflictDetails(null)
    setUnavailableItem(null)
    setErrorMessage(null)

    let currentSessionId = effectiveSessionId
    if (!currentSessionId && tableId) {
      try {
        const newSession = await tableApi.openSession(tableId)
        currentSessionId = newSession.id
        queryClient.invalidateQueries({ queryKey: ['tabletTableInfo', tableId] })
      } catch (err) {
        try {
          const latestTable = await tableApi.getTableById(tableId)
          if (latestTable.activeSessionId) {
            currentSessionId = latestTable.activeSessionId
            queryClient.setQueryData(['tabletTableInfo', tableId], latestTable)
          }
        } catch {
          // Ignore fallback error and surface the original openSession error
        }

        if (!currentSessionId) {
          toast.error(getApiErrorMessage(err) || 'Không thể mở phiên phục vụ cho bàn')
          setErrorMessage('Không thể mở phiên phục vụ cho bàn. Vui lòng liên hệ nhân viên.')
          setIsLoading(false)
          return
        }
      }
    }

    if (!currentSessionId) {
      toast.error('Bàn chưa có phiên phục vụ đang hoạt động. Vui lòng quay lại trang Chào mừng.')
      setErrorMessage('Bàn chưa có phiên phục vụ đang hoạt động. Vui lòng quay lại trang Chào mừng để bắt đầu phiên phục vụ.')
      setIsLoading(false)
      return
    }

    try {
      const orderPayload = {
        sessionId: Number(currentSessionId),
        items: items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          note: item.note || null,
        })),
      }

      const createdOrder = await orderApi.createOrder(orderPayload)

      toast.success(`Đã gửi đơn #${createdOrder.id} vào bếp thành công!`)
      clearCart()

      // Navigate to order-success screen (FE-004)
      navigate('/tablet/order-success', {
        state: {
          orderId: createdOrder.id,
          tableCode: createdOrder.tableCode || user?.tableName || `Bàn ${user?.tableId}`,
          totalAmount: createdOrder.totalAmount,
          itemCount: createdOrder.items?.reduce(
            (total, item) => total + item.quantity,
            0
          ) ?? getTotalItemCount(),
        },
      })
    } catch (err: unknown) {
      if (shouldRefreshMenuOnOrderError(err)) {
        void refreshMenu()
      }

      if (axios.isAxiosError(err) && err.response) {
        const errorData = err.response.data as {
          message?: string
          error?: {
            code?: string
            details?: InsufficientStockDetails | { menuItemId?: number; name?: string }
          }
        }
        const errorCode = getApiErrorCode(err)

        // Handle 409 Conflict: Insufficient stock
        if (err.response.status === 409 && errorCode === 'INSUFFICIENT_STOCK' && errorData.error?.details) {
          setConflictDetails(errorData.error.details as InsufficientStockDetails)
          toast.error('Một số món hiện không đủ nguyên vật liệu phục vụ.')
          return
        }

        if (errorCode === 'NO_RECIPE' || errorCode === 'MENU_ITEM_UNAVAILABLE') {
          const details = errorData.error?.details as { menuItemId?: number; name?: string } | undefined
          const itemName = details?.name
          const friendlyMsg = itemName
            ? `Món "${itemName}" hiện tạm ngưng phục vụ. Quý khách vui lòng bỏ món này để tiếp tục gửi đơn.`
            : 'Một số món trong giỏ hàng hiện tạm ngưng phục vụ. Quý khách vui lòng kiểm tra lại giỏ hàng.'
          setUnavailableItem({ menuItemId: details?.menuItemId, name: itemName })
          setErrorMessage(friendlyMsg)
          toast.error(friendlyMsg)
          return
        }

        if (err.response.status === 403) {
          setErrorMessage('Tài khoản bàn không có quyền đặt món cho phiên phục vụ này.')
          toast.error('Lỗi phân quyền đặt món.')
          return
        }

        const msg = getApiErrorMessage(err)
        setErrorMessage(msg)
        toast.error(msg)
      } else {
        const msg = getApiErrorMessage(err)
        setErrorMessage(msg)
        toast.error(msg)
      }
    } finally {
      setIsLoading(false)
    }
  }

  if (isEmpty) {
    return (
      <div className="max-w-xl mx-auto my-12 text-center bg-card border border-border rounded-2xl p-8 shadow-sm">
        <h3 className="text-xl font-bold text-text mb-2">Giỏ hàng của bạn đang trống</h3>
        <p className="text-sm text-muted mb-6">
          Vui lòng chọn món từ thực đơn trước khi tiến hành xác nhận đặt món.
        </p>
        <Link to="/tablet/cart">
          <Button variant="primary">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Về giỏ hàng
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/tablet/cart">
            <Button variant="ghost" size="icon" className="h-9 w-9 text-text">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-text">
              Xác nhận gửi đơn đặt món
            </h2>
            <p className="text-xs text-muted">
              Vui lòng rà soát lại danh sách món trước khi chuyển vào bếp
            </p>
          </div>
        </div>

        {/* Table Badge */}
        <div className="px-3.5 py-1.5 bg-surface text-primary rounded-lg font-bold text-sm border border-border shadow-sm">
          {user?.tableName ? `Bàn ${user.tableName}` : `Bàn #${user?.tableId || 'T01'}`}
        </div>
      </div>

      {/* Stock Conflict Alert if 409 Occurred */}
      {conflictDetails && (
        <StockConflictAlert
          details={conflictDetails}
          message="Một số món trong giỏ hàng không đủ nguyên vật liệu chế biến tại thời điểm này."
        />
      )}

      {/* General Error Alert if other error occurred */}
      {errorMessage && !conflictDetails && (
        <div className="bg-red-50 border border-status-cancelled/30 rounded-xl p-4 text-xs text-status-cancelled flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          {unavailableItem?.menuItemId && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                removeItem(unavailableItem.menuItemId!)
                toast.success(
                  unavailableItem.name
                    ? `Đã bỏ món "${unavailableItem.name}" khỏi giỏ hàng.`
                    : 'Đã bỏ món khỏi giỏ hàng.'
                )
                setUnavailableItem(null)
                setErrorMessage(null)
              }}
              className="text-xs shrink-0 border-status-cancelled/40 bg-white text-status-cancelled hover:bg-red-100 font-semibold"
            >
              Bỏ món này khỏi giỏ
            </Button>
          )}
        </div>
      )}

      {/* Order Review Card */}
      <Card className="shadow-md">
        <CardHeader className="border-b border-border bg-surface/20">
          <CardTitle className="text-base font-semibold flex items-center justify-between">
            <span>Chi tiết các món yêu cầu ({getTotalItemCount()} phần)</span>
            <span className="text-xs font-normal text-muted">
              Phiên phục vụ: {effectiveSessionId ? (table?.activeSessionCode || `#${effectiveSessionId}`) : 'Tự động mở khi gửi đơn'}
            </span>
          </CardTitle>
        </CardHeader>

        <CardContent className="divide-y divide-border p-0">
          {items.map((item) => (
            <div
              key={item.menuItemId}
              className="p-4 sm:p-5 flex items-center justify-between gap-4"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-text">
                    {item.name}
                  </span>
                  <span className="text-xs text-accent font-bold">
                    &times; {item.quantity}
                  </span>
                </div>
                {item.note && (
                  <p className="text-xs text-muted italic mt-0.5">
                    Ghi chú: {item.note}
                  </p>
                )}
              </div>

              <div className="text-right">
                <span className="font-bold text-sm text-text">
                  {formatPrice(item.price * item.quantity)}
                </span>
                <div className="text-[11px] text-muted">
                  {formatPrice(item.price)} / phần
                </div>
              </div>
            </div>
          ))}
        </CardContent>

        <CardFooter className="flex-col gap-4 bg-surface/30 border-t border-border p-6">
          {/* Total Row */}
          <div className="flex items-baseline justify-between w-full">
            <span className="font-bold text-base text-text">Tổng thanh toán dự kiến:</span>
            <span className="font-black text-2xl text-primary">
              {formatPrice(getTotalAmount())}
            </span>
          </div>

          {/* Session ID display / input */}
          <div className="w-full flex items-center justify-between text-xs text-muted pt-2 border-t border-border/50">
            <span>Mã phiên phục vụ hiện tại:</span>
            {user?.role === 'TABLE_ACCOUNT' ? (
              <span className="font-bold text-primary">
                {table?.activeSessionId ? `Phiên ${table.activeSessionCode || `#${table.activeSessionId}`} (Đang mở)` : 'Tự động mở khi gửi đơn'}
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-medium text-text">Session ID:</span>
                <input
                  type="number"
                  min="1"
                  value={effectiveSessionId || ''}
                  onChange={(e) => setManualSessionId(Number(e.target.value) || 1)}
                  className="w-16 px-2 py-1 border border-border rounded bg-card text-center font-bold text-primary focus:outline-none focus:border-accent"
                />
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full mt-2">
            <Link to="/tablet/cart" className="w-full sm:w-1/3">
              <Button
                variant="outline"
                size="lg"
                disabled={isLoading}
                className="w-full font-medium"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Sửa giỏ hàng
              </Button>
            </Link>

            <Button
              variant="primary"
              size="lg"
              onClick={handleConfirmOrder}
              isLoading={isLoading}
              disabled={isLoading}
              className="w-full sm:w-2/3 font-bold uppercase tracking-wider shadow-lg text-sm"
            >
              <UtensilsCrossed className="w-4 h-4 mr-2" />
              Xác nhận gửi đơn vào bếp
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}
export default TabletCheckoutPage
