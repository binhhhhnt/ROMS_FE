import { X, Receipt, AlertCircle } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/shared/components/ui/button'
import { billApi } from '@/features/billing/api/billApi'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { groupBillingItems } from '@/features/billing/utils/receiptPrinter'

interface BillPreviewModalProps {
  isOpen: boolean
  onClose: () => void
  sessionId: number | null
  tableCode?: string
}

export function BillPreviewModal({
  isOpen,
  onClose,
  sessionId,
  tableCode,
}: BillPreviewModalProps) {
  const {
    data: preview,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['billPreview', sessionId],
    queryFn: () => billApi.getBillPreview(sessionId!),
    enabled: isOpen && Number.isFinite(sessionId) && (sessionId ?? 0) > 0,
    staleTime: 0,
    refetchOnMount: 'always',
  })

  if (!isOpen) return null

  const formatVnd = (num: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num)

  const groupedItems = preview?.items
    ? groupBillingItems(
        preview.items.map((item) => ({
          itemName: item.itemName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
        }))
      )
    : []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="relative w-full max-w-2xl bg-card border border-border rounded-lg shadow-md overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-surface/60">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-primary" />
            <h2 className="text-base font-bold text-text">
              Phiếu tạm tính {preview?.tableCode || tableCode ? `- Bàn ${preview?.tableCode || tableCode}` : ''}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-muted hover:text-text hover:bg-muted-bg transition-colors"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {isLoading ? (
            <div className="py-10 text-center text-sm text-muted">Đang tải thông tin tạm tính...</div>
          ) : isError ? (
            <div className="flex items-start gap-2.5 p-3.5 rounded-md border border-danger/30 bg-danger/5 text-sm text-danger">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{getApiErrorMessage(error)}</span>
            </div>
          ) : !preview ? (
            <div className="py-10 text-center text-sm text-muted">Không có dữ liệu tạm tính.</div>
          ) : (
            <>
              <div className="border border-border rounded-md overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted-bg/60 text-xs text-muted uppercase">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Món</th>
                      <th className="text-right px-3 py-2 font-semibold">SL</th>
                      <th className="text-right px-3 py-2 font-semibold">Đơn giá</th>
                      <th className="text-right px-3 py-2 font-semibold">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {groupedItems.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-muted">
                          Không còn món nào chưa thanh toán.
                        </td>
                      </tr>
                    ) : (
                      groupedItems.map((item, idx) => (
                        <tr key={`${item.itemName}-${item.unitPrice}-${idx}`}>
                          <td className="px-3 py-2 text-text font-medium">{item.itemName}</td>
                          <td className="px-3 py-2 text-right text-text">{item.quantity}</td>
                          <td className="px-3 py-2 text-right text-muted">
                            {formatVnd(item.unitPrice)}
                          </td>
                          <td className="px-3 py-2 text-right text-text font-medium">
                            {formatVnd(item.subtotal)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="bg-surface/60 border border-border rounded-md p-4 space-y-2 text-sm">
                <div className="flex justify-between text-muted">
                  <span>Tạm tính</span>
                  <span className="text-text font-medium">{formatVnd(preview.subtotal)}</span>
                </div>

                {preview.taxBreakdowns?.map((tax) => (
                  <div key={tax.rate} className="flex justify-between text-muted">
                    <span>
                      Thuế VAT ({tax.rate}%){preview.menuPriceIncludesVat ? ' (đã gồm trong giá)' : ''}
                    </span>
                    <span className="text-text">{formatVnd(tax.taxAmount)}</span>
                  </div>
                ))}

                <div className="pt-2 border-t border-border flex justify-between items-center text-base font-bold text-text">
                  <span>Tổng tạm tính</span>
                  <span className="text-primary">{formatVnd(preview.amountBeforeDiscount)}</span>
                </div>
              </div>

              {preview.paidBills && preview.paidBills.length > 0 && (
                <div className="text-xs text-muted border border-border rounded-md p-3 bg-muted-bg/30">
                  Phiên này đã có {preview.paidBills.length} hóa đơn thanh toán tách trước đó.
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border bg-surface/60 flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </div>
  )
}
