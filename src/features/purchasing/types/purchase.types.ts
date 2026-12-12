export interface PurchaseItemResponse {
  id: number
  ingredientId: number
  ingredientName: string
  unit: string
  quantity: number
  subtotal: number
  adjustmentReason?: string | null
  createdAt: string
  updatedAt: string
}

export type PurchaseStatus = 'ACTIVE' | 'CANCELLED'

export interface PurchaseResponse {
  id: number
  purchaseDate: string
  totalAmount: number
  createdById?: number | null
  createdByName?: string | null
  note?: string | null
  status: PurchaseStatus
  cancelledAt?: string | null
  cancelledById?: number | null
  cancelledByName?: string | null
  cancelReason?: string | null
  createdAt: string
  updatedAt: string
}

export interface PurchaseDetailResponse {
  id: number
  purchaseDate: string
  totalAmount: number
  createdById?: number | null
  createdByName?: string | null
  note?: string | null
  status: PurchaseStatus
  cancelledAt?: string | null
  cancelledById?: number | null
  cancelledByName?: string | null
  cancelReason?: string | null
  items: PurchaseItemResponse[]
  createdAt: string
  updatedAt: string
}

export interface PurchaseItemRequest {
  ingredientId: number
  quantity: number
  subtotal: number
}

export interface CreatePurchaseRequest {
  purchaseDate: string
  note?: string
  items: PurchaseItemRequest[]
}

export interface UpdatePurchaseItemRequest {
  quantity: number
  subtotal: number
  reason?: string
}

export interface CancelPurchaseRequest {
  cancelReason: string
}

export interface PurchaseFilterParams {
  fromDate?: string
  toDate?: string
  page?: number
  size?: number
  sort?: string
}
