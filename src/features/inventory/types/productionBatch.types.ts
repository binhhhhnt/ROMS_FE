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
  actualYield: number | null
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

export interface BatchInputRequest {
  ingredientId: number
  actualQuantity: number
}

export interface CreateProductionBatchRequest {
  preparationId: number
  scaleFactor?: number
  expectedYield?: number
  note?: string
  inputs?: BatchInputRequest[]
}

export interface CompleteProductionBatchRequest {
  actualYield: number
  note?: string
  inputs?: BatchInputRequest[]
}

export interface ProductionBatchFilterParams {
  status?: ProductionBatchStatus
  preparationId?: number
  page?: number
  size?: number
  sort?: string
}
