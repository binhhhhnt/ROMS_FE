import { apiClient } from '@/shared/lib/axios'
import type { ApiResponse } from '@/shared/types/api.types'
import type {
  KitchenStationRequest,
  KitchenStationResponse,
  StationMenuCategoryNode,
} from '@/features/kitchen/types/station.types'

export const stationApi = {
  async getActiveStations(): Promise<KitchenStationResponse[]> {
    const res = await apiClient.get<ApiResponse<KitchenStationResponse[]>>(
      '/api/kitchen/stations'
    )
    return res.data.data ?? []
  },

  async getAllStationsForOwner(): Promise<KitchenStationResponse[]> {
    const res = await apiClient.get<ApiResponse<KitchenStationResponse[]>>(
      '/api/owner/kitchen-stations'
    )
    return res.data.data ?? []
  },

  async createStation(data: KitchenStationRequest): Promise<KitchenStationResponse> {
    const res = await apiClient.post<ApiResponse<KitchenStationResponse>>(
      '/api/owner/kitchen-stations',
      data
    )
    return res.data.data
  },

  async updateStation(
    id: number,
    data: KitchenStationRequest
  ): Promise<KitchenStationResponse> {
    const res = await apiClient.put<ApiResponse<KitchenStationResponse>>(
      `/api/owner/kitchen-stations/${id}`,
      data
    )
    return res.data.data
  },

  async deleteStation(id: number): Promise<void> {
    await apiClient.delete(`/api/owner/kitchen-stations/${id}`)
  },

  async getMenuAssignmentTree(): Promise<StationMenuCategoryNode[]> {
    const res = await apiClient.get<ApiResponse<StationMenuCategoryNode[]>>(
      '/api/owner/kitchen-stations/menu-tree'
    )
    return res.data.data ?? []
  },

  async assignMenuItems(stationId: number, menuItemIds: number[]): Promise<void> {
    await apiClient.put(`/api/owner/kitchen-stations/${stationId}/menu-items`, {
      menuItemIds,
    })
  },
}
