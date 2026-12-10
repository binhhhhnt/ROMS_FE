export interface DashboardOverviewResponse {
  totalRevenue: number
  totalExpenses: number
  totalPurchases: number
  netProfit: number
  completedOrdersCount: number
  cancelledOrdersCount: number
  activeSessionsCount: number
  lowStockIngredientsCount: number
  startDate: string
  endDate: string
}

export interface BestSellingDishResponse {
  menuItemId: number
  menuItemName: string
  quantitySold: number
  totalRevenue: number
}

export interface DailyRevenueExpenseResponse {
  date: string
  revenue: number
  expenses: number
  purchases: number
  netProfit: number
}

export interface DashboardFilterParams {
  startDate?: string
  endDate?: string
  limit?: number
}

export type CancelReturnEventType = 'ALL' | 'CANCELLED' | 'RETURN_COOKED' | 'RETURN_DIRECT'

export interface CancelReturnAuditItem {
  orderItemId: number
  orderId: number
  sessionId: number
  sessionCode: string
  tableName: string
  menuItemName: string
  isDirectSale: boolean
  eventType: Exclude<CancelReturnEventType, 'ALL'>
  quantity: number
  unitPrice: number
  lossAmount: number
  reason: string | null
  actorName: string
  occurredAt: string
}

export interface CancelReturnAuditSummary {
  totalCancelledAmount: number
  totalCancelledQty: number
  totalReturnedAmount: number
  totalReturnedQty: number
  cookedReturnedAmount: number
  cookedReturnedQty: number
  directReturnedAmount: number
  directReturnedQty: number
  cancelReturnRatePercent: number
  topReason: string | null
  topReasonCount: number
}

export interface CancelReturnAuditPageResponse {
  summary: CancelReturnAuditSummary
  items: CancelReturnAuditItem[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}
