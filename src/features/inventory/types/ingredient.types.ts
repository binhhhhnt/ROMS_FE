export type StockStatus = 'NORMAL' | 'LOW' | 'OUT_OF_STOCK'
export type IngredientType = 'RAW' | 'PREPARATION'

export interface IngredientResponse {
  id: number
  name: string
  unit: string
  ingredientType: IngredientType
  expectedYield: number | null
  currentStock: number
  minimumStock: number | null
  isActive: boolean
  stockStatus: StockStatus
  createdAt: string
  updatedAt: string
}

export interface CreateIngredientRequest {
  name: string
  unit: string
  minimumStock?: number | null
  ingredientType?: IngredientType
  expectedYield?: number | null
}

export interface UpdateIngredientRequest {
  name: string
  unit: string
  minimumStock?: number | null
  expectedYield?: number | null
}

export interface IngredientFilterParams {
  isActive?: boolean
  ingredientType?: IngredientType
  search?: string
  page?: number
  size?: number
  sort?: string
}

export interface PreparationRecipeItemDto {
  id: number
  inputIngredientId: number
  inputIngredientName: string
  inputIngredientUnit: string
  inputIngredientType: IngredientType
  quantityRequired: number
}

export interface PreparationRecipeResponse {
  preparationId: number
  preparationName: string
  unit: string
  expectedYield: number | null
  items: PreparationRecipeItemDto[]
}

export interface UpdatePreparationRecipeRequest {
  items: Array<{
    inputIngredientId: number
    quantityRequired: number
  }>
}

export interface ExcelImportResult {
  totalRows: number
  insertedCount: number
  updatedCount: number
  errorCount: number
  errors: string[]
}
