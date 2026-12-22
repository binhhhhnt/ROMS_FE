import { useEffect, useMemo, useState } from 'react'
import { Banknote, CheckCircle, Printer, QrCode, Split } from 'lucide-react'
import { toast } from 'sonner'

import type { PaymentItemDto } from '@/features/billing/types/bill.types'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'

type PaymentTab = 'CASH' | 'BANK_TRANSFER' | 'SPLIT'

interface CheckoutPaymentPanelProps {
  totalAmount: number
  hasBillableItems: boolean
  isPending: boolean
  resetKey: string
  onConfirmPayment: (payments: PaymentItemDto[], shouldPrint: boolean) => void
}

export function CheckoutPaymentPanel({
  totalAmount,
  hasBillableItems,
  isPending,
  resetKey,
  onConfirmPayment,
}: CheckoutPaymentPanelProps) {
  const [activeTab, setActiveTab] = useState<PaymentTab>('CASH')
  const [cashTenderedInput, setCashTenderedInput] = useState<string>('')
  const [cashPartInput, setCashPartInput] = useState<string>('')

  useEffect(() => {
    setCashTenderedInput('')
  }, [resetKey])

  useEffect(() => {
    if (totalAmount > 0) {
      setCashPartInput(String(Math.round(totalAmount / 2)))
    } else {
      setCashPartInput('')
    }
  }, [totalAmount, resetKey])

  const cashSuggestions = useMemo(() => {
    if (totalAmount <= 0) return []
    const candidates = new Set<number>([totalAmount])
    const steps = [50000, 100000, 200000, 500000]
    steps.forEach((step) => {
      const rounded = Math.ceil(totalAmount / step) * step
      if (rounded > totalAmount) {
        candidates.add(rounded)
      }
    })
    return Array.from(candidates).sort((a, b) => a - b).slice(0, 4)
  }, [totalAmount])

  const cashTendered = cashTenderedInput === '' ? null : Number(cashTenderedInput)
  const changeAmount =
    cashTendered !== null && Number.isFinite(cashTendered) ? cashTendered - totalAmount : null

  const cashPart = cashPartInput === '' ? 0 : Math.max(0, Number(cashPartInput) || 0)
  const transferPart = Math.max(0, totalAmount - cashPart)
  const isSplitValid =
    cashPart >= 0 && transferPart >= 0 && cashPart + transferPart === totalAmount

  const handleConfirm = (shouldPrint: boolean) => {
    if (!hasBillableItems || isPending) return

    let payments: PaymentItemDto[] = []
    if (activeTab === 'CASH') {
      if (cashTendered !== null && cashTendered < totalAmount) {
        toast.error('Số tiền khách đưa đang nhỏ hơn tổng cần thanh toán!')
        return
      }
      payments = [{ paymentMethod: 'CASH', amount: totalAmount }]
    } else if (activeTab === 'BANK_TRANSFER') {
      payments = [{ paymentMethod: 'BANK_TRANSFER', amount: totalAmount }]
    } else {
      if (!isSplitValid) return
      if (cashPart > 0) {
        payments.push({ paymentMethod: 'CASH', amount: cashPart })
      }
      if (transferPart > 0) {
        payments.push({ paymentMethod: 'BANK_TRANSFER', amount: transferPart })
      }
    }

    onConfirmPayment(payments, shouldPrint)
  }

  return (
    <div className="lg:col-span-5 lg:sticky lg:top-6 bg-card border border-border rounded-lg overflow-hidden">
      {/* Total Display */}
      <div className="px-5 py-4 bg-surface/60 border-b border-border flex items-center justify-between">
        <span className="text-sm font-medium text-text">Cần thanh toán:</span>
        <span className="text-2xl font-bold text-primary tabular-nums">
          {totalAmount.toLocaleString('vi-VN')} đ
        </span>
      </div>

      <div className="p-5 space-y-4">
        {/* Method Selector Tabs */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('CASH')}
            className={`flex flex-col items-center gap-1.5 py-2.5 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === 'CASH'
                ? 'bg-primary text-white border-primary'
                : 'bg-card text-text border-border hover:bg-muted-bg'
            }`}
          >
            <Banknote className={`w-4 h-4 ${activeTab === 'CASH' ? 'text-white' : 'text-emerald-600'}`} />
            Tiền mặt
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('BANK_TRANSFER')}
            className={`flex flex-col items-center gap-1.5 py-2.5 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === 'BANK_TRANSFER'
                ? 'bg-primary text-white border-primary'
                : 'bg-card text-text border-border hover:bg-muted-bg'
            }`}
          >
            <QrCode className={`w-4 h-4 ${activeTab === 'BANK_TRANSFER' ? 'text-white' : 'text-sky-600'}`} />
            Chuyển khoản
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('SPLIT')}
            className={`flex flex-col items-center gap-1.5 py-2.5 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === 'SPLIT'
                ? 'bg-primary text-white border-primary'
                : 'bg-card text-text border-border hover:bg-muted-bg'
            }`}
          >
            <Split className={`w-4 h-4 ${activeTab === 'SPLIT' ? 'text-white' : 'text-amber-600'}`} />
            Kết hợp
          </button>
        </div>

        {/* CASH Tab */}
        {activeTab === 'CASH' && (
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text block">
                Tiền khách đưa (VNĐ) — tùy chọn
              </label>
              <Input
                type="number"
                min={0}
                step={1000}
                placeholder={totalAmount.toLocaleString('vi-VN')}
                value={cashTenderedInput}
                onChange={(e) => setCashTenderedInput(e.target.value)}
                className="h-auto px-3.5 py-2.5 text-base font-bold tabular-nums"
              />
            </div>

            {cashSuggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {cashSuggestions.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashTenderedInput(String(amt))}
                    className={`h-9 px-3 rounded-md text-xs font-semibold border tabular-nums transition-colors cursor-pointer ${
                      cashTendered === amt
                        ? 'bg-primary text-white border-primary'
                        : 'bg-card hover:bg-muted-bg text-text border-border'
                    }`}
                  >
                    {amt === totalAmount
                      ? `Đủ (${amt.toLocaleString('vi-VN')}đ)`
                      : `${amt.toLocaleString('vi-VN')}đ`}
                  </button>
                ))}
                {cashTenderedInput !== '' && (
                  <button
                    type="button"
                    onClick={() => setCashTenderedInput('')}
                    className="h-9 px-3 rounded-md text-xs font-medium text-muted hover:text-text border border-border bg-card cursor-pointer"
                  >
                    Xóa
                  </button>
                )}
              </div>
            )}

            {changeAmount !== null && (
              <div
                className={`p-3.5 rounded-md border border-border border-l-4 flex items-center justify-between bg-card ${
                  changeAmount >= 0
                    ? 'border-l-status-ready text-status-ready'
                    : 'border-l-status-cancelled text-status-cancelled'
                }`}
              >
                <span className="text-sm font-medium text-text">
                  {changeAmount >= 0 ? 'Tiền thừa trả khách:' : 'Còn thiếu:'}
                </span>
                <span className="text-lg font-bold tabular-nums">
                  {Math.abs(changeAmount).toLocaleString('vi-VN')} đ
                </span>
              </div>
            )}
          </div>
        )}

        {/* BANK_TRANSFER Tab */}
        {activeTab === 'BANK_TRANSFER' && (
          <div className="p-3.5 rounded-md bg-card border border-border border-l-4 border-l-status-cooking space-y-1.5 text-sm text-text">
            <div className="font-semibold text-status-cooking">Thanh toán chuyển khoản</div>
            <p className="text-xs text-muted">
              Xác nhận khách hàng đã chuyển khoản đủ{' '}
              <strong className="text-text tabular-nums">{totalAmount.toLocaleString('vi-VN')} đ</strong>{' '}
              trước khi hoàn tất hóa đơn.
            </p>
          </div>
        )}

        {/* SPLIT Tab */}
        {activeTab === 'SPLIT' && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text block">
                Số tiền mặt (VNĐ):
              </label>
              <Input
                type="number"
                min={0}
                max={totalAmount}
                step={1000}
                value={cashPartInput}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === '') {
                    setCashPartInput('')
                    return
                  }
                  const num = Number(val)
                  if (Number.isFinite(num) && num > totalAmount) {
                    setCashPartInput(String(totalAmount))
                  } else {
                    setCashPartInput(val)
                  }
                }}
                className="h-auto px-3.5 py-2.5 text-sm font-bold tabular-nums"
              />
            </div>
            <div className="p-3.5 rounded-md bg-surface/40 border border-border flex items-center justify-between">
              <span className="text-xs font-medium text-muted">Chuyển khoản còn lại:</span>
              <span className="text-base font-bold text-primary tabular-nums">
                {transferPart.toLocaleString('vi-VN')} đ
              </span>
            </div>
            {!isSplitValid && (
              <p className="text-xs text-status-cancelled font-medium">
                Tổng tiền mặt và chuyển khoản phải bằng đúng{' '}
                {totalAmount.toLocaleString('vi-VN')} đ.
              </p>
            )}
          </div>
        )}

        {/* Confirm Actions */}
        <div className="pt-2 space-y-2">
          <Button
            type="button"
            variant="primary"
            onClick={() => handleConfirm(true)}
            disabled={
              !hasBillableItems ||
              isPending ||
              (activeTab === 'SPLIT' && !isSplitValid) ||
              (activeTab === 'CASH' && cashTendered !== null && cashTendered < totalAmount)
            }
            className="w-full h-11 text-sm font-semibold gap-2"
          >
            <Printer className="w-4 h-4" />
            Xác nhận &amp; In hóa đơn
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => handleConfirm(false)}
            disabled={
              !hasBillableItems ||
              isPending ||
              (activeTab === 'SPLIT' && !isSplitValid) ||
              (activeTab === 'CASH' && cashTendered !== null && cashTendered < totalAmount)
            }
            className="w-full h-11 text-sm font-semibold gap-2"
          >
            <CheckCircle className="w-4 h-4" />
            Xác nhận thanh toán (Không in)
          </Button>
        </div>
      </div>
    </div>
  )
}
