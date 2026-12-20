import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Clock,
  Play,
  ArrowRightLeft,
  AlertCircle,
  CheckCircle2,
  Utensils,
  ClipboardList,
  PackageOpen,
  Layers,
} from 'lucide-react'
import { toast } from 'sonner'

import { tableApi } from '@/features/tables/api/tableApi'
import { orderApi } from '@/features/ordering/api/orderApi'
import { kitchenApi } from '@/features/kitchen/api/kitchenApi'
import { billApi } from '@/features/billing/api/billApi'
import { subscribeToTopic } from '@/shared/lib/stomp'
import { TransferTableModal } from '@/features/tables/components/TransferTableModal'
import { MergeTablesModal } from '@/features/tables/components/MergeTablesModal'
import {
  TableOrdersSection,
  type CancelOrderOrItemTarget,
} from '@/features/tables/components/TableOrdersSection'
import { ReturnedItemsCard } from '@/features/tables/components/ReturnedItemsCard'
import { TransferHistoryCard } from '@/features/tables/components/TransferHistoryCard'
import { TablePosTicketPanel } from '@/features/tables/components/TablePosTicketPanel'
import { PosMenuPanel, type PosCartItem } from '@/features/ordering/components/PosMenuPanel'
import { TableItemReturnModal } from '@/features/ordering/components/TableItemReturnModal'
import { CancelItemModal } from '@/features/ordering/components/CancelItemModal'
import { groupBillingItems } from '@/features/billing/utils/receiptPrinter'
import { useRefreshMenu } from '@/features/menu/hooks/useMenu'
import { shouldRefreshMenuOnOrderError } from '@/shared/lib/errorMessages'
import { useAuthStore } from '@/app/store/authStore'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { useReadyDishesStore } from '@/features/tables/store/readyDishesStore'
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog'
import { Button } from '@/shared/components/ui/button'
import { Badge } from '@/shared/components/ui/badge'

