import { apiClient } from '@/shared/lib/axios'
import type { ApiResponse } from '@/shared/types/api.types'
import type {
  DailyRevenueExpenseResponse,
  DashboardOverviewResponse,
  BestSellingDishResponse,
  CancelReturnAuditPageResponse,
  CancelReturnEventType,
} from '@/features/dashboard/types/dashboard.types'

export const reportApi = {
  async getDailyTrends(startDate?: string, endDate?: string): Promise<DailyRevenueExpenseResponse[]> {
    const params = new URLSearchParams()
    if (startDate) params.append('startDate', startDate)
    if (endDate) params.append('endDate', endDate)

    const res = await apiClient.get<ApiResponse<DailyRevenueExpenseResponse[]>>(
      `/api/dashboard/trends${params.toString() ? `?${params.toString()}` : ''}`
    )
    return res.data.data
  },

  async getOverview(startDate?: string, endDate?: string): Promise<DashboardOverviewResponse> {
    const params = new URLSearchParams()
    if (startDate) params.append('startDate', startDate)
    if (endDate) params.append('endDate', endDate)

    const res = await apiClient.get<ApiResponse<DashboardOverviewResponse>>(
      `/api/dashboard/overview${params.toString() ? `?${params.toString()}` : ''}`
    )
    return res.data.data
  },

  async getBestSellingDishes(
    startDate?: string,
    endDate?: string,
    limit = 20
  ): Promise<BestSellingDishResponse[]> {
    const params = new URLSearchParams()
    if (startDate) params.append('startDate', startDate)
    if (endDate) params.append('endDate', endDate)
    if (limit) params.append('limit', limit.toString())

    const res = await apiClient.get<ApiResponse<BestSellingDishResponse[]>>(
      `/api/dashboard/best-selling${params.toString() ? `?${params.toString()}` : ''}`
    )
    return res.data.data
  },

  async exportReportExcel(startDate?: string, endDate?: string): Promise<Blob> {
    const params = new URLSearchParams()
    if (startDate) params.append('startDate', startDate)
    if (endDate) params.append('endDate', endDate)

    const res = await apiClient.get(
      `/api/dashboard/export${params.toString() ? `?${params.toString()}` : ''}`,
      { responseType: 'blob' }
    )
    return res.data
  },

  async getCancelReturnAudit(options: {
    startDate?: string
    endDate?: string
    type?: CancelReturnEventType
    keyword?: string
    page?: number
    size?: number
  }): Promise<CancelReturnAuditPageResponse> {
    const params = new URLSearchParams()
    if (options.startDate) params.append('startDate', options.startDate)
    if (options.endDate) params.append('endDate', options.endDate)
    if (options.type) params.append('type', options.type)
    if (options.keyword?.trim()) params.append('keyword', options.keyword.trim())
    params.append('page', String(options.page ?? 0))
    params.append('size', String(options.size ?? 50))

    const res = await apiClient.get<ApiResponse<CancelReturnAuditPageResponse>>(
      `/api/dashboard/cancel-return-audit?${params.toString()}`
    )
    return res.data.data
  },
}
