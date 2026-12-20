import { CheckCircle2 } from 'lucide-react'

import type { OrderItemStatus, OrderResponse } from '@/features/ordering/types/ordering.types'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'

export type CancelOrderOrItemTarget =
  | { type: 'ORDER'; orderId: number }
  | {
      type: 'ITEM'
      orderId: number
      itemId: number
      itemName: string
      maxQuantity: number
      itemStatus: OrderItemStatus
    }

interface TableOrdersSectionProps {
  orders: OrderResponse[]
  isLoading: boolean
  servingItemId: number | null
  isServingAll?: boolean
  formatPrice: (val: number) => string
  onCompleteItem: (orderId: number, itemId: number) => void
  onSelectCancelTarget: (target: CancelOrderOrItemTarget) => void
}

export function TableOrdersSection({
  orders,
  isLoading,
  servingItemId,
  isServingAll = false,
  formatPrice,
  onCompleteItem,
  onSelectCancelTarget,
}: TableOrdersSectionProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-text">
          Danh sách đơn gọi món ({orders.length})
        </h2>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-xs text-muted bg-card border border-border rounded-lg">
          Đang tải danh sách món của bàn...
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-8 bg-card border border-dashed border-border rounded-lg text-xs text-muted">
          Chưa có đơn gọi món nào trong phiên phục vụ này.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isOrderPending = order.status === 'PENDING'

            return (
              <div
                key={order.id}
                className="border border-border rounded-lg overflow-hidden bg-card"
              >
                {/* Order Header */}
                <div className="bg-surface/60 px-4 py-3 sm:px-5 border-b border-border flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="font-bold text-sm text-text font-mono">
                      Đơn #{order.id}
                    </span>

                    {order.status === 'PENDING' && (
                      <Badge variant="pending">
                        <span className="w-2 h-2 rounded-full bg-status-pending shrink-0" />
                        Chờ tiếp nhận
                      </Badge>
                    )}
                    {order.status === 'COOKING' && (
                      <Badge variant="cooking">
                        <span className="w-2 h-2 rounded-full bg-status-cooking shrink-0" />
                        Đang xử lý
                      </Badge>
                    )}
                    {order.status === 'COMPLETED' && (
                      <Badge variant="completed">
                        <span className="w-2 h-2 rounded-full bg-status-completed shrink-0" />
                        Hoàn thành
                      </Badge>
                    )}
                    {order.status === 'CANCELLED' && (
                      <Badge variant="cancelled">
                        <span className="w-2 h-2 rounded-full bg-status-cancelled shrink-0" />
                        Đã hủy
                      </Badge>
                    )}

                    <span className="text-muted">
                      • {order.createdByName || 'Khách tại bàn'} •{' '}
                      {new Date(order.createdAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-bold font-mono text-sm text-text tabular-nums">
                      {formatPrice(order.totalAmount)}
                    </span>

                    {isOrderPending && (
                      <Button
                        type="button"
                        variant="destructiveOutline"
                        size="sm"
                        onClick={() =>
                          onSelectCancelTarget({
                            type: 'ORDER',
                            orderId: order.id,
                          })
                        }
                        className="h-8 px-2.5 text-xs"
                      >
                        Hủy đơn hàng
                      </Button>
                    )}
                  </div>
                </div>

                {/* Items List */}
                <div className="divide-y divide-border bg-card">
                  {order.items.map((item) => {
                    const isCancelled = item.status === 'CANCELLED'
                    return (
                      <div
                        key={item.id}
                        className={`px-4 py-3.5 sm:pl-7 sm:pr-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isCancelled ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1 flex items-start gap-3">
                          <span className="font-mono font-bold text-base text-text shrink-0 w-9 pt-0.5 tabular-nums">
                            {item.quantity}x
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`font-semibold text-sm text-text ${
                                isCancelled ? 'line-through text-muted' : ''
                              }`}
                            >
                              {item.menuItemName}
                            </div>
                            {item.note && (
                              <p className="text-xs text-text mt-1">
                                <span className="font-semibold">Ghi chú:</span> {item.note}
                              </p>
                            )}
                            {isCancelled && item.terminationReason && (
                              <p className="text-xs text-status-cancelled mt-1">
                                Lý do hủy: {item.terminationReason}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center justify-between sm:justify-end gap-4 pl-12 sm:pl-0">
                          <span className="font-semibold font-mono text-sm text-text tabular-nums shrink-0">
                            {formatPrice(item.subtotal || item.unitPrice * item.quantity)}
                          </span>

                          <div className="shrink-0 flex items-center gap-2">
                            {item.status === 'PENDING' ? (
                              <>
                                <Badge variant="pending">
                                  <span className="w-2 h-2 rounded-full bg-status-pending shrink-0" />
                                  Chờ tiếp nhận
                                </Badge>
                                <Button
                                  type="button"
                                  variant="destructiveOutline"
                                  size="sm"
                                  onClick={() =>
                                    onSelectCancelTarget({
                                      type: 'ITEM',
                                      orderId: order.id,
                                      itemId: item.id,
                                      itemName: item.menuItemName,
                                      maxQuantity: item.quantity,
                                      itemStatus: item.status,
                                    })
                                  }
                                  className="h-9 px-2.5 text-xs"
                                >
                                  Hủy món
                                </Button>
                              </>
                            ) : item.status === 'READY' ? (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => onCompleteItem(order.id, item.id)}
                                disabled={isServingAll || servingItemId !== null}
                                className="h-9 px-3.5 text-xs font-semibold"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                Trả
                              </Button>
                            ) : item.status === 'COMPLETED' ? (
                              <Badge variant="completed">Hoàn thành</Badge>
                            ) : item.status === 'COOKING' ? (
                              <>
                                <Badge variant="cooking">
                                  <span className="w-2 h-2 rounded-full bg-status-cooking shrink-0" />
                                  Đang xử lý
                                </Badge>
                                {item.cancelRequestStatus === 'PENDING' ? (
                                  <Badge variant="pending">
                                    Chờ bếp duyệt hủy ({item.cancelRequestQuantity ?? item.quantity}x)
                                  </Badge>
                                ) : (
                                  <Button
                                    type="button"
                                    variant="destructiveOutline"
                                    size="sm"
                                    onClick={() =>
                                      onSelectCancelTarget({
                                        type: 'ITEM',
                                        orderId: order.id,
                                        itemId: item.id,
                                        itemName: item.menuItemName,
                                        maxQuantity: item.quantity,
                                        itemStatus: item.status,
                                      })
                                    }
                                    className="h-9 px-2.5 text-xs"
                                  >
                                    Yêu cầu hủy
                                  </Button>
                                )}
                              </>
                            ) : item.status === 'CANCELLED' ? (
                              <Badge variant="cancelled">Đã hủy</Badge>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
