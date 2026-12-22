import { AlertCircle, CheckCircle, Minus, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { getApiErrorMessage } from '@/shared/lib/axios'
import type { PosCartItem } from '@/features/ordering/components/PosMenuPanel'
import type { BillPreviewResponse } from '@/features/billing/types/bill.types'

interface GroupedPreviewItem {
  itemName: string
  quantity: number
  unitPrice: number
  subtotal: number
}

interface TablePosTicketPanelProps {
  cart: PosCartItem[]
  onUpdateCartQuantity: (menuItemId: number, delta: number) => void
  onRemoveFromCart: (menuItemId: number) => void
  onUpdateCartNote: (menuItemId: number, note: string) => void
  onClearCart: () => void
  onSubmitDraftOrder: () => void
  isSubmittingOrder: boolean
  hasBillableOrders: boolean
  hasUnfinishedDishes: boolean
  canCheckout: boolean
  isBillPreviewLoading: boolean
  isBillPreviewError: boolean
  billPreviewError: unknown
  billPreview?: BillPreviewResponse
  groupedPreviewItems: GroupedPreviewItem[]
  isClosingSession: boolean
  onOpenCloseConfirm: () => void
  onOpenCheckout: () => void
  formatPrice: (val: number) => string
}

export function TablePosTicketPanel({
  cart,
  onUpdateCartQuantity,
  onRemoveFromCart,
  onUpdateCartNote,
  onClearCart,
  onSubmitDraftOrder,
  isSubmittingOrder,
  hasBillableOrders,
  hasUnfinishedDishes,
  canCheckout,
  isBillPreviewLoading,
  isBillPreviewError,
  billPreviewError,
  billPreview,
  groupedPreviewItems,
  isClosingSession,
  onOpenCloseConfirm,
  onOpenCheckout,
  formatPrice,
}: TablePosTicketPanelProps) {
  return (
    <div className="lg:col-span-5 lg:sticky lg:top-4 flex flex-col gap-4">
      {/* Phần 1: Món đang chọn (Giỏ nháp gửi bếp) */}
      {cart.length > 0 && (
        <div className="bg-card border-2 border-primary/40 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-border bg-primary/5 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-text">
              Món mới chưa gửi ({cart.reduce((s, c) => s + c.quantity, 0)})
            </span>
            <button
              type="button"
              onClick={onClearCart}
              className="text-xs text-muted hover:text-danger transition-colors cursor-pointer"
            >
              Xóa hết
            </button>
          </div>

          <div className="p-3 space-y-2.5 max-h-64 overflow-y-auto divide-y divide-border">
            {cart.map((item, idx) => (
              <div
                key={item.menuItemId}
                className={idx > 0 ? 'pt-2.5 space-y-1.5' : 'space-y-1.5'}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-text truncate">{item.name}</div>
                    <div className="text-[11px] text-muted font-mono">
                      {formatPrice(item.price)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdateCartQuantity(item.menuItemId, -1)}
                      className="w-6 h-6 rounded border border-border flex items-center justify-center hover:bg-muted-bg text-text cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-mono font-bold w-6 text-center tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateCartQuantity(item.menuItemId, 1)}
                      className="w-6 h-6 rounded border border-border flex items-center justify-center hover:bg-muted-bg text-text cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFromCart(item.menuItemId)}
                      className="w-6 h-6 rounded flex items-center justify-center text-muted hover:text-danger ml-1 cursor-pointer"
                      aria-label="Xóa món"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  maxLength={500}
                  value={item.note}
                  onChange={(e) => onUpdateCartNote(item.menuItemId, e.target.value)}
                  placeholder="Ghi chú món (ít cay, không hành...)"
                  className="w-full text-[11px] px-2.5 py-1 rounded border border-border bg-surface/50 text-text placeholder:text-muted focus:outline-none focus:border-primary"
                />
              </div>
            ))}
          </div>

          <div className="px-4 py-3 border-t border-border bg-surface/60">
            <Button
              variant="primary"
              onClick={onSubmitDraftOrder}
              isLoading={isSubmittingOrder}
              className="w-full h-10 text-sm font-semibold"
            >
              Gửi vào bếp
            </Button>
          </div>
        </div>
      )}

      {/* Phần 2: Tổng hợp món & Thanh toán bàn */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="px-4 py-3.5 border-b border-border bg-surface/60 flex items-center gap-2">
          <h3 className="text-sm font-bold text-text truncate">
            Tổng hợp món
          </h3>
        </div>

        <div className="p-4 space-y-3.5">
          {!hasBillableOrders ? (
            <div className="space-y-3">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted">Tổng tiền</span>
                <span className="text-lg font-bold font-mono tabular-nums text-text">
                  {formatPrice(0)}
                </span>
              </div>
              <p className="text-xs text-muted">
                Chọn món ở thực đơn bên trái để gửi vào bếp, hoặc đóng phiên nếu khách không dùng món.
              </p>
              <Button
                variant="destructiveOutline"
                onClick={onOpenCloseConfirm}
                isLoading={isClosingSession}
                className="w-full h-10 text-sm font-semibold"
              >
                <CheckCircle className="w-4 h-4 mr-1.5" />
                Đóng phiên
              </Button>
            </div>
          ) : isBillPreviewLoading ? (
            <div className="py-6 text-center text-xs text-muted">
              Đang tính tạm tính...
            </div>
          ) : isBillPreviewError ? (
            <div className="flex items-start gap-2 p-3 rounded-md border border-danger/30 bg-danger/5 text-xs text-danger">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{getApiErrorMessage(billPreviewError)}</span>
            </div>
          ) : (
            <>
              <div className="max-h-56 overflow-y-auto border border-border rounded-md">
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-border">
                    {groupedPreviewItems.map((item, idx) => (
                      <tr key={`${item.itemName}-${item.unitPrice}-${idx}`}>
                        <td className="px-3 py-2 font-medium text-text break-words align-top">
                          {item.itemName}
                        </td>
                        <td className="px-2 py-2 text-muted font-mono tabular-nums text-center whitespace-nowrap align-top w-12">
                          ×{item.quantity}
                        </td>
                        <td className="px-3 py-2 font-mono font-medium text-text tabular-nums text-right whitespace-nowrap align-top w-24">
                          {formatPrice(item.subtotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-1.5 text-sm pt-1">
                {billPreview && !billPreview.menuPriceIncludesVat && (billPreview.totalTax ?? 0) > 0 && (
                  <div className="flex justify-between text-muted">
                    <span>Thuế VAT</span>
                    <span className="font-medium text-text font-mono tabular-nums">
                      {formatPrice(billPreview.totalTax)}
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-border flex justify-between items-baseline">
                  <span className="font-semibold text-text">Tổng tiền</span>
                  <span className="text-xl font-bold font-mono tabular-nums text-primary">
                    {formatPrice(billPreview?.amountBeforeDiscount ?? 0)}
                  </span>
                </div>
              </div>

              {billPreview?.paidBills && billPreview.paidBills.length > 0 && (
                <div className="text-xs text-muted border border-border rounded-md px-3 py-2 bg-muted-bg/30">
                  Đã thanh toán tách {billPreview.paidBills.length} hóa đơn trước đó.
                </div>
              )}

              {canCheckout && (
                <div className="flex flex-col gap-1.5 pt-1">
                  <Button
                    variant="primary"
                    onClick={onOpenCheckout}
                    disabled={hasUnfinishedDishes}
                    className="w-full h-10 text-sm font-semibold"
                  >
                    Thanh toán
                  </Button>
                  {hasUnfinishedDishes && (
                    <p className="text-xs text-center font-medium text-amber-600">
                      Bàn còn món chưa hoàn thành
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
