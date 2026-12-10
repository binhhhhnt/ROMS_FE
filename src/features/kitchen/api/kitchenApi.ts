import { apiClient } from '@/shared/lib/axios'
import { resolveLocalPrintConfig } from '@/shared/utils/localPrintSettings'
import type { ApiResponse, PageResponse } from '@/shared/types/api.types'
import type {
  KitchenOrderResponse,
  KitchenCancelRequestItem,
  MenuItemReadItem,
  MenuItemAvailabilityStatus,
  MenuItemStatusResponse,
  CategoryItem,
} from '@/features/kitchen/types/kitchen.types'
import type {
  OrderItemResponse,
  OrderItemStatus,
  OrderStatus,
} from '@/features/ordering/types/ordering.types'

function buildStationQuery(stationIds?: number[]): string {
  if (!stationIds || stationIds.length === 0) return ''
  return `stationIds=${stationIds.join(',')}`
}

export const kitchenApi = {
  async getKitchenOrders(
    status?: OrderStatus,
    stationIds?: number[]
  ): Promise<KitchenOrderResponse[]> {
    const params = new URLSearchParams()
    if (status) params.append('status', status)
    if (stationIds && stationIds.length > 0) {
      params.append('stationIds', stationIds.join(','))
    }
    const res = await apiClient.get<ApiResponse<KitchenOrderResponse[]>>(
      `/api/kitchen/orders${params.toString() ? `?${params.toString()}` : ''}`
    )
    return res.data.data
  },

  async getKitchenOrderById(id: number): Promise<KitchenOrderResponse> {
    const res = await apiClient.get<ApiResponse<KitchenOrderResponse>>(
      `/api/kitchen/orders/${id}`
    )
    return res.data.data
  },

  async cookAll(id: number, stationIds?: number[]): Promise<KitchenOrderResponse> {
    const q = buildStationQuery(stationIds)
    const res = await apiClient.post<ApiResponse<KitchenOrderResponse>>(
      `/api/kitchen/orders/${id}/cook-all${q ? `?${q}` : ''}`
    )
    return res.data.data
  },

  async readyAll(id: number, stationIds?: number[]): Promise<KitchenOrderResponse> {
    const q = buildStationQuery(stationIds)
    const res = await apiClient.post<ApiResponse<KitchenOrderResponse>>(
      `/api/kitchen/orders/${id}/ready-all${q ? `?${q}` : ''}`
    )
    return res.data.data
  },

  async printReadyTicket(id: number, stationIds?: number[]): Promise<void> {
    const q = buildStationQuery(stationIds)
    const { printerName, paperSize } = resolveLocalPrintConfig('KITCHEN_READY')
    await apiClient.post(`/api/kitchen/orders/${id}/print-ready${q ? `?${q}` : ''}`, {
      printerName: printerName || null,
      paperSize,
    })
  },

  async printOrderTicket(id: number, stationIds?: number[]): Promise<void> {
    const q = buildStationQuery(stationIds)
    const { printerName, paperSize } = resolveLocalPrintConfig('KITCHEN_ORDER')
    await apiClient.post(`/api/kitchen/orders/${id}/print-order${q ? `?${q}` : ''}`, {
      printerName: printerName || null,
      paperSize,
    })
  },

  async updateOrderItemStatus(
    orderId: number,
    itemId: number,
    status: OrderItemStatus,
    quantity?: number
  ): Promise<OrderItemResponse> {
    const res = await apiClient.patch<ApiResponse<OrderItemResponse>>(
      `/api/kitchen/orders/${orderId}/items/${itemId}/status`,
      quantity !== undefined ? { status, quantity } : { status }
    )
    return res.data.data
  },

  async getMenuItems(
    categoryId?: number,
    page = 0,
    size = 100
  ): Promise<PageResponse<MenuItemReadItem>> {
    const params = new URLSearchParams()
    if (categoryId) params.append('categoryId', categoryId.toString())
    params.append('page', page.toString())
    params.append('size', size.toString())

    const res = await apiClient.get<ApiResponse<PageResponse<MenuItemReadItem>>>(
      `/api/menu-items?${params.toString()}`
    )
    return res.data.data
  },

  async updateMenuStatus(
    id: number,
    status: MenuItemAvailabilityStatus
  ): Promise<MenuItemStatusResponse> {
    const res = await apiClient.patch<ApiResponse<MenuItemStatusResponse>>(
      `/api/menu-items/${id}/status`,
      { status }
    )
    return res.data.data
  },

  async getCategories(): Promise<PageResponse<CategoryItem>> {
    const res = await apiClient.get<ApiResponse<PageResponse<CategoryItem>>>(
      '/api/categories?size=100'
    )
    return res.data.data
  },

  async getPendingCancelRequests(stationIds?: number[]): Promise<KitchenCancelRequestItem[]> {
    const q = buildStationQuery(stationIds)
    const res = await apiClient.get<ApiResponse<KitchenCancelRequestItem[]>>(
      `/api/kitchen/cancel-requests${q ? `?${q}` : ''}`
    )
    return res.data.data
  },

  async approveCancelRequest(itemId: number): Promise<OrderItemResponse> {
    const res = await apiClient.patch<ApiResponse<OrderItemResponse>>(
      `/api/kitchen/cancel-requests/${itemId}/approve`
    )
    return res.data.data
  },

  async rejectCancelRequest(itemId: number, reason?: string): Promise<OrderItemResponse> {
    const res = await apiClient.patch<ApiResponse<OrderItemResponse>>(
      `/api/kitchen/cancel-requests/${itemId}/reject`,
      reason ? { reason } : {}
    )
    return res.data.data
  },
}
