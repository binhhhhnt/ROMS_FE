import type {
  OrderStatus,
  OrderItemResponse,
  OrderItemStatus,
} from '@/features/ordering/types/ordering.types'

export interface KitchenOrderResponse {
  id: number
  sessionId: number
  tableId: number
  tableCode: string
  status: OrderStatus
  items: OrderItemResponse[]
  createdAt: string
  updatedAt: string
}

export interface UpdateOrderItemStatusRequest {
  status: OrderItemStatus
}

export type MenuItemAvailabilityStatus =
  | 'AVAILABLE'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'DISCONTINUED'

export interface MenuItemImage {
  id: number
  imageUrl: string
  isPrimary: boolean
  displayOrder: number
}

export interface CategoryItem {
  id: number
  name: string
  description?: string
  displayOrder?: number
}

export interface MenuItemReadItem {
  id: number
  name: string
  description?: string | null
  price: number
  status: MenuItemAvailabilityStatus
  isFeatured?: boolean
  stationId?: number | null
  stationName?: string | null
  effectiveStationId?: number | null
  effectiveStationName?: string | null
  category?: CategoryItem | null
  images: MenuItemImage[]
  availability?: {
    sellable: boolean
    reason?: string | null
    maxPossibleQuantity?: number | null
  }
}

export interface UpdateMenuStatusRequest {
  status: MenuItemAvailabilityStatus
}

export interface MenuItemStatusResponse {
  id: number
  name: string
  status: MenuItemAvailabilityStatus
  updatedAt: string
}

export interface KitchenCancelRequestItem {
  orderItemId: number
  orderId: number
  tableId: number | null
  tableCode: string | null
  menuItemId: number | null
  menuItemName: string
  stationId?: number | null
  stationName?: string | null
  currentQuantity: number
  cancelRequestQuantity: number
  reason: string | null
  requestedByName: string | null
  requestedAt: string | null
}
