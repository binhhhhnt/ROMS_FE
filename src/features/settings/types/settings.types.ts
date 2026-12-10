export interface RestaurantSettingResponse {
  id: number
  menuPriceIncludesVat: boolean
  menu_price_includes_vat?: boolean
  restaurantName?: string
  restaurant_name?: string
  address?: string
  phone?: string
  receiptFooter?: string
  receipt_footer?: string
  printReadyTicket?: boolean
  print_ready_ticket?: boolean
  printKitchenOrderTicket?: boolean
  print_kitchen_order_ticket?: boolean
  qrOrderingEnabled?: boolean
  qr_ordering_enabled?: boolean
  createdAt?: string
  updatedAt?: string
  updated_at?: string
}

export interface UpdateSettingRequest {
  menuPriceIncludesVat: boolean
  menu_price_includes_vat?: boolean
  restaurantName?: string
  restaurant_name?: string
  address?: string
  phone?: string
  receiptFooter?: string
  receipt_footer?: string
  printReadyTicket?: boolean
  print_ready_ticket?: boolean
  printKitchenOrderTicket?: boolean
  print_kitchen_order_ticket?: boolean
  qrOrderingEnabled?: boolean
  qr_ordering_enabled?: boolean
}

export interface TaxCategoryResponse {
  id: number
  rate: number
  createdAt: string
  updatedAt: string
}

export interface TaxCategoryRequest {
  rate: number
}
