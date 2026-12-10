import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { stationApi } from '@/features/kitchen/api/stationApi'
import type { KitchenStationRequest } from '@/features/kitchen/types/station.types'

export const STATION_QUERY_KEYS = {
  active: ['kitchen', 'stations', 'active'] as const,
  ownerAll: ['owner', 'kitchen-stations'] as const,
  menuTree: ['owner', 'kitchen-stations', 'menu-tree'] as const,
}

export function useActiveKitchenStations(enabled = true) {
  return useQuery({
    queryKey: STATION_QUERY_KEYS.active,
    queryFn: () => stationApi.getActiveStations(),
    enabled,
    staleTime: 60_000,
  })
}

export function useOwnerKitchenStations() {
  return useQuery({
    queryKey: STATION_QUERY_KEYS.ownerAll,
    queryFn: () => stationApi.getAllStationsForOwner(),
    staleTime: 30_000,
  })
}

export function useSaveKitchenStation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: KitchenStationRequest }) =>
      id !== undefined ? stationApi.updateStation(id, data) : stationApi.createStation(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STATION_QUERY_KEYS.ownerAll })
      queryClient.invalidateQueries({ queryKey: STATION_QUERY_KEYS.active })
      queryClient.invalidateQueries({ queryKey: STATION_QUERY_KEYS.menuTree })
      queryClient.invalidateQueries({ queryKey: ['menu-items'] })
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
    },
  })
}

export function useDeleteKitchenStation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => stationApi.deleteStation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STATION_QUERY_KEYS.ownerAll })
      queryClient.invalidateQueries({ queryKey: STATION_QUERY_KEYS.active })
      queryClient.invalidateQueries({ queryKey: STATION_QUERY_KEYS.menuTree })
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      queryClient.invalidateQueries({ queryKey: ['menu-items'] })
    },
  })
}

export function useStationMenuTree(enabled = true) {
  return useQuery({
    queryKey: STATION_QUERY_KEYS.menuTree,
    queryFn: () => stationApi.getMenuAssignmentTree(),
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useAssignStationMenuItems() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ stationId, menuItemIds }: { stationId: number; menuItemIds: number[] }) =>
      stationApi.assignMenuItems(stationId, menuItemIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STATION_QUERY_KEYS.menuTree })
      queryClient.invalidateQueries({ queryKey: ['menu-items'] })
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
    },
  })
}
