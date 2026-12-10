import { CheckCircle, Printer } from 'lucide-react'

import type { BillResponse } from '@/features/billing/types/bill.types'
import { Button } from '@/shared/components/ui/button'

interface PaidBillDetailViewProps {
  bill: BillResponse
  onReprint: (bill: BillResponse) => void
}

export function PaidBillDetailView({ bill, onReprint }: PaidBillDetailViewProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 bg-card border border-border rounded-lg overflow-hidden">
        <div className="bg-surface/60 px-4 py-3 border-b border-border text-xs font-medium text-muted grid grid-cols-12">
          <span className="col-span-1">#</span>
          <span className="col-span-5">Tên món</span>
          <span className="col-span-2 text-center">SL</span>
          <span className="col-span-2 text-right">Đơn giá</span>
          <span className="col-span-2 text-right">Thành tiền</span>
        </div>
        <div className="divide-y divide-border max-h-[380px] overflow-y-auto">
          {bill.items.map((item, idx) => (
            <div
              key={item.id}
              className="px-4 py-3 text-sm text-text grid grid-cols-12 items-center"
            >
              <span className="col-span-1 text-xs text-muted tabular-nums">{idx + 1}</span>
              <span className="col-span-5 pr-2 font-semibold truncate">{item.itemName}</span>
              <span className="col-span-2 text-center font-semibold tabular-nums">{item.quantity}</span>
              <span className="col-span-2 text-right text-xs text-muted tabular-nums whitespace-nowrap">
                {item.unitPrice.toLocaleString('vi-VN')} đ
              </span>
              <span className="col-span-2 text-right font-semibold tabular-nums whitespace-nowrap">
                {item.subtotal.toLocaleString('vi-VN')} đ
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5 bg-card border border-border rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-2 text-status-completed font-semibold text-sm">
          <CheckCircle className="w-5 h-5" />
          <span>Hóa đơn đã thanh toán</span>
        </div>
        <div className="space-y-2 text-xs border-y border-border py-3">
          <div className="flex justify-between">
            <span className="text-muted">Mã hóa đơn:</span>
            <span className="font-mono font-semibold text-text">{bill.billCode}</span>
          </div>
          {bill.promotionCode && (
            <div className="flex justify-between text-status-completed">
              <span>Khuyến mãi ({bill.promotionCode}):</span>
              <span className="font-semibold tabular-nums">
                -{bill.discountAmount.toLocaleString('vi-VN')} đ
              </span>
            </div>
          )}
          <div className="flex justify-between text-sm font-bold text-text pt-1">
            <span>Đã thu:</span>
            <span className="text-primary tabular-nums">
              {bill.totalAmount.toLocaleString('vi-VN')} đ
            </span>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => onReprint(bill)}
          className="w-full h-10 text-xs font-semibold gap-2"
        >
          <Printer className="w-4 h-4" />
          In lại hóa đơn
        </Button>
      </div>
    </div>
  )
}
