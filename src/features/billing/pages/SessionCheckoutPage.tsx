import { useState, useMemo } from 'react'
import { resolveLocalPrintConfig } from '@/shared/utils/localPrintSettings'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Printer,
  Tag,
  AlertCircle,
  RefreshCw,
  CheckCircle,
  Scissors,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/app/store/authStore'
import { billApi } from '@/features/billing/api/billApi'
import { settingsApi } from '@/features/settings/api/settingsApi'
import { SplitBillModal } from '@/features/billing/components/SplitBillModal'
import { PaidBillDetailView } from '@/features/billing/components/PaidBillDetailView'
import { CheckoutPaymentPanel } from '@/features/billing/components/CheckoutPaymentPanel'
import {
  printReceiptViaBrowser,
  groupBillingItems,
  type ReceiptItem,
  type ReceiptTaxRow,
} from '@/features/billing/utils/receiptPrinter'
import { Button } from '@/shared/components/ui/button'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { getApiErrorCode } from '@/shared/lib/errorMessages'
import type {
  BillPreviewItemDto,
  BillResponse,
  PaymentItemDto,
  SplitBillItemPayload,
  TaxBreakdownDto,
} from '@/features/billing/types/bill.types'
import { cn } from '@/shared/utils/cn'

interface DraftSplitTab {
  id: string
  label: string
  quantities: Record<number, number>
}

interface CheckoutLocationState {
  from?: string
  tableCode?: string
}

