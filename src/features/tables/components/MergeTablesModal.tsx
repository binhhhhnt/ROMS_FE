import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Check, Layers, Users, X } from 'lucide-react'
import { toast } from 'sonner'

import { tableApi } from '@/features/tables/api/tableApi'
import type { TableItem } from '@/features/tables/types/table.types'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/utils/cn'

interface MergeTablesModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  currentTable: TableItem | null
  allTables: TableItem[]
}

export function MergeTablesModal({
  isOpen,
  onClose,
  onSuccess,
  currentTable,
  allTables,
}: MergeTablesModalProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setSelectedIds([])
    }
  }, [isOpen])

  const candidateTables = useMemo(() => {
    if (!currentTable) return []
    return allTables.filter(
      (t) =>
        t.id !== currentTable.id &&
        t.isActive &&
        t.realtimeStatus !== 'OUT_OF_SERVICE' &&
        t.activeSessionId !== currentTable.activeSessionId &&
        !(t.mergedTableCodes && t.mergedTableCodes.length > 1)
    )
  }, [allTables, currentTable])

  const tablesByArea = useMemo(() => {
    const groups = new Map<string, TableItem[]>()
    for (const t of candidateTables) {
      const areaName = t.area?.trim() || 'Khu vực khác'
      const list = groups.get(areaName) || []
      list.push(t)
      groups.set(areaName, list)
    }
    return Array.from(groups.entries())
  }, [candidateTables])

  const existingGroupCodes = useMemo(() => {
    if (!currentTable) return []
    if (currentTable.mergedTableCodes && currentTable.mergedTableCodes.length > 0) {
      return currentTable.mergedTableCodes
    }
    return [currentTable.primaryTableCode || currentTable.tableCode]
  }, [currentTable])

  const selectedCodes = useMemo(
    () => candidateTables.filter((t) => selectedIds.includes(t.id)).map((t) => t.tableCode),
    [candidateTables, selectedIds]
  )

  if (!isOpen || !currentTable || !currentTable.activeSessionId) return null

  const toggleTable = (tableId: number) => {
    setSelectedIds((prev) =>
      prev.includes(tableId) ? prev.filter((id) => id !== tableId) : [...prev, tableId]
    )
  }

  const handleConfirm = async () => {
    if (selectedIds.length === 0) {
      toast.error('Vui lòng chọn ít nhất một bàn để gộp')
      return
    }

    setIsSubmitting(true)
    try {
      await tableApi.mergeTables(currentTable.activeSessionId!, selectedIds)
      const mergedNames = candidateTables
        .filter((t) => selectedIds.includes(t.id))
        .map((t) => t.tableCode)
        .join(', ')
      toast.success(`Đã gộp bàn ${mergedNames} vào phiên Bàn ${currentTable.tableCode}!`)
      onSuccess()
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in-50 duration-200">
      <div className="bg-card border border-border shadow-2xl rounded-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-surface/30 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent/15 text-accent flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-text">
                Gộp bàn vào Bàn {currentTable.primaryTableCode || currentTable.tableCode}
              </h2>
              <span className="text-[11px] text-muted">
                Chọn bàn trống hoặc bàn đang có khách theo khu vực để gộp chung phiên
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Merged Group Preview Strip */}
        <div className="px-6 py-2.5 border-b border-border bg-surface/50 flex flex-wrap items-center gap-1.5 shrink-0">
          <span className="text-sm font-semibold text-text mr-1">Bàn trong nhóm gộp:</span>
          {existingGroupCodes.map((code, idx) => (
            <span
              key={`existing-${code}`}
              className={cn(
                'inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold',
                idx === 0
                  ? 'bg-primary text-white'
                  : 'bg-status-completed/15 text-status-completed border border-status-completed/30'
              )}
            >
              {code}
            </span>
          ))}
          {selectedCodes.map((code) => (
            <span
              key={`selected-${code}`}
              className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-accent/15 text-accent border border-accent/40"
            >
              {code}
            </span>
          ))}
        </div>

        {/* Body */}
          <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4 text-left">
            {tablesByArea.length === 0 ? (
              <div className="p-3 bg-status-cancelled/10 border border-status-cancelled/20 text-status-cancelled rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Không có bàn khả dụng nào để gộp thêm.</span>
              </div>
            ) : (
              tablesByArea.map(([areaName, areaTables]) => (
                <div key={areaName} className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-muted uppercase tracking-wide">
                    {areaName}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {areaTables.map((t) => {
                      const isSelected = selectedIds.includes(t.id)
                      const isOccupied = t.realtimeStatus === 'OCCUPIED'
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleTable(t.id)}
                          className={cn(
                            'relative flex flex-col items-start gap-1 rounded-xl border-2 p-2.5 text-left transition-all cursor-pointer',
                            isSelected
                              ? 'border-primary bg-primary/10'
                              : 'border-border bg-surface/40 hover:border-accent/60'
                          )}
                        >
                          <div className="flex items-center justify-between w-full gap-1">
                            <span className="text-sm font-bold text-text">{t.tableCode}</span>
                            <span
                              className={cn(
                                'w-4 h-4 rounded-full border flex items-center justify-center shrink-0',
                                isSelected
                                  ? 'bg-primary border-primary text-white'
                                  : 'border-border bg-card'
                              )}
                            >
                              {isSelected && <Check className="w-2.5 h-2.5" />}
                            </span>
                          </div>
                          <div className="flex items-center justify-between w-full text-[11px]">
                            <span className="inline-flex items-center gap-1 text-muted">
                              <Users className="w-3 h-3" />
                              {t.capacity}
                            </span>
                            <span
                              className={cn(
                                'font-medium',
                                isOccupied ? 'text-status-completed' : 'text-accent'
                              )}
                            >
                              {isOccupied ? 'Có khách' : 'Trống'}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))
            )}

            <p className="text-[11px] text-muted leading-relaxed">
              * Lưu ý: Đơn hàng của các bàn được chọn (nếu có) sẽ được gộp chung vào phiên hiện tại. Khi thanh toán xong, toàn bộ bàn trong nhóm sẽ tự động trở về trống.
            </p>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-border flex items-center justify-between gap-3 bg-surface/20 shrink-0">
            <span className="text-xs text-muted">
              Đã chọn: <strong className="text-text">{selectedIds.length}</strong> bàn
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
                Hủy bỏ
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={isSubmitting}
                disabled={selectedIds.length === 0 || isSubmitting}
                onClick={handleConfirm}
              >
                Lưu gộp bàn
              </Button>
            </div>
          </div>
        </div>
      </div>
      )
}
