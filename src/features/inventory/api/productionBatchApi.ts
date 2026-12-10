import { apiClient } from '@/shared/lib/axios'
import type { ApiResponse, PageResponse } from '@/shared/types/api.types'
import type {
  CompleteProductionBatchRequest,
  CreateProductionBatchRequest,
  ProductionBatchFilterParams,
  ProductionBatchResponse,
} from '@/features/inventory/types/productionBatch.types'

export const productionBatchApi = {
  async getBatches(
    params?: ProductionBatchFilterParams
  ): Promise<PageResponse<ProductionBatchResponse>> {
    const searchParams = new URLSearchParams()
    if (params?.status) {
      searchParams.append('status', params.status)
    }
    if (params?.preparationId !== undefined) {
      searchParams.append('preparationId', String(params.preparationId))
    }
    if (params?.page !== undefined) {
      searchParams.append('page', String(params.page))
    }
    if (params?.size !== undefined) {
      searchParams.append('size', String(params.size))
    }
    if (params?.sort) {
      searchParams.append('sort', params.sort)
    }
    const queryStr = searchParams.toString()
    const res = await apiClient.get<ApiResponse<PageResponse<ProductionBatchResponse>>>(
      `/api/production-batches${queryStr ? `?${queryStr}` : ''}`
    )
    return res.data.data
  },

  async createBatch(request: CreateProductionBatchRequest): Promise<ProductionBatchResponse> {
    const res = await apiClient.post<ApiResponse<ProductionBatchResponse>>(
      '/api/production-batches',
      request
    )
    return res.data.data
  },

  async completeBatch(
    id: number,
    request: CompleteProductionBatchRequest
  ): Promise<ProductionBatchResponse> {
    const res = await apiClient.post<ApiResponse<ProductionBatchResponse>>(
      `/api/production-batches/${id}/complete`,
      request
    )
    return res.data.data
  },

  async cancelBatch(id: number): Promise<ProductionBatchResponse> {
    const res = await apiClient.post<ApiResponse<ProductionBatchResponse>>(
      `/api/production-batches/${id}/cancel`
    )
    return res.data.data
  },
}
