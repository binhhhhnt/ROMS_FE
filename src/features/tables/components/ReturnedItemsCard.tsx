import { Badge } from '@/shared/components/ui/badge'

export interface AggregatedReturnedItem {
  menuItemId: number
  menuItemName: string
  isDirectSale: boolean
  totalReturned: number
  unitPrice: number
  totalDeduction: number
  orders: number[]
  reasons: string[]
  returnedByNames: string[]
}

interface ReturnedItemsCardProps {
  items: AggregatedReturnedItem[]
  formatPrice: (val: number) => string
}

export function ReturnedItemsCard({ items, formatPrice }: ReturnedItemsCardProps) {
  if (items.length === 0) return null

  return (
    <div className="bg-card border border-status-cancelled/60 rounded-lg overflow-hidden">
      <div className="px-4 py-3 sm:px-5 border-b border-status-cancelled/30 bg-status-cancelled/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h4 className="font-bold text-sm text-status-cancelled">
            Món đã kiểm trả
          </h4>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface/60 text-muted font-medium border-b border-border">
            <tr>
              <th className="py-2.5 px-4 sm:px-5">Tên món</th>
              <th className="py-2.5 px-3 text-center">SL trả</th>
              <th className="py-2.5 px-3 text-right">Đơn giá</th>
              <th className="py-2.5 px-4 sm:px-5 text-right">Giảm trừ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border tabular-nums">
            {items.map((item) => (
              <tr key={item.menuItemId}>
                <td className="py-2.5 px-4 sm:px-5 font-medium text-text">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>{item.menuItemName}</span>
                    {item.isDirectSale ? (
                      <Badge variant="ready">Hoàn kho</Badge>
                    ) : (
                      <Badge variant="pending">Không hoàn kho</Badge>
                    )}
                  </div>
                  {(item.reasons.length > 0 || item.returnedByNames.length > 0) && (
                    <div className="text-[11px] text-muted mt-0.5 font-normal">
                      {item.reasons.length > 0 && (
                        <span>Lý do: {item.reasons.join('; ')}</span>
                      )}
                    </div>
                  )}
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-semibold text-status-cancelled">
                  -{item.totalReturned}
                </td>
                <td className="py-2.5 px-3 text-right text-muted font-mono">
                  {formatPrice(item.unitPrice)}
                </td>
                <td className="py-2.5 px-4 sm:px-5 text-right font-mono font-semibold text-status-cancelled">
                  -{formatPrice(item.totalDeduction)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
