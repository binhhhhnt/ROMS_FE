import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'

import { tableApi } from '@/features/tables/api/tableApi'
import { kitchenApi } from '@/features/kitchen/api/kitchenApi'
import { subscribeToTopic } from '@/shared/lib/stomp'
import { TableCard } from '@/features/tables/components/TableCard'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/utils/cn'

const SELECTED_AREA_STORAGE_KEY = 'roms_tables_selected_area'

function readStoredAreaId(): number | 'all' {
  try {
    const raw = window.sessionStorage.getItem(SELECTED_AREA_STORAGE_KEY)
    if (!raw || raw === 'all') return 'all'
    const parsed = Number(raw)
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 'all'
  } catch {
    return 'all'
  }
}

export function TablesOverviewPage() {
  const navigate = useNavigate()
  const [selectedAreaId, setSelectedAreaId] = useState<number | 'all'>(readStoredAreaId)

  const handleSelectArea = (areaId: number | 'all') => {
    setSelectedAreaId(areaId)
    try {
      window.sessionStorage.setItem(SELECTED_AREA_STORAGE_KEY, String(areaId))
    } catch {
      // ignore storage errors in restricted contexts
    }
  }

  const {
    data: tablesData,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['tablesOverview'],
    queryFn: () => tableApi.getTables({ size: 100 }),
    refetchInterval: 30000,
    staleTime: 0,
    refetchOnMount: 'always',
  })

  const { data: areas = [], refetch: refetchAreas } = useQuery({
    queryKey: ['tableAreas'],
    queryFn: () => tableApi.getAreas(),
  })

  const {
    data: readyKitchenOrders = [],
    isFetching: isFetchingReadyOrders,
    refetch: refetchReadyOrders,
  } = useQuery({
    queryKey: ['readyDishesPanelOrders'],
    queryFn: () => kitchenApi.getKitchenOrders(),
    staleTime: 5000,
    refetchInterval: 30000,
    refetchOnMount: 'always',
  })

  useEffect(() => {
    const unsub = subscribeToTopic('/topic/kitchen/orders', () => {
      refetchReadyOrders()
      refetch()
    })
    return () => unsub()
  }, [refetch, refetchReadyOrders])

  const isRefreshing = isFetching || isFetchingReadyOrders
  const handleRefresh = () => {
    refetch()
    refetchAreas()
    refetchReadyOrders()
  }

  const tables = tablesData?.content || []
  const activeAreas = useMemo(() => areas.filter((a) => a.isActive), [areas])

  useEffect(() => {
    if (
      selectedAreaId !== 'all' &&
      areas.length > 0 &&
      !activeAreas.some((a) => a.id === selectedAreaId)
    ) {
      handleSelectArea('all')
    }
  }, [selectedAreaId, areas.length, activeAreas])

  const readyCountByTableId = useMemo(() => {
    const map: Record<number, number> = {}
    readyKitchenOrders.forEach((order) => {
      const readyCount = order.items
        .filter((i) => i.status === 'READY')
        .reduce((sum, i) => sum + i.quantity, 0)
      if (readyCount > 0) {
        map[order.tableId] = (map[order.tableId] || 0) + readyCount
      }
    })
    return map
  }, [readyKitchenOrders])

  const filteredTables = useMemo(() => {
    if (selectedAreaId === 'all') return tables
    return tables.filter((t) => t.areaId === selectedAreaId)
  }, [tables, selectedAreaId])

  const spatialLayout = useMemo(() => {
    if (selectedAreaId === 'all') return null
    const placed = filteredTables.filter(
      (t) => t.gridRow != null && t.gridCol != null
    )
    if (placed.length === 0) return null

    const unplaced = filteredTables.filter(
      (t) => t.gridRow == null || t.gridCol == null
    )
    const maxCol = Math.max(...placed.map((t) => t.gridCol!))
    const colCount = Math.max(1, maxCol + 1)

    return { placed, unplaced, colCount }
  }, [selectedAreaId, filteredTables])

  const tablesByAreaId = useMemo(() => {
    const map = new Map<number, typeof tables>()
    for (const area of activeAreas) {
      map.set(area.id, [])
    }
    for (const table of tables) {
      if (table.areaId != null && map.has(table.areaId)) {
        map.get(table.areaId)!.push(table)
      }
    }
    return map
  }, [tables, activeAreas])

  const mergeGroupIndexBySessionId = useMemo(() => {
    const sessionIds = Array.from(
      new Set(
        tables
          .filter(
            (t) =>
              t.isActive &&
              t.realtimeStatus === 'OCCUPIED' &&
              (t.mergedTableCodes?.length ?? 0) > 1 &&
              t.activeSessionId != null
          )
          .map((t) => t.activeSessionId!)
      )
    ).sort((a, b) => a - b)

    const map: Record<number, number> = {}
    sessionIds.forEach((id, idx) => {
      map[id] = idx
    })
    return map
  }, [tables])

  const renderAutoGrid = (list: typeof tables) => (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
      {list.map((table) => (
        <TableCard
          key={table.id}
          table={table}
          readyItemsCount={readyCountByTableId[table.id] || 0}
          mergeGroupIndex={
            table.activeSessionId != null
              ? mergeGroupIndexBySessionId[table.activeSessionId]
              : undefined
          }
          onSelect={(t) => navigate(`/tables/${t.id}`)}
        />
      ))}
    </div>
  )

  return (
    <div className="flex flex-col gap-4">
      {/* Top Header + Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <h1 className="text-xl font-bold tracking-tight text-text">
            Sơ đồ bàn phục vụ
          </h1>

          <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-accent/25 border border-accent shrink-0" />
              Trống
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-status-completed shrink-0" />
              Có khách
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-muted/60 shrink-0" />
              Ngưng phục vụ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0" />
              Có món chờ trả
            </span>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="h-9 px-3 text-xs self-start sm:self-auto shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          Làm mới
        </Button>
      </div>

      {/* Horizontal Area Tab Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => handleSelectArea('all')}
          className={cn(
            'px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border shrink-0 cursor-pointer',
            selectedAreaId === 'all'
              ? 'bg-primary text-white border-primary'
              : 'bg-card text-text border-border hover:bg-muted-bg/60'
          )}
        >
          Tất cả
        </button>
        {activeAreas.map((area) => (
          <button
            key={area.id}
            type="button"
            onClick={() => handleSelectArea(area.id)}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border shrink-0 cursor-pointer',
              selectedAreaId === area.id
                ? 'bg-primary text-white border-primary'
                : 'bg-card text-text border-border hover:bg-muted-bg/60'
            )}
          >
            {area.name}
          </button>
        ))}
      </div>

      {/* POS Table Grid */}
      {isLoading ? (
        <div className="py-16 text-center text-muted">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          Đang tải sơ đồ bàn...
        </div>
      ) : selectedAreaId === 'all' ? (
        activeAreas.length === 0 ? (
          <div className="py-16 text-center text-muted bg-card border border-border rounded-lg text-sm">
            Chưa có khu vực nào đang hoạt động.
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {activeAreas.map((area) => {
              const areaTables = tablesByAreaId.get(area.id) || []
              return (
                <section key={area.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                  <h2 className="text-sm font-bold text-text">{area.name}</h2>
                  {areaTables.length === 0 ? (
                    <p className="text-xs text-muted py-2">Chưa có bàn</p>
                  ) : (
                    renderAutoGrid(areaTables)
                  )}
                </section>
              )
            })}
          </div>
        )
      ) : filteredTables.length === 0 ? (
        <div className="py-16 text-center text-muted bg-card border border-border rounded-lg text-sm">
          Chưa có bàn nào trong khu vực này.
        </div>
      ) : spatialLayout ? (
        <div className="flex flex-col gap-5">
          <div className="overflow-x-auto pb-2">
            <div
              className="grid gap-3 w-fit mx-auto"
              style={{
                gridTemplateColumns: `repeat(${spatialLayout.colCount}, minmax(84px, 132px))`,
              }}
            >
              {spatialLayout.placed.map((table) => (
                <div
                  key={table.id}
                  style={{
                    gridRow: table.gridRow! + 1,
                    gridColumn: table.gridCol! + 1,
                  }}
                >
                  <TableCard
                    table={table}
                    readyItemsCount={readyCountByTableId[table.id] || 0}
                    mergeGroupIndex={
                      table.activeSessionId != null
                        ? mergeGroupIndexBySessionId[table.activeSessionId]
                        : undefined
                    }
                    onSelect={(t) => navigate(`/tables/${t.id}`)}
                  />
                </div>
              ))}
            </div>
          </div>

          {spatialLayout.unplaced.length > 0 && (
            <div className="flex flex-col gap-2.5 pt-3 border-t border-border">
              <span className="text-xs font-medium text-muted">
                Chưa xếp vị trí ({spatialLayout.unplaced.length})
              </span>
              {renderAutoGrid(spatialLayout.unplaced)}
            </div>
          )}
        </div>
      ) : (
        renderAutoGrid(filteredTables)
      )}
    </div>
  )
}

export default TablesOverviewPage
