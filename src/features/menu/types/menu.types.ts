import type { CategoryResponse } from './category.types'

export const menuStatuses = ['AVAILABLE', 'TEMPORARILY_UNAVAILABLE', 'DISCONTINUED'] as const
export type MenuStatus = typeof menuStatuses[number]

export interface MenuItemImage {
  id: number
  menuItemId: number
  imageUrl: string
  displayOrder: number
}

export interface MenuAvailability {
  sellable: boolean
  reason: string | null
  requestedQuantity: number
  maxPossibleQuantity: number | null
}

export interface MenuItemReadResponse {
  id: number
  category: CategoryResponse
  taxCategoryId?: number
  tax_category_id?: number
  taxRate?: number
  tax_rate?: number
  stationId?: number | null
  stationName?: string | null
  effectiveStationId?: number | null
  effectiveStationName?: string | null
  name: string
  description: string | null
  price: number
  isFeatured: boolean
  isDirectSale?: boolean
  is_direct_sale?: boolean
  status: MenuStatus
  images: MenuItemImage[]
  availability: MenuAvailability
}

export interface MenuItemWriteRequest {
  categoryId: number
  taxCategoryId?: number
  stationId?: number | null
  name: string
  description: string
  price: number
  isFeatured: boolean
  isDirectSale?: boolean
  is_direct_sale?: boolean
  status?: MenuStatus
}

export interface MenuItemWriteResponse extends Omit<MenuItemWriteRequest, 'description'> {
  id: number
  taxCategoryId?: number
  taxRate?: number
  isDirectSale?: boolean
  is_direct_sale?: boolean
  description: string | null
  status: MenuStatus
}

export interface MenuStatusResponse {
  id: number
  name: string
  status: MenuStatus
  updatedAt: string
}

export interface MenuListParams {
  page: number
  size: number
  categoryId?: number
  status?: MenuStatus
  search?: string
  sort: string
  quantity?: number
  forOrder?: boolean
}

export interface ExcelImportResult {
  totalRows: number
  insertedCount: number
  updatedCount: number
  errorCount: number
  errors: string[]
}
