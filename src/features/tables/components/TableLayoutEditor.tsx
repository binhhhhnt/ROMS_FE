import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, RotateCcw, Save, Trash2, Users, X } from 'lucide-react'
import { toast } from 'sonner'

import { tableApi } from '@/features/tables/api/tableApi'
import type { AreaItem, TableItem } from '@/features/tables/types/table.types'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/utils/cn'

const GRID_COLS = 8
const DEFAULT_ROWS = 3

type GridPosition = { row: number; col: number } | null

interface TableLayoutEditorProps {
  tables: TableItem[]
  areas: AreaItem[]
}

function buildInitialPositions(areaTables: TableItem[]): Record<number, GridPosition> {
  const map: Record<number, GridPosition> = {}
  for (const t of areaTables) {
    if (t.gridRow != null && t.gridCol != null) {
      map[t.id] = { row: t.gridRow, col: t.gridCol }
    } else {
      map[t.id] = null
    }
  }
  return map
}

function getMinRowCount(positions: Record<number, GridPosition>): number {
  let maxRow = -1
  for (const pos of Object.values(positions)) {
    if (pos && pos.row > maxRow) maxRow = pos.row
  }
  return Math.max(DEFAULT_ROWS, maxRow + 1)
}

export function TableLayoutEditor({ tables, areas }: TableLayoutEditorProps) {
  const queryClient = useQueryClient()
  const activeAreas = useMemo(() => areas.filter((a) => a.isActive), [areas])

  const [selectedAreaId, setSelectedAreaId] = useState<number | null>(
    () => activeAreas[0]?.id ?? null
  )
  const [positions, setPositions] = useState<Record<number, GridPosition>>({})
  const [rowCount, setRowCount] = useState<number>(DEFAULT_ROWS)
  const [isDirty, setIsDirty] = useState(false)
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null)
  const [draggedTableId, setDraggedTableId] = useState<number | null>(null)

  // Keep selectedAreaId valid if areas load asynchronously
  useEffect(() => {
    if (activeAreas.length === 0) {
      setSelectedAreaId(null)
      return
    }
    if (selectedAreaId == null || !activeAreas.some((a) => a.id === selectedAreaId)) {
      setSelectedAreaId(activeAreas[0].id)
    }
  }, [activeAreas, selectedAreaId])

  const areaTables = useMemo(() => {
    if (selectedAreaId == null) return []
    return tables.filter((t) => t.areaId === selectedAreaId)
  }, [tables, selectedAreaId])

  // Sync draft from server only when not dirty (protects in-progress edits from background refetch)
  useEffect(() => {
    if (isDirty) return
    const next = buildInitialPositions(areaTables)
    setPositions(next)
    setRowCount(getMinRowCount(next))
    setSelectedTableId(null)
  }, [areaTables, isDirty])

  const saveLayoutMutation = useMutation({
    mutationFn: () => {
      if (selectedAreaId == null) throw new Error('No area selected')
      const items = areaTables.map((t) => {
        const pos = positions[t.id] ?? null
        return {
          tableId: t.id,
          gridRow: pos ? pos.row : null,
          gridCol: pos ? pos.col : null,
        }
      })
      return tableApi.updateLayout({ areaId: selectedAreaId, items })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
      setIsDirty(false)
      setSelectedTableId(null)
      toast.success('Đã lưu bố cục sơ đồ bàn!')
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const handleSelectArea = (areaId: number) => {
    if (areaId === selectedAreaId) return
    if (isDirty && !window.confirm('Bạn có thay đổi chưa lưu ở khu vực này. Chuyển khu vực và bỏ thay đổi?')) {
      return
    }
    setIsDirty(false)
    setSelectedAreaId(areaId)
  }

  const handleReset = () => {
    const next = buildInitialPositions(areaTables)
    setPositions(next)
    setRowCount(getMinRowCount(next))
    setIsDirty(false)
    setSelectedTableId(null)
  }

  const placeTableAt = (tableId: number, targetRow: number, targetCol: number) => {
    setPositions((prev) => {
      const next = { ...prev }
      const currentPos = prev[tableId] ?? null
      const occupantEntry = Object.entries(prev).find(
        ([id, pos]) => Number(id) !== tableId && pos?.row === targetRow && pos?.col === targetCol
      )
      if (occupantEntry) {
        const occupantId = Number(occupantEntry[0])
        next[occupantId] = currentPos
      }
      next[tableId] = { row: targetRow, col: targetCol }
      return next
    })
    setIsDirty(true)
    setSelectedTableId(null)
  }

  const unplaceTable = (tableId: number) => {
    setPositions((prev) => {
      if (!prev[tableId]) return prev
      return { ...prev, [tableId]: null }
    })
    setIsDirty(true)
    setSelectedTableId(null)
  }

  const handleTableClick = (tableId: number) => {
    if (selectedTableId === null) {
      setSelectedTableId(tableId)
      return
    }
    if (selectedTableId === tableId) {
      setSelectedTableId(null)
      return
    }
    const targetPos = positions[tableId] ?? null
    if (targetPos) {
      placeTableAt(selectedTableId, targetPos.row, targetPos.col)
    } else {
      // Target is in unplaced tray: just switch selection
      setSelectedTableId(tableId)
    }
  }

  const handleEmptyCellClick = (row: number, col: number) => {
    if (selectedTableId === null) return
    placeTableAt(selectedTableId, row, col)
  }

  const canRemoveLastRow = useMemo(() => {
    if (rowCount <= 1) return false
    const lastRowIndex = rowCount - 1
    return !Object.values(positions).some((pos) => pos?.row === lastRowIndex)
  }, [rowCount, positions])

  const cellTableMap = useMemo(() => {
    const map = new Map<string, TableItem>()
    for (const t of areaTables) {
      const pos = positions[t.id]
      if (pos) {
        map.set(`${pos.row}:${pos.col}`, t)
      }
    }
    return map
  }, [areaTables, positions])

  const unplacedTables = useMemo(
    () => areaTables.filter((t) => !positions[t.id]),
    [areaTables, positions]
  )

  if (activeAreas.length === 0) {
    return (
      <div className="py-12 text-center text-muted bg-card border border-border rounded-lg text-sm">
        Chưa có khu vực nào đang hoạt động. Vui lòng tạo khu vực trước khi sắp xếp sơ đồ.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Area tabs + Save controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-card border border-border rounded-lg p-3.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          {activeAreas.map((area) => (
            <button
              key={area.id}
              type="button"
              onClick={() => handleSelectArea(area.id)}
              className={cn(
                'px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                selectedAreaId === area.id
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface text-text border-border hover:bg-muted-bg/60'
              )}
            >
              {area.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRowCount((c) => c + 1)}
            className="h-8 px-2.5 text-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Thêm hàng
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canRemoveLastRow}
            onClick={() => setRowCount((c) => Math.max(1, c - 1))}
            className="h-8 px-2.5 text-xs"
          >
            <Trash2 className="w-3.5 h-3.5 mr-1" />
            Xóa hàng cuối
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!isDirty || saveLayoutMutation.isPending}
            onClick={handleReset}
            className="h-8 px-2.5 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" />
            Hủy thay đổi
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={!isDirty || saveLayoutMutation.isPending}
            onClick={() => saveLayoutMutation.mutate()}
            className="h-8 px-3 text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5 mr-1" />
            {saveLayoutMutation.isPending ? 'Đang lưu...' : 'Lưu bố cục'}
          </Button>
        </div>
      </div>

      {/* Hint */}
      <p className="text-xs text-muted">
        Kéo thả bàn vào ô lưới, hoặc <strong className="text-text">chạm chọn bàn</strong> rồi{' '}
        <strong className="text-text">chạm vào ô trống</strong> để đặt vị trí. Ô để trống sẽ thành lối đi trên sơ đồ phục vụ.
      </p>

      {/* Main Editor: Unplaced Tray + 8-col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
        {/* Unplaced Tray */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            if (draggedTableId != null) {
              unplaceTable(draggedTableId)
              setDraggedTableId(null)
            }
          }}
          onClick={() => {
            if (selectedTableId != null && positions[selectedTableId]) {
              unplaceTable(selectedTableId)
            }
          }}
          className={cn(
            'bg-card border border-border rounded-lg p-3.5 min-h-[140px]',
            selectedTableId != null && positions[selectedTableId] && 'border-dashed border-accent cursor-pointer'
          )}
        >
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-text">
              Bàn chưa xếp ({unplacedTables.length})
            </span>
          </div>

          {unplacedTables.length === 0 ? (
            <p className="text-xs text-muted py-4 text-center">
              Tất cả bàn trong khu vực đã được xếp lên sơ đồ.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {unplacedTables.map((table) => {
                const isSelected = selectedTableId === table.id
                return (
                  <button
                    key={table.id}
                    type="button"
                    draggable
                    onDragStart={() => setDraggedTableId(table.id)}
                    onDragEnd={() => setDraggedTableId(null)}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleTableClick(table.id)
                    }}
                    className={cn(
                      'flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-all cursor-grab active:cursor-grabbing bg-accent/10 border-accent/40 text-text hover:border-accent',
                      isSelected && 'ring-2 ring-primary border-primary'
                    )}
                  >
                    <span>{table.tableCode}</span>
                    <span className="text-[11px] text-muted">({table.capacity})</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* 8-Column Spatial Grid */}
        <div className="bg-card border border-border rounded-lg p-3.5 overflow-x-auto">
          <div
            className="grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${GRID_COLS}, minmax(76px, 1fr))`,
            }}
          >
            {Array.from({ length: rowCount }).map((_, rowIdx) =>
              Array.from({ length: GRID_COLS }).map((__, colIdx) => {
                const table = cellTableMap.get(`${rowIdx}:${colIdx}`)
                if (table) {
                  const isSelected = selectedTableId === table.id
                  return (
                    <div
                      key={`${rowIdx}-${colIdx}`}
                      draggable
                      onDragStart={() => setDraggedTableId(table.id)}
                      onDragEnd={() => setDraggedTableId(null)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (draggedTableId != null && draggedTableId !== table.id) {
                          placeTableAt(draggedTableId, rowIdx, colIdx)
                        }
                        setDraggedTableId(null)
                      }}
                      onClick={() => handleTableClick(table.id)}
                      className={cn(
                        'relative flex flex-col items-center justify-center gap-1 rounded-lg border-2 p-2 min-h-[78px] select-none transition-all cursor-grab active:cursor-grabbing bg-accent/10 border-accent/40 text-accent hover:border-accent',
                        isSelected && 'ring-2 ring-primary border-primary'
                      )}
                    >
                      <button
                        type="button"
                        title="Đưa về khay chưa xếp"
                        onClick={(e) => {
                          e.stopPropagation()
                          unplaceTable(table.id)
                        }}
                        className="absolute top-1 right-1 w-4 h-4 rounded-full bg-card border border-border text-muted hover:text-status-cancelled flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                      <span className="text-sm sm:text-base font-bold text-text leading-tight truncate max-w-full">
                        {table.tableCode}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-muted">
                        <Users className="w-3 h-3" />
                        {table.capacity}
                      </span>
                    </div>
                  )
                }

                return (
                  <button
                    key={`${rowIdx}-${colIdx}`}
                    type="button"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      if (draggedTableId != null) {
                        placeTableAt(draggedTableId, rowIdx, colIdx)
                        setDraggedTableId(null)
                      }
                    }}
                    onClick={() => handleEmptyCellClick(rowIdx, colIdx)}
                    aria-label={`Ô trống hàng ${rowIdx + 1} cột ${colIdx + 1}`}
                    className={cn(
                      'min-h-[78px] rounded-lg border border-dashed transition-colors flex items-center justify-center text-[10px]',
                      selectedTableId != null
                        ? 'border-accent/60 bg-accent/5 hover:bg-accent/15 text-accent cursor-pointer'
                        : 'border-border/70 bg-surface/40 text-muted/40'
                    )}
                  >
                    {selectedTableId != null ? '+' : ''}
                  </button>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
