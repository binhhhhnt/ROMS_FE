export interface KitchenStationResponse {
  id: number
  name: string
  code: string
  printerName: string | null
  isDefault: boolean
  isActive: boolean
  version: number
  createdAt: string
  updatedAt: string
}

export interface KitchenStationRequest {
  name: string
  code: string
  printerName?: string | null
  isActive?: boolean
  version?: number
}

export interface StationMenuItemNode {
  id: number
  name: string
  effectiveStationId: number | null
  effectiveStationName: string | null
}

export interface StationMenuCategoryNode {
  id: number
  name: string
  items: StationMenuItemNode[]
}