export function TableDetailPage() {
  const { tableId } = useParams<{ tableId: string }>()
  const id = Number(tableId)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false)
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false)
  const [isCloseConfirmOpen, setIsCloseConfirmOpen] = useState(false)
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false)
  const [leftTab, setLeftTab] = useState<'MENU' | 'ORDERS'>('MENU')
  const [cart, setCart] = useState<PosCartItem[]>([])
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false)

  const refreshMenu = useRefreshMenu()
  const currentUser = useAuthStore((state) => state.user)
  const canCheckout = currentUser?.role === 'OWNER' || currentUser?.role === 'CASHIER_STAFF'

  const [servingItemId, setServingItemId] = useState<number | null>(null)
  const [isServingAll, setIsServingAll] = useState(false)

  // Target for cancelling an Order or an OrderItem
  const [cancelTarget, setCancelTarget] = useState<CancelOrderOrItemTarget | null>(null)
  const [isCancelling, setIsCancelling] = useState(false)

  // Fetch table detail
  const {
    data: table,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['tableDetail', id],
    queryFn: () => tableApi.getTableById(id),
    enabled: !!id,
    staleTime: 0,
    refetchOnMount: 'always',
  })

  // Fetch all tables to get empty/candidate ones for transfer or merge
  const { data: allTablesData } = useQuery({
    queryKey: ['allTablesList'],
    queryFn: () => tableApi.getTables({ size: 100 }),
    enabled: isTransferModalOpen || isMergeModalOpen,
  })

  // Fetch active session detail if present
  const activeSessionId = table?.activeSessionId
  const { data: sessionDetail } = useQuery({
    queryKey: ['sessionDetail', activeSessionId],
    queryFn: () => tableApi.getSessionById(activeSessionId!),
    enabled: !!activeSessionId,
    staleTime: 0,
    refetchOnMount: 'always',
  })

  // Fetch orders for active session
  const {
    data: sessionOrders = [],
    isLoading: isOrdersLoading,
    refetch: refetchOrders,
  } = useQuery({
    queryKey: ['sessionOrders', activeSessionId],
    queryFn: () =>
      activeSessionId ? orderApi.getOrders(activeSessionId) : Promise.resolve([]),
    enabled: !!activeSessionId,
    staleTime: 0,
    refetchOnMount: 'always',
  })

  // Realtime STOMP Subscription
  useEffect(() => {
    if (!activeSessionId) return

    const unsubSession = subscribeToTopic(
      `/topic/session/${activeSessionId}/orders`,
      () => {
        refetchOrders()
        queryClient.invalidateQueries({ queryKey: ['billPreview', activeSessionId] })
      }
    )

    const unsubKitchen = subscribeToTopic('/topic/kitchen/orders', () => {
      refetchOrders()
      queryClient.invalidateQueries({ queryKey: ['billPreview', activeSessionId] })
    })

    return () => {
      unsubSession()
      unsubKitchen()
    }
  }, [activeSessionId, refetchOrders, queryClient])

  useEffect(() => {
    if (!Number.isFinite(id) || id <= 0) return

    const unsubTables = subscribeToTopic<{
      sessionId?: number
      tableId?: number
    }>('/topic/tables', (event) => {
      if (event?.tableId === id || (activeSessionId && event?.sessionId === activeSessionId)) {
        refetch()
        if (activeSessionId) {
          refetchOrders()
          queryClient.invalidateQueries({ queryKey: ['sessionDetail', activeSessionId] })
          queryClient.invalidateQueries({ queryKey: ['billPreview', activeSessionId] })
        }
      }
    })

    return () => {
      unsubTables()
    }
  }, [id, activeSessionId, refetch, refetchOrders, queryClient])

  // Extract all READY items waiting to be served
  const allReadyItems = useMemo(() => {
    const list: {
      orderId: number
      itemId: number
      itemName: string
      quantity: number
    }[] = []
    sessionOrders.forEach((o) => {
      o.items.forEach((item) => {
        if (item.status === 'READY') {
          list.push({
            orderId: o.id,
            itemId: item.id,
            itemName: item.menuItemName,
            quantity: item.quantity,
          })
        }
      })
    })
    return list
  }, [sessionOrders])

  // Handle serving an individual item to table
  const handleCompleteItem = async (
    orderId: number,
    itemId: number
  ) => {
    setServingItemId(itemId)
    try {
      await kitchenApi.updateOrderItemStatus(orderId, itemId, 'COMPLETED')
      useReadyDishesStore.getState().removeReadyDish(itemId)
      await refetchOrders()
      queryClient.invalidateQueries({ queryKey: ['billPreview', activeSessionId] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverviewReadyOrders'] })
      queryClient.invalidateQueries({ queryKey: ['readyDishesPanelOrders'] })
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setServingItemId(null)
    }
  }

  // Handle serving all ready items to table
  const handleCompleteAllReady = async () => {
    if (allReadyItems.length === 0) return
    setIsServingAll(true)
    try {
      const { removeReadyDish } = useReadyDishesStore.getState()
      for (const item of allReadyItems) {
        await kitchenApi.updateOrderItemStatus(
          item.orderId,
          item.itemId,
          'COMPLETED'
        )
        removeReadyDish(item.itemId)
      }
      await refetchOrders()
      queryClient.invalidateQueries({ queryKey: ['billPreview', activeSessionId] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverviewReadyOrders'] })
      queryClient.invalidateQueries({ queryKey: ['readyDishesPanelOrders'] })
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setIsServingAll(false)
    }
  }

  // Handle cancellation for Order or Item
  const handleCancelConfirm = async (reason: string, quantity?: number) => {
    if (!cancelTarget) return
    setIsCancelling(true)
    try {
      if (cancelTarget.type === 'ORDER') {
        await orderApi.cancelOrder(cancelTarget.orderId, reason)
        toast.success(
          `Đã hủy đơn hàng #${cancelTarget.orderId} thành công, nguyên vật liệu đã được hoàn lại vào kho!`
        )
      } else if (cancelTarget.itemStatus === 'COOKING') {
        await orderApi.requestCancelCookingItem(
          cancelTarget.orderId,
          cancelTarget.itemId,
          reason,
          quantity
        )
        toast.success(`Đã gửi yêu cầu hủy "${cancelTarget.itemName}" xuống Bếp chờ duyệt!`)
      } else {
        await orderApi.cancelOrderItem(
          cancelTarget.orderId,
          cancelTarget.itemId,
          reason,
          quantity
        )
        toast.success(
          quantity && quantity < cancelTarget.maxQuantity
            ? `Đã hủy ${quantity} phần "${cancelTarget.itemName}" thành công, nguyên vật liệu đã được hoàn lại!`
            : `Đã hủy món "${cancelTarget.itemName}" thành công, nguyên vật liệu đã được hoàn lại!`
        )
      }
      await refetchOrders()
      refetch()
      queryClient.invalidateQueries({ queryKey: ['billPreview', activeSessionId] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
      queryClient.invalidateQueries({ queryKey: ['orders'] })
    } catch (err) {
      toast.error(getApiErrorMessage(err) || 'Không thể hủy. Vui lòng thử lại.')
    } finally {
      setIsCancelling(false)
      setCancelTarget(null)
    }
  }

  // Fetch transfer history if active session exists
  const { data: transferHistory } = useQuery({
    queryKey: ['sessionTransfers', activeSessionId],
    queryFn: () => tableApi.getTransferHistory(activeSessionId!),
    enabled: !!activeSessionId,
  })

  // Open session mutation
  const openSessionMutation = useMutation({
    mutationFn: () => tableApi.openSession(id),
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ['tableDetail', id] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
      toast.success(`Đã mở phiên phục vụ ${session.sessionCode || `#${session.id}`} cho Bàn ${session.tableCode}!`)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  // Check order status before close / checkout
  const hasUnfinishedDishes = useMemo(() => {
    return sessionOrders.some(
      (o) =>
        o.status === 'PENDING' ||
        o.status === 'COOKING' ||
        o.items?.some(
          (i) => i.status === 'PENDING' || i.status === 'COOKING' || i.status === 'READY'
        )
    )
  }, [sessionOrders])

  // Check if session has any non-cancelled order/dishes that need checkout
  const hasBillableOrders = useMemo(() => {
    return sessionOrders.some(
      (order) =>
        order.status !== 'CANCELLED' &&
        order.items?.some((item) => item.status !== 'CANCELLED')
    )
  }, [sessionOrders])

  // Fetch live bill preview for POS billing summary card
  const {
    data: billPreview,
    isLoading: isBillPreviewLoading,
    isError: isBillPreviewError,
    error: billPreviewError,
  } = useQuery({
    queryKey: ['billPreview', activeSessionId],
    queryFn: () => billApi.getBillPreview(activeSessionId!),
    enabled: table?.realtimeStatus === 'OCCUPIED' && !!activeSessionId && hasBillableOrders,
    staleTime: 0,
    refetchOnMount: 'always',
  })

  // Extract all returned items (both direct-sale and cooked) across session orders
  const aggregatedReturnedItems = useMemo(() => {
    const map = new Map<
      number,
      {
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
    >()

    sessionOrders.forEach((o) => {
      o.items?.forEach((item) => {
        const retQty = item.returnedQuantity ?? item.returned_quantity ?? 0
        if (retQty > 0) {
          let entry = map.get(item.menuItemId)
          if (!entry) {
            entry = {
              menuItemId: item.menuItemId,
              menuItemName: item.menuItemName,
              isDirectSale: Boolean(item.isDirectSale ?? item.is_direct_sale),
              totalReturned: 0,
              unitPrice: item.unitPrice,
              totalDeduction: 0,
              orders: [],
              reasons: [],
              returnedByNames: [],
            }
            map.set(item.menuItemId, entry)
          }
          entry.totalReturned += retQty
          entry.totalDeduction += retQty * item.unitPrice
          if (!entry.orders.includes(o.id)) {
            entry.orders.push(o.id)
          }
          if (item.returnReason && !entry.reasons.includes(item.returnReason)) {
            entry.reasons.push(item.returnReason)
          }
          const byName = item.returnedByName ?? item.returned_by_name
          if (byName && !entry.returnedByNames.includes(byName)) {
            entry.returnedByNames.push(byName)
          }
        }
      })
    })

    return Array.from(map.values())
  }, [sessionOrders])

  const handleAddToCart = (item: { id: number; name: string; price: number }) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id)
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c
        )
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          price: item.price,
          quantity: 1,
          note: '',
        },
      ]
    })
  }

  const handleUpdateCartQuantity = (menuItemId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.menuItemId === menuItemId) {
            const newQty = c.quantity + delta
            return newQty > 0 ? { ...c, quantity: newQty } : null
          }
          return c
        })
        .filter(Boolean) as PosCartItem[]
    )
  }

  const handleRemoveFromCart = (menuItemId: number) => {
    setCart((prev) => prev.filter((c) => c.menuItemId !== menuItemId))
  }

  const handleUpdateCartNote = (menuItemId: number, note: string) => {
    setCart((prev) =>
      prev.map((c) => (c.menuItemId === menuItemId ? { ...c, note } : c))
    )
  }

  const groupedPreviewItems = useMemo(() => {
    if (!billPreview?.items) return []
    return groupBillingItems(
      billPreview.items.map((item) => ({
        itemName: item.itemName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal,
      }))
    )
  }, [billPreview])

  const handleSubmitDraftOrder = async () => {
    if (!activeSessionId || cart.length === 0 || isSubmittingOrder) return
    setIsSubmittingOrder(true)
    try {
      const createdOrder = await orderApi.createOrder({
        sessionId: activeSessionId,
        items: cart.map((c) => ({
          menuItemId: c.menuItemId,
          quantity: c.quantity,
          note: c.note.trim() || undefined,
        })),
      })
      toast.success(`Đã gửi Đơn #${createdOrder.id} vào bếp!`)
      setCart([])
      await refetchOrders()
      refetch()
      queryClient.invalidateQueries({ queryKey: ['billPreview', activeSessionId] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
    } catch (err) {
      if (shouldRefreshMenuOnOrderError(err)) {
        void refreshMenu()
      }
      toast.error(getApiErrorMessage(err) || 'Không thể tạo đơn hàng')
    } finally {
      setIsSubmittingOrder(false)
    }
  }

  const handleOpenCheckout = () => {
    if (hasUnfinishedDishes) {
      toast.error(
        'Bàn vẫn còn món chưa hoàn thành (đang chờ, đang xử lý hoặc chưa trả ra bàn). Vui lòng hoàn tất hoặc hủy trước khi thanh toán!',
        { duration: 6000 }
      )
      return
    }
    if (activeSessionId) {
      navigate(`/sessions/${activeSessionId}/checkout`, {
        state: { from: `/tables/${id}`, tableCode: table?.tableCode },
      })
    }
  }

  const handleOpenCloseConfirm = () => {
    if (hasUnfinishedDishes) {
      toast.error(
        'Bàn vẫn còn món chưa hoàn thành (đang chờ, đang xử lý hoặc chưa trả ra bàn). Vui lòng hoàn tất hoặc hủy trước khi đóng phiên!',
        { duration: 6000 }
      )
      return
    }
    setIsCloseConfirmOpen(true)
  }

  // Close session mutation
  const closeSessionMutation = useMutation({
    mutationFn: () => tableApi.closeSession(activeSessionId!),
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ['tableDetail', id] })
      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
      toast.success(`Đã đóng phiên phục vụ ${session.sessionCode || `#${session.id}`} thành công!`)
      navigate('/tables', { replace: true })
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const formatPrice = (val: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(val)
  }

  if (isLoading) {
    return (
      <div className="py-20 text-center text-muted">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        Đang tải thông tin chi tiết bàn...
      </div>
    )
  }

  if (isError || !table) {
    return (
      <div className="py-16 text-center text-status-cancelled flex flex-col items-center gap-3">
        <AlertCircle className="w-8 h-8" />
        <p className="font-semibold text-sm">Không tìm thấy thông tin bàn ăn</p>
        <span className="text-xs text-muted">{getApiErrorMessage(error)}</span>
        <Button variant="outline" size="sm" onClick={() => navigate('/tables')}>
          Quay lại danh sách bàn
        </Button>
      </div>
    )
  }

  const isOccupied = table.realtimeStatus === 'OCCUPIED'
  const isEmpty = table.realtimeStatus === 'EMPTY' && table.isActive
  const transfers = transferHistory?.content || []

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto text-left pb-12">
      {/* Tầng 1: Top Navigation */}
      <div>
        <Link to="/tables" className="inline-block">
          <Button type="button" variant="outline" size="sm" className="h-9 px-3 text-xs font-medium gap-1.5">
            <ArrowLeft className="w-4 h-4 shrink-0" />
            Quay lại Sơ đồ bàn
          </Button>
        </Link>
      </div>

      {/* Tầng 2: Main Table & Session Card (Single Container, Flat) */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="px-4 py-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-text">
                Bàn {table.tableCode}
              </h1>
              {isOccupied ? (
                <Badge variant="cooking">
                  <span className="w-2 h-2 rounded-full bg-status-cooking shrink-0" />
                  Đang có khách
                </Badge>
              ) : isEmpty ? (
                <Badge variant="ready">
                  <span className="w-2 h-2 rounded-full bg-status-ready shrink-0" />
                  Bàn trống
                </Badge>
              ) : (
                <Badge variant="outline" className="text-muted">
                  <span className="w-2 h-2 rounded-full bg-muted shrink-0" />
                  Tạm ngừng phục vụ
                </Badge>
              )}
              {isOccupied && (table.mergedTableCodes?.length ?? 0) > 1 && (
                <Badge variant="outline" className="text-primary border-primary/30 bg-primary/5">
                  <Layers className="w-3 h-3 mr-1 shrink-0" />
                  Nhóm gộp: {table.mergedTableCodes!.join(', ')}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted mt-1">
              {table.area ? `${table.area} • ` : ''}Sức chứa {table.capacity} khách
            </p>
          </div>
        </div>

        {/* Empty State */}
        {isEmpty && (
          <div className="p-6 text-center flex flex-col items-center gap-3">
            <div>
              <h3 className="text-sm font-semibold text-text">Bàn hiện đang trống</h3>
              <p className="text-xs text-muted mt-0.5">
                Mở phiên phục vụ để bắt đầu ghi nhận gọi món cho khách tại bàn này.
              </p>
            </div>
            <Button
              variant="primary"
              onClick={() => openSessionMutation.mutate()}
              isLoading={openSessionMutation.isPending}
              className="h-11 px-5 text-sm font-semibold"
            >
              <Play className="w-4 h-4 mr-1.5 fill-current" />
              Mở phiên phục vụ ngay
            </Button>
          </div>
        )}

        {/* Occupied Session Strip + Actions */}
        {isOccupied && (
          <div className="px-4 py-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-sm font-semibold text-text font-mono">
                  Phiên {sessionDetail?.sessionCode || table?.activeSessionCode || `#${activeSessionId}`}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-muted">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  Mở lúc{' '}
                  {sessionDetail?.openedAt
                    ? new Date(sessionDetail.openedAt).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                    : 'Vừa xong'}
                </span>
                {sessionDetail?.openedByName && (
                  <span className="text-xs text-muted">
                    • {sessionDetail.openedByName}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsReturnModalOpen(true)}
                className="h-9 px-3 text-xs"
              >
                <PackageOpen className="w-3.5 h-3.5 mr-1" />
                Kiểm đồ
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsTransferModalOpen(true)}
                className="h-9 px-3 text-xs"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 mr-1" />
                Chuyển bàn
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsMergeModalOpen(true)}
                className="h-9 px-3 text-xs"
              >
                <Layers className="w-3.5 h-3.5 mr-1" />
                Gộp bàn
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Tầng 3: Nội dung phiên đang phục vụ (Layout POS 2 cột) */}
      {isOccupied && (
        <div className="flex flex-col gap-4">
          {/* Ready Dishes Banner - luôn nổi bật trên cả 2 tab */}
          {allReadyItems.length > 0 && (
            <div className="bg-card border border-border border-l-4 border-l-status-ready rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 flex-1 flex items-center gap-2">
                <span className="font-semibold text-sm text-text">
                  Có {allReadyItems.reduce((s, i) => s + i.quantity, 0)} suất đã xử lý xong
                </span>
                {leftTab !== 'ORDERS' && (
                  <button
                    type="button"
                    onClick={() => setLeftTab('ORDERS')}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Xem chi tiết
                  </button>
                )}
              </div>

              {allReadyItems.length > 1 && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleCompleteAllReady}
                  disabled={isServingAll || servingItemId !== null}
                  className="h-9 px-3 text-xs font-semibold shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4 mr-1.5" />
                  Trả tất cả ({allReadyItems.length} món)
                </Button>
              )}
            </div>
          )}

          {/* Tabs chuyển giữa Thực đơn và Đơn & Tiến độ bếp */}
          <div className="flex items-center gap-2 border-b border-border pb-2">
            <button
              type="button"
              onClick={() => setLeftTab('MENU')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${leftTab === 'MENU'
                ? 'bg-primary text-white'
                : 'bg-card border border-border text-text hover:bg-muted-bg'
                }`}
            >
              <Utensils className="w-3.5 h-3.5" />
              Thực đơn gọi món
            </button>

            <button
              type="button"
              onClick={() => setLeftTab('ORDERS')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${leftTab === 'ORDERS'
                ? 'bg-primary text-white'
                : 'bg-card border border-border text-text hover:bg-muted-bg'
                }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              Theo dõi bàn
              {allReadyItems.length > 0 && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-status-ready text-white">
                  {allReadyItems.length} xong
                </span>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Cột trái: Thực đơn chọn món & Tiến độ đơn */}
            <div className="lg:col-span-7 flex flex-col gap-4 min-w-0">

              {leftTab === 'MENU' ? (
                <PosMenuPanel
                  enabled={isOccupied}
                  cart={cart}
                  onAddToCart={handleAddToCart}
                  onUpdateQuantity={handleUpdateCartQuantity}
                  formatPrice={formatPrice}
                />
              ) : (
                <div className="flex flex-col gap-5">
                  <ReturnedItemsCard items={aggregatedReturnedItems} formatPrice={formatPrice} />

                  {/* Orders & Dishes Progress Section */}
                  <TableOrdersSection
                    orders={sessionOrders}
                    isLoading={isOrdersLoading}
                    servingItemId={servingItemId}
                    isServingAll={isServingAll}
                    formatPrice={formatPrice}
                    onCompleteItem={handleCompleteItem}
                    onSelectCancelTarget={setCancelTarget}
                  />

                  <TransferHistoryCard transfers={transfers} />
                </div>
              )}
            </div>

            <TablePosTicketPanel
              cart={cart}
              onUpdateCartQuantity={handleUpdateCartQuantity}
              onRemoveFromCart={handleRemoveFromCart}
              onUpdateCartNote={handleUpdateCartNote}
              onClearCart={() => setCart([])}
              onSubmitDraftOrder={handleSubmitDraftOrder}
              isSubmittingOrder={isSubmittingOrder}
              hasBillableOrders={hasBillableOrders}
              hasUnfinishedDishes={hasUnfinishedDishes}
              canCheckout={canCheckout}
              isBillPreviewLoading={isBillPreviewLoading}
              isBillPreviewError={isBillPreviewError}
              billPreviewError={billPreviewError}
              billPreview={billPreview}
              groupedPreviewItems={groupedPreviewItems}
              isClosingSession={closeSessionMutation.isPending}
              onOpenCloseConfirm={handleOpenCloseConfirm}
              onOpenCheckout={handleOpenCheckout}
              formatPrice={formatPrice}
            />
          </div>
        </div>
      )}

      {/* Aggregated Item Return Modal */}
      {
        activeSessionId && (
          <TableItemReturnModal
            isOpen={isReturnModalOpen}
            onClose={() => setIsReturnModalOpen(false)}
            sessionId={activeSessionId}
            sessionCode={sessionDetail?.sessionCode}
            tableCode={table?.tableCode}
            onSuccess={() => {
              refetchOrders()
              refetch()
              queryClient.invalidateQueries({ queryKey: ['billPreview', activeSessionId] })
              queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
            }}
          />
        )
      }

      {/* Cancel Order or Item Modal */}
      <CancelItemModal
        isOpen={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelConfirm}
        title={
          cancelTarget?.type === 'ORDER'
            ? `Hủy đơn hàng #${cancelTarget.orderId}`
            : cancelTarget?.itemStatus === 'COOKING'
              ? `Gửi yêu cầu hủy: ${cancelTarget.itemName}`
              : `Hủy món: ${cancelTarget?.itemName || ''}`
        }
        itemName={cancelTarget?.type === 'ITEM' ? cancelTarget.itemName : undefined}
        maxQuantity={cancelTarget?.type === 'ITEM' ? cancelTarget.maxQuantity : undefined}
        isCookingItem={cancelTarget?.type === 'ITEM' && cancelTarget.itemStatus === 'COOKING'}
        isLoading={isCancelling}
      />

      {/* Transfer Modal */}
      {
        table && (
          <TransferTableModal
            isOpen={isTransferModalOpen}
            onClose={() => setIsTransferModalOpen(false)}
            onSuccess={() => {
              refetch()
              queryClient.invalidateQueries({
                queryKey: ['sessionTransfers', activeSessionId],
              })
            }}
            currentTable={table}
            availableEmptyTables={allTablesData?.content || []}
          />
        )
      }

      {/* Merge Tables Modal */}
      {
        table && (
          <MergeTablesModal
            isOpen={isMergeModalOpen}
            onClose={() => setIsMergeModalOpen(false)}
            onSuccess={() => {
              refetch()
              queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
              queryClient.invalidateQueries({ queryKey: ['allTablesList'] })
              queryClient.invalidateQueries({ queryKey: ['sessionOrders', activeSessionId] })
              queryClient.invalidateQueries({ queryKey: ['sessionTransfers', activeSessionId] })
            }}
            currentTable={table}
            allTables={allTablesData?.content || []}
          />
        )
      }

      {/* Modern Center Modal Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isCloseConfirmOpen}
        onClose={() => setIsCloseConfirmOpen(false)}
        onConfirm={() => {
          setIsCloseConfirmOpen(false)
          closeSessionMutation.mutate()
        }}
        isLoading={closeSessionMutation.isPending}
        title={`Xác nhận đóng phiên Bàn ${table?.tableCode}`}
        description={
          <span>
            {hasBillableOrders ? (
              <>
                Phiên phục vụ của <strong className="text-text">Bàn {table?.tableCode}</strong> đang có món phát sinh. Bạn có chắc chắn muốn đóng phiên trực tiếp mà không qua bước lập hóa đơn thanh toán?
              </>
            ) : (
              <>
                Bàn này hiện không có đơn gọi món nào (hoặc đã hủy hết). Bạn có chắc chắn muốn đóng phiên phục vụ cho{' '}
                <strong className="text-text">Bàn {table?.tableCode}</strong> để giải phóng bàn?
              </>
            )}
            <span className="block mt-1 text-[11px] text-muted">
              Lưu ý: Sau khi đóng phiên, bàn sẽ trở về trạng thái trống và sẵn sàng đón lượt khách mới.
            </span>
          </span>
        }
        confirmText="Đóng phiên"
        cancelText="Hủy bỏ"
        variant="warning"
      />
    </div>
  )
}
export default TableDetailPage