export function SessionCheckoutPage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const currentUser = useAuthStore((state) => state.user)

  const parsedSessionId = Number(sessionId)
  const locationState = (location.state as CheckoutLocationState | null) || null
  const backPath = locationState?.from || '/tables'

  const [selectedPromoCode, setSelectedPromoCode] = useState<string>('')
  const [customPromoCode, setCustomPromoCode] = useState<string>('')
  const [shouldPrintOnSuccess, setShouldPrintOnSuccess] = useState<boolean>(false)

  // Split-bill draft tabs state
  const [splitTabs, setSplitTabs] = useState<DraftSplitTab[]>([])
  const [activeBillTabId, setActiveBillTabId] = useState<string>('REMAINING')
  const [nextSplitNumber, setNextSplitNumber] = useState<number>(1)
  const [isSplitModalOpen, setIsSplitModalOpen] = useState<boolean>(false)

  const { data: settings } = useQuery({
    queryKey: ['restaurant-settings'],
    queryFn: () => settingsApi.getSettings(),
  })

  const {
    data: preview,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['billPreview', parsedSessionId],
    queryFn: () => billApi.getBillPreview(parsedSessionId),
    enabled: Number.isFinite(parsedSessionId) && parsedSessionId > 0,
    staleTime: 0,
    refetchOnMount: 'always',
  })

  const remainingItems = useMemo<BillPreviewItemDto[]>(() => {
    if (!preview?.items) return []
    return preview.items
      .map((item) => {
        const allocated = splitTabs.reduce(
          (sum, tab) => sum + (tab.quantities[item.orderItemId] || 0),
          0
        )
        const qty = Math.max(0, item.quantity - allocated)
        if (qty <= 0) return null
        return {
          ...item,
          quantity: qty,
          subtotal: item.unitPrice * qty,
        }
      })
      .filter((item): item is BillPreviewItemDto => item !== null)
  }, [preview, splitTabs])

  const activeSplitTab = useMemo(
    () => splitTabs.find((t) => t.id === activeBillTabId) || null,
    [splitTabs, activeBillTabId]
  )

  const activePaidBill = useMemo(() => {
    if (!preview?.paidBills || !activeBillTabId.startsWith('PAID_')) return null
    const paidId = Number(activeBillTabId.replace('PAID_', ''))
    return preview.paidBills.find((b) => b.id === paidId) || null
  }, [preview?.paidBills, activeBillTabId])

  const activeTabItems = useMemo<BillPreviewItemDto[]>(() => {
    if (!preview?.items) return []
    if (!activeSplitTab) return remainingItems
    return preview.items
      .map((item) => {
        const qty = activeSplitTab.quantities[item.orderItemId] || 0
        if (qty <= 0) return null
        return {
          ...item,
          quantity: qty,
          subtotal: item.unitPrice * qty,
        }
      })
      .filter((item): item is BillPreviewItemDto => item !== null)
  }, [preview, activeSplitTab, remainingItems])

  const {
    tabSubtotal,
    tabTaxBreakdowns,
    tabTotalTax,
    tabAmountBeforeDiscount,
  } = useMemo(() => {
    if (!preview) {
      return {
        tabSubtotal: 0,
        tabTaxBreakdowns: [] as TaxBreakdownDto[],
        tabTotalTax: 0,
        tabAmountBeforeDiscount: 0,
      }
    }
    if (!activeSplitTab && splitTabs.length === 0) {
      return {
        tabSubtotal: preview.subtotal,
        tabTaxBreakdowns: preview.taxBreakdowns || [],
        tabTotalTax: preview.totalTax,
        tabAmountBeforeDiscount: preview.amountBeforeDiscount,
      }
    }

    const subtotal = activeTabItems.reduce((sum, i) => sum + i.subtotal, 0)
    const taxBreakdowns: TaxBreakdownDto[] = []
    let totalTax = 0

    if (!preview.menuPriceIncludesVat) {
      const rateMap = new Map<number, number>()
      for (const item of activeTabItems) {
        const rate = item.taxRate || 0
        rateMap.set(rate, (rateMap.get(rate) || 0) + item.subtotal)
      }
      const sortedRates = Array.from(rateMap.keys()).sort((a, b) => a - b)
      for (const rate of sortedRates) {
        const taxableAmount = rateMap.get(rate) || 0
        const taxAmount = Math.round((taxableAmount * rate) / 100)
        taxBreakdowns.push({ rate, taxableAmount, taxAmount })
        totalTax += taxAmount
      }
    }

    return {
      tabSubtotal: subtotal,
      tabTaxBreakdowns: taxBreakdowns,
      tabTotalTax: totalTax,
      tabAmountBeforeDiscount: subtotal + totalTax,
    }
  }, [preview, activeSplitTab, splitTabs.length, activeTabItems])

  const activePromo = useMemo(() => {
    if (!preview) return null
    const code = (selectedPromoCode || customPromoCode).trim().toUpperCase()
    if (!code) return null
    return preview.availablePromotions.find((p) => p.code.toUpperCase() === code) || null
  }, [preview, selectedPromoCode, customPromoCode])

  const { discountAmount, totalAmount } = useMemo(() => {
    if (!preview) return { discountAmount: 0, totalAmount: 0 }
    const base = tabAmountBeforeDiscount

    if (!activePromo) {
      return { discountAmount: 0, totalAmount: base }
    }

    let discount = 0
    if (activePromo.discountType === 'PERCENT') {
      discount = Math.round((base * activePromo.discountValue) / 100)
    } else {
      discount = Math.min(activePromo.discountValue, base)
    }

    discount = Math.min(discount, base)
    const finalTotal = Math.max(0, base - discount)
    return { discountAmount: discount, totalAmount: finalTotal }
  }, [preview, tabAmountBeforeDiscount, activePromo])

  const printSavedBill = async (savedBill: BillResponse, fallbackTaxRows?: ReceiptTaxRow[]) => {
    const agentOnline = await settingsApi.isPrintAgentOnline()
    if (agentOnline) {
      await billApi.printBill(savedBill.id)
      return
    }

    const receiptItems: ReceiptItem[] = savedBill.items.map((item, idx) => ({
      index: idx + 1,
      itemName: item.itemName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      subtotal: item.subtotal,
    }))

    const taxRows: ReceiptTaxRow[] =
      savedBill.taxBreakdowns?.map((t) => ({
        rate: t.rate,
        amount: t.taxAmount,
      })) ||
      fallbackTaxRows ||
      []

    printReceiptViaBrowser({
      title: 'HÓA ĐƠN THANH TOÁN',
      restaurantName: settings?.restaurantName,
      address: settings?.address,
      phone: settings?.phone,
      receiptFooter: settings?.receiptFooter,
      cashierName: savedBill.createdByName || currentUser?.username || 'Thu ngân',
      tableCode: savedBill.tableCode,
      openedAt: preview?.openedAt,
      closedAt: savedBill.closedAt || savedBill.createdAt || new Date().toISOString(),
      billCode: savedBill.billCode,
      items: receiptItems,
      amountBeforeDiscount: Math.max(
        0,
        savedBill.amountBeforeDiscount - (savedBill.totalTax ?? tabTotalTax ?? 0)
      ),
      discountAmount: savedBill.discountAmount,
      promotionCode: savedBill.promotionCode,
      taxRows,
      totalAmount: savedBill.totalAmount,
      payments: savedBill.payments?.map((p) => ({
        method: p.paymentMethod,
        amount: p.amount,
      })),
      paperSize: resolveLocalPrintConfig('BILL').paperSize,
    })
  }

  const checkoutMutation = useMutation({
    mutationFn: (vars: {
      payments: PaymentItemDto[]
      items?: SplitBillItemPayload[]
      paidTabId: string
    }) => {
      const code = (selectedPromoCode || customPromoCode).trim().toUpperCase()
      return billApi.checkoutBill(parsedSessionId, {
        promotionCode: code || undefined,
        items: vars.items,
        payments: vars.payments,
      })
    },
    onSuccess: async (savedBill, variables) => {
      if (shouldPrintOnSuccess) {
        try {
          await printSavedBill(
            savedBill,
            tabTaxBreakdowns.map((t) => ({ rate: t.rate, amount: t.taxAmount }))
          )
          toast.success(`Thanh toán và in hóa đơn thành công! Mã HĐ: ${savedBill.billCode}`)
        } catch (err) {
          toast.success(`Thanh toán thành công! Mã HĐ: ${savedBill.billCode}`)
          toast.error(getApiErrorMessage(err) || 'Gửi lệnh in hóa đơn thất bại')
        }
      } else {
        toast.success(`Thanh toán thành công! Mã HĐ: ${savedBill.billCode}`)
      }

      setSelectedPromoCode('')
      setCustomPromoCode('')

      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
      queryClient.invalidateQueries({ queryKey: ['readyDishesPanelOrders'] })
      queryClient.invalidateQueries({ queryKey: ['tableDetail'] })
      queryClient.invalidateQueries({ queryKey: ['sessionDetail', parsedSessionId] })

      if (savedBill.sessionClosed === false) {
        if (variables.paidTabId === 'REMAINING') {
          setSplitTabs((prev) => prev.slice(1))
        } else {
          setSplitTabs((prev) => prev.filter((t) => t.id !== variables.paidTabId))
        }
        setActiveBillTabId('REMAINING')
        queryClient.invalidateQueries({ queryKey: ['billPreview', parsedSessionId] })
        return
      }

      navigate('/tables', { replace: true })
    },
    onError: (err: unknown) => {
      const apiCode = getApiErrorCode(err)
      if (apiCode === 'PAYMENT_AMOUNT_MISMATCH' || apiCode === 'INVALID_SPLIT_QUANTITY') {
        queryClient.invalidateQueries({ queryKey: ['billPreview', parsedSessionId] })
        toast.error('Hóa đơn vừa có thay đổi. Đã tải lại dữ liệu mới nhất, vui lòng kiểm tra lại!')
        return
      }
      toast.error(getApiErrorMessage(err) || 'Thanh toán thất bại, vui lòng thử lại!')
    },
  })

  const hasBillableItems = activeTabItems.length > 0
  const displayTableCode = preview?.tableCode || locationState?.tableCode || `Phiên #${parsedSessionId}`

  const handlePrintProforma = async () => {
    if (!preview || !hasBillableItems) return

    try {
      const agentOnline = await settingsApi.isPrintAgentOnline()
      if (agentOnline && !activeSplitTab && splitTabs.length === 0) {
        await billApi.printProforma(parsedSessionId, {
          promotionCode: activePromo?.code,
          discountAmount,
        })
        toast.success('Đã gửi lệnh in phiếu tạm tính')
        return
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err) || 'Gửi lệnh in phiếu tạm tính thất bại')
      return
    }

    const receiptItems: ReceiptItem[] = activeTabItems.map((item, idx) => ({
      index: idx + 1,
      itemName: item.itemName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      subtotal: item.subtotal,
    }))

    const taxRows: ReceiptTaxRow[] = tabTaxBreakdowns.map((t) => ({
      rate: t.rate,
      amount: t.taxAmount,
    }))

    printReceiptViaBrowser({
      title: 'PHIẾU TẠM TÍNH',
      restaurantName: settings?.restaurantName,
      address: settings?.address,
      phone: settings?.phone,
      receiptFooter: settings?.receiptFooter,
      cashierName: currentUser?.fullName || currentUser?.username || 'Thu ngân',
      tableCode: preview.tableCode,
      openedAt: preview.openedAt,
      closedAt: new Date().toISOString(),
      items: receiptItems,
      amountBeforeDiscount: tabSubtotal,
      discountAmount,
      promotionCode: activePromo?.code,
      taxRows,
      totalAmount,
      paperSize: resolveLocalPrintConfig('PROFORMA').paperSize,
    })
  }

  const handleConfirmPayment = (payments: PaymentItemDto[], shouldPrint: boolean) => {
    if (!hasBillableItems || checkoutMutation.isPending) return

    const itemsPayload: SplitBillItemPayload[] | undefined =
      splitTabs.length === 0 && activeBillTabId === 'REMAINING'
        ? undefined
        : activeTabItems.map((item) => ({
          orderItemId: item.orderItemId,
          quantity: item.quantity,
        }))

    setShouldPrintOnSuccess(shouldPrint)
    checkoutMutation.mutate({
      payments,
      items: itemsPayload,
      paidTabId: activeBillTabId,
    })
  }

  const handleCreateSplitTab = (selectedQuantities: Record<number, number>) => {
    const newId = `SPLIT_${Date.now()}_${nextSplitNumber}`
    const newTab: DraftSplitTab = {
      id: newId,
      label: `Bill tách #${nextSplitNumber}`,
      quantities: selectedQuantities,
    }
    setSplitTabs((prev) => [...prev, newTab])
    setNextSplitNumber((n) => n + 1)
    setActiveBillTabId(newId)
    setSelectedPromoCode('')
    setCustomPromoCode('')
  }

  const handleRemoveActiveSplitTab = () => {
    if (!activeSplitTab) return
    setSplitTabs((prev) => prev.filter((t) => t.id !== activeSplitTab.id))
    setActiveBillTabId('REMAINING')
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Top POS Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate(backPath)}
            className="h-9 px-3 text-xs gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại
          </Button>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-text truncate">
              Thanh toán — {displayTableCode}
            </h1>
            <p className="text-xs text-muted mt-0.5">
              Kiểm tra chi tiết món, áp mã ưu đãi và hoàn tất thu tiền
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {preview && preview.items.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={remainingItems.length === 0}
              onClick={() => setIsSplitModalOpen(true)}
              className="h-9 px-3 text-xs gap-1.5"
            >
              <Scissors className="w-3.5 h-3.5" />
              Tách hóa đơn
            </Button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {isLoading ? (
        <div className="bg-card border border-border rounded-lg py-16 text-center text-muted text-sm flex flex-col items-center gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-primary" />
          <span>Đang tải thông tin hóa đơn tạm tính...</span>
        </div>
      ) : isError ? (
        <div className="bg-card border border-border border-l-4 border-l-status-cancelled rounded-lg p-6 text-center space-y-3">
          <div className="flex items-center justify-center gap-2 text-status-cancelled font-semibold text-sm">
            <AlertCircle className="w-5 h-5" />
            <span>Không thể lấy thông tin tính tiền</span>
          </div>
          <p className="text-xs text-muted max-w-md mx-auto">
            {getApiErrorMessage(error) || 'Chưa thể thanh toán do còn món chưa hoàn tất.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <Button size="sm" variant="outline" onClick={() => navigate(backPath)}>
              Quay lại
            </Button>
            <Button size="sm" variant="primary" onClick={() => refetch()}>
              Thử lại
            </Button>
          </div>
        </div>
      ) : !preview || preview.items.length === 0 ? (
        <div className="bg-card border border-border rounded-lg py-16 text-center space-y-3">
          <p className="text-muted text-sm">Phiên bàn chưa có món nào để thanh toán.</p>
          <Button size="sm" variant="outline" onClick={() => navigate(backPath)}>
            Quay lại
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Bill Tabs Bar (shown when split tabs or paid bills exist) */}
          {(splitTabs.length > 0 || (preview.paidBills && preview.paidBills.length > 0)) && (
            <div className="flex items-center gap-2 overflow-x-auto bg-card border border-border rounded-lg p-2.5">
              {(preview.paidBills || []).map((pb, idx) => {
                const paidTabId = `PAID_${pb.id}`
                const isSelected = activeBillTabId === paidTabId
                return (
                  <button
                    key={paidTabId}
                    type="button"
                    onClick={() => setActiveBillTabId(paidTabId)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                      isSelected
                        ? 'bg-status-completed text-white border-status-completed'
                        : 'bg-status-completed/10 text-status-completed border-status-completed/30 hover:bg-status-completed/15'
                    )}
                  >
                    <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>HĐ {idx + 1} • Đã thanh toán</span>
                  </button>
                )
              })}

              <button
                type="button"
                onClick={() => setActiveBillTabId('REMAINING')}
                className={cn(
                  'px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                  activeBillTabId === 'REMAINING'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-text border-border hover:bg-muted-bg/60'
                )}
              >
                HĐ {(preview.paidBills?.length ?? 0) + 1}
              </button>

              {splitTabs.map((tab, idx) => {
                const isSelected = activeBillTabId === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveBillTabId(tab.id)}
                    className={cn(
                      'px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                      isSelected
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text border-border hover:bg-muted-bg/60'
                    )}
                  >
                    HĐ {(preview.paidBills?.length ?? 0) + idx + 2}
                  </button>
                )
              })}
            </div>
          )}

          {/* Action Row below Bill Tabs: Cancel Split (left) & Print Proforma (right) */}
          {!activePaidBill && (
            <div className="flex items-center justify-between gap-2">
              <div>
                {activeSplitTab && (
                  <Button
                    type="button"
                    variant="destructiveOutline"
                    size="sm"
                    onClick={handleRemoveActiveSplitTab}
                    className="h-9 px-3 text-xs gap-1.5"
                  >
                    Hủy tách
                  </Button>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrintProforma}
                disabled={!hasBillableItems}
                className="h-9 px-3 text-xs gap-1.5"
              >
                <Printer className="w-4 h-4" />
                In phiếu tạm tính
              </Button>
            </div>
          )}

          {activePaidBill ? (
            <PaidBillDetailView bill={activePaidBill} onReprint={printSavedBill} />
          ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Items, Promotion & Calculation */}
            <div className="lg:col-span-7 space-y-4">
              {/* Items Table */}
              <div className="bg-card border border-border rounded-lg overflow-hidden">
                <div className="bg-surface/60 px-4 py-3 border-b border-border text-xs font-medium text-muted grid grid-cols-12">
                  <span className="col-span-1">#</span>
                  <span className="col-span-5">Tên món</span>
                  <span className="col-span-2 text-center">SL</span>
                  <span className="col-span-2 text-right">Đơn giá</span>
                  <span className="col-span-2 text-right">Thành tiền</span>
                </div>

                {activeTabItems.length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted">
                    Tất cả món đã được chuyển sang các tab bill tách. Chọn một tab bill tách ở trên để thanh toán.
                  </div>
                ) : (
                  <div className="divide-y divide-border max-h-[380px] overflow-y-auto">
                    {groupBillingItems(activeTabItems).map((item, idx) => (
                      <div
                        key={`${item.menuItemId}-${item.unitPrice}-${item.taxRate}-${idx}`}
                        className="px-4 py-3 text-sm text-text grid grid-cols-12 items-center"
                      >
                        <span className="col-span-1 text-xs text-muted tabular-nums">{idx + 1}</span>
                        <div className="col-span-5 pr-2 min-w-0">
                          <p className="font-semibold text-text truncate">{item.itemName}</p>
                          {!preview.menuPriceIncludesVat && item.taxRate > 0 && (
                            <span className="text-xs text-muted">VAT: {item.taxRate}%</span>
                          )}
                        </div>
                        <span className="col-span-2 text-center font-semibold text-text tabular-nums">
                          {item.quantity}
                        </span>
                        <span className="col-span-2 text-right text-xs text-muted tabular-nums whitespace-nowrap">
                          {item.unitPrice.toLocaleString('vi-VN')} đ
                        </span>
                        <span className="col-span-2 text-right font-semibold text-text tabular-nums whitespace-nowrap">
                          {item.subtotal.toLocaleString('vi-VN')} đ
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Promotions Section */}
              <div className="bg-card p-4 sm:p-5 rounded-lg border border-border space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-text">
                  <Tag className="w-4 h-4 text-primary" />
                  <span>Mã khuyến mãi / Giảm giá</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={selectedPromoCode}
                    onChange={(e) => {
                      setSelectedPromoCode(e.target.value)
                      setCustomPromoCode('')
                    }}
                    className="w-full h-10 px-3 text-xs bg-card border border-border rounded-md text-text focus:outline-hidden focus:ring-2 focus:ring-accent"
                  >
                    <option value="">-- Chọn voucher sẵn có --</option>
                    {preview.availablePromotions.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.code} - {p.name} (
                        {p.discountType === 'PERCENT'
                          ? `Giảm ${p.discountValue}%`
                          : `Giảm ${p.discountValue.toLocaleString('vi-VN')}đ`}
                        )
                      </option>
                    ))}
                  </select>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={50}
                      placeholder="Hoặc nhập mã code..."
                      value={customPromoCode}
                      onChange={(e) => {
                        setCustomPromoCode(e.target.value.toUpperCase())
                        setSelectedPromoCode('')
                      }}
                      className="w-full h-10 px-3 text-xs bg-card border border-border rounded-md text-text uppercase font-mono focus:outline-hidden focus:ring-2 focus:ring-accent"
                    />
                    {(selectedPromoCode || customPromoCode) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedPromoCode('')
                          setCustomPromoCode('')
                        }}
                        className="h-10 px-3 text-xs"
                      >
                        Xóa
                      </Button>
                    )}
                  </div>
                </div>

                {activePromo && (
                  <div className="flex items-center justify-between text-xs text-status-completed bg-card border border-border border-l-4 border-l-status-completed px-3 py-2 rounded-md">
                    <span className="font-medium">Áp dụng: {activePromo.name}</span>
                    <span className="font-semibold tabular-nums">
                      -
                      {activePromo.discountType === 'PERCENT'
                        ? `${activePromo.discountValue}%`
                        : `${activePromo.discountValue.toLocaleString('vi-VN')} đ`}
                    </span>
                  </div>
                )}
              </div>

              {/* Calculation Summary Box */}
              <div className="bg-card p-4 sm:p-5 rounded-lg border border-border space-y-2.5 text-sm">
                <div className="flex justify-between text-text">
                  <span className="text-muted">Tổng tiền món:</span>
                  <span className="font-semibold tabular-nums">
                    {tabSubtotal.toLocaleString('vi-VN')} đ
                  </span>
                </div>

                {!preview.menuPriceIncludesVat && (
                  <div className="space-y-1.5 py-2 border-y border-border text-xs">
                    {tabTaxBreakdowns.length > 0 ? (
                      tabTaxBreakdowns.map((tax) => (
                        <div key={tax.rate} className="flex justify-between text-muted">
                          <span>
                            Thuế VAT ({tax.rate}% trên {tax.taxableAmount.toLocaleString('vi-VN')} đ):
                          </span>
                          <span className="font-medium text-text tabular-nums">
                            +{tax.taxAmount.toLocaleString('vi-VN')} đ
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="flex justify-between text-muted">
                        <span>Thuế VAT:</span>
                        <span className="font-medium text-text tabular-nums">
                          +{tabTotalTax.toLocaleString('vi-VN')} đ
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-between text-text font-medium">
                  <span className="text-muted">Thành tiền (trước giảm giá):</span>
                  <span className="tabular-nums">{tabAmountBeforeDiscount.toLocaleString('vi-VN')} đ</span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between text-status-completed font-semibold">
                    <span>Giảm giá khuyến mãi:</span>
                    <span className="tabular-nums">-{discountAmount.toLocaleString('vi-VN')} đ</span>
                  </div>
                )}

                <div className="pt-3 border-t border-border flex justify-between items-center font-bold text-text">
                  <span className="text-base">Tổng cộng thanh toán:</span>
                  <span className="text-2xl text-primary font-bold tabular-nums">
                    {totalAmount.toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: POS Payment Panel */}
            <CheckoutPaymentPanel
              totalAmount={totalAmount}
              hasBillableItems={hasBillableItems}
              isPending={checkoutMutation.isPending}
              resetKey={`${activeBillTabId}-${preview.paidBills?.length ?? 0}`}
              onConfirmPayment={handleConfirmPayment}
            />
          </div>
          )}
        </div>
      )}

      <SplitBillModal
        isOpen={isSplitModalOpen}
        onClose={() => setIsSplitModalOpen(false)}
        availableItems={remainingItems}
        onConfirm={handleCreateSplitTab}
      />
    </div>
  )
}

export default SessionCheckoutPage
