export type ProductionBatchStatus = 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export interface BatchInputDto {
  id: number
  ingredientId: number
  ingredientName: string
  unit: string
  actualQuantity: number
}

export interface ProductionBatchResponse {
  id: number
  batchCode: string
  preparationId: number
  preparationName: string
  preparationUnit: string
  status: ProductionBatchStatus
  expectedYield: number
  note: string | null
  createdById: number | null
  createdByName: string | null
  completedById: number | null
  completedByName: string | null
  createdAt: string
  completedAt: string | null
  updatedAt: string
  inputs: BatchInputDto[]
}

export interface CreateProductionBatchRequest {
  preparationId: number
  targetYield: number
  note?: string
}

export interface CompleteProductionBatchRequest {
  note?: string
}

export interface ProductionBatchFilterParams {
  status?: ProductionBatchStatus
  preparationId?: number
  page?: number
  size?: number
  sort?: string
}
