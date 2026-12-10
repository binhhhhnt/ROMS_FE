import { useState } from 'react'
import { Check, Layers, Monitor, ShieldCheck, X } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/utils/cn'
import type { KitchenStationResponse } from '@/features/kitchen/types/station.types'

interface KdsStationPickerModalProps {
  stations: KitchenStationResponse[]
  selectedStationIds: number[]
  hasPickedStation: boolean
  required: boolean
  onSelect: (selection: number[] | 'ALL') => void
  onClose?: () => void
}

export function KdsStationPickerModal({
  stations,
  selectedStationIds,
  hasPickedStation,
  required,
  onSelect,
  onClose,
}: KdsStationPickerModalProps) {
  const initialMode: 'ALL' | 'SPECIFIC' | null = !hasPickedStation
    ? null
    : selectedStationIds.length === 0
      ? 'ALL'
      : 'SPECIFIC'

  const [mode, setMode] = useState<'ALL' | 'SPECIFIC' | null>(initialMode)
  const [pickedIds, setPickedIds] = useState<number[]>(
    hasPickedStation ? selectedStationIds : []
  )

  const handleSelectAllMode = () => {
    setMode('ALL')
    setPickedIds([])
  }

  const handleToggleStation = (stationId: number) => {
    setMode('SPECIFIC')
    setPickedIds((prev) =>
      prev.includes(stationId)
        ? prev.filter((id) => id !== stationId)
        : [...prev, stationId]
    )
  }

  const canConfirm =
    mode === 'ALL' || (mode === 'SPECIFIC' && pickedIds.length > 0)

  const handleConfirm = () => {
    if (!canConfirm) return
    onSelect(mode === 'ALL' ? 'ALL' : pickedIds)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/50 backdrop-blur-xs"
      onClick={() => {
        if (!required && onClose) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="kds-station-picker-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-left"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border p-5 bg-surface/40">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h2 id="kds-station-picker-title" className="text-base font-bold text-primary">
                {required ? 'Chọn trạm làm việc cho màn KDS này' : 'Đổi trạm bếp (KDS)'}
              </h2>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                {required
                  ? 'Thiết bị này chưa gắn trạm. Vui lòng chọn chế độ hiển thị bên dưới (lưu trên trình duyệt).'
                  : 'Chọn "Tất cả trạm" hoặc tích chọn 1 hay nhiều trạm bếp.'}
              </p>
            </div>
          </div>
          {!required && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
          {/* Top standalone option: All Stations */}
          <button
            type="button"
            onClick={handleSelectAllMode}
            className={cn(
              'w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-left transition-all cursor-pointer',
              mode === 'ALL'
                ? 'border-primary bg-primary/8 shadow-xs'
                : 'border-border bg-card hover:border-accent/60 hover:bg-surface/40'
            )}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-accent shrink-0" />
                <span className="font-bold text-sm text-text">
                  Tất cả trạm (Expo / Dồn trạm)
                </span>
              </div>
              <p className="text-[11px] text-muted mt-0.5">
                Hiển thị toàn bộ món của mọi trạm (không chọn kèm trạm lẻ bên dưới).
              </p>
            </div>
            <span
              className={cn(
                'w-5 h-5 rounded-full border flex items-center justify-center shrink-0',
                mode === 'ALL'
                  ? 'bg-primary border-primary text-white'
                  : 'border-border bg-card'
              )}
            >
              {mode === 'ALL' && <Check className="w-3 h-3" />}
            </span>
          </button>

          {/* Separator */}
          <div className="flex items-center gap-2 pt-1">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Hoặc chọn 1 hoặc nhiều trạm
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>

          {/* Individual stations (multi-select checkboxes) */}
          <div className="space-y-2">
            {stations.map((st) => {
              const checked = mode === 'SPECIFIC' && pickedIds.includes(st.id)
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleToggleStation(st.id)}
                  className={cn(
                    'w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-left transition-all cursor-pointer',
                    checked
                      ? 'border-primary bg-primary/8 shadow-xs'
                      : 'border-border bg-card hover:border-accent/60 hover:bg-surface/40'
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-text truncate">{st.name}</span>
                      {st.isDefault && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary">
                          <ShieldCheck className="w-3 h-3" />
                          Mặc định
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-muted mt-0.5">{st.code}</p>
                  </div>
                  <span
                    className={cn(
                      'w-5 h-5 rounded border flex items-center justify-center shrink-0',
                      checked
                        ? 'bg-primary border-primary text-white'
                        : 'border-border bg-card'
                    )}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-4 bg-surface/30">
          {!required && onClose && (
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
          )}
          <Button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className={required ? 'w-full' : ''}
          >
            Xác nhận trạm
          </Button>
        </div>
      </div>
    </div>
  )
}
