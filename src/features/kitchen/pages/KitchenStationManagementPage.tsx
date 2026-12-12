import { useState } from 'react'
import { Monitor, Pencil, Plus, RefreshCw, ShieldCheck, Power, UtensilsCrossed } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Badge } from '@/shared/components/ui/badge'
import { getApiErrorMessage } from '@/shared/lib/axios'
import {
  useDeleteKitchenStation,
  useOwnerKitchenStations,
  useSaveKitchenStation,
} from '@/features/kitchen/hooks/useKitchenStations'
import { KitchenStationFormModal } from '@/features/kitchen/components/KitchenStationFormModal'
import { KitchenStationAssignMenuModal } from '@/features/kitchen/components/KitchenStationAssignMenuModal'
import type {
  KitchenStationRequest,
  KitchenStationResponse,
} from '@/features/kitchen/types/station.types'

export function KitchenStationManagementPage() {
  const { data: stations = [], isLoading, isFetching, refetch } = useOwnerKitchenStations()
  const saveStation = useSaveKitchenStation()
  const deleteStation = useDeleteKitchenStation()

  const [editor, setEditor] = useState<KitchenStationResponse | 'create' | null>(null)
  const [assigningStation, setAssigningStation] = useState<KitchenStationResponse | null>(null)
  const [confirmDeactivate, setConfirmDeactivate] = useState<KitchenStationResponse | null>(null)
  const [confirmActivate, setConfirmActivate] = useState<KitchenStationResponse | null>(null)

  const activeCount = stations.filter((s) => s.isActive).length

  const handleSave = async (data: KitchenStationRequest) => {
    const id = editor && editor !== 'create' ? editor.id : undefined
    await saveStation.mutateAsync({ id, data })
    toast.success(id !== undefined ? 'Đã cập nhật trạm bếp.' : 'Đã thêm trạm bếp mới.')
    setEditor(null)
  }

  const handleDeactivate = async (station: KitchenStationResponse) => {
    try {
      await deleteStation.mutateAsync(station.id)
      toast.success(
        `Đã ngừng hoạt động trạm "${station.name}". Các danh mục/món thuộc trạm này đã chuyển về trạm mặc định.`
      )
      setConfirmDeactivate(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  const handleActivate = async (station: KitchenStationResponse) => {
    try {
      await saveStation.mutateAsync({
        id: station.id,
        data: {
          name: station.name,
          code: station.code,
          isActive: true,
          version: station.version,
        },
      })
      toast.success(`Đã kích hoạt lại trạm "${station.name}".`)
      setConfirmActivate(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-2xl border border-border shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Monitor className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-primary">Quản lý Trạm bếp (KDS)</h1>
          </div>
          <p className="text-sm text-muted">
            Cấu hình các trạm (Bếp nóng, Bếp lạnh, Quầy Bar...) và máy in riêng cho từng trạm.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
          <Button type="button" onClick={() => setEditor('create')}>
            <Plus className="w-4 h-4 mr-1.5" />
            Thêm trạm
          </Button>
        </div>
      </div>

      {/* Mode info banner */}
      <div className="rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 text-xs text-text flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          {activeCount <= 1 ? (
            <span>
              <strong>Chế độ 1 KDS đang bật tự động:</strong> Toàn bộ món đi qua trạm mặc định, màn hình KDS ẩn bộ chọn trạm để giữ giao diện gọn nhất. Thêm trạm mới nếu muốn tách nhiều KDS.
            </span>
          ) : (
            <span>
              <strong>Chế độ nhiều KDS ({activeCount} trạm đang hoạt động):</strong> Bấm nút{' '}
              <strong>Gán món</strong> ở từng trạm bên dưới để chọn theo nhóm danh mục hoặc từng món cụ thể. Mỗi màn KDS có thể chọn 1 hoặc nhiều trạm.
            </span>
          )}
        </div>
      </div>

      {/* Station Table */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-muted-bg/40 animate-pulse rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface/50 border-b border-border text-muted font-bold tracking-wider uppercase text-[11px]">
                  <th className="py-3.5 px-4 w-20 text-center">STT</th>
                  <th className="py-3.5 px-4">Tên trạm</th>
                  <th className="py-3.5 px-4">Mã trạm</th>
                  <th className="py-3.5 px-4 w-36 text-center">Trạng thái</th>
                  <th className="py-3.5 px-4 w-44 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {stations.map((station, index) => (
                  <tr key={station.id} className="hover:bg-surface/20 transition-colors">
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-surface font-mono font-bold text-primary text-xs border border-border">
                        {index + 1}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-text">{station.name}</span>
                        {station.isDefault && (
                          <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px]">
                            <ShieldCheck className="w-3 h-3 mr-1" />
                            Mặc định
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-muted">{station.code}</td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${station.isActive
                          ? 'bg-status-ready/15 text-status-ready'
                          : 'bg-muted-bg text-muted'
                          }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${station.isActive ? 'bg-status-ready' : 'bg-muted'
                            }`}
                        />
                        {station.isActive ? 'Hoạt động' : 'Ngừng hoạt động'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!station.isActive}
                          title="Gán món cho trạm"
                          onClick={() => setAssigningStation(station)}
                          className="h-8 px-2.5 text-xs"
                        >
                          <UtensilsCrossed className="w-3.5 h-3.5 mr-1 text-accent" />
                          Gán món
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title="Chỉnh sửa trạm"
                          onClick={() => setEditor(station)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={station.isDefault}
                          title={
                            station.isDefault
                              ? 'Không thể ngừng hoạt động trạm mặc định'
                              : station.isActive
                                ? 'Ngừng hoạt động trạm'
                                : 'Kích hoạt lại trạm'
                          }
                          onClick={() =>
                            station.isActive
                              ? setConfirmDeactivate(station)
                              : setConfirmActivate(station)
                          }
                        >
                          <Power
                            className={`w-4 h-4 ${
                              station.isActive ? 'text-status-completed' : 'text-muted'
                            }`}
                          />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {editor && (
        <KitchenStationFormModal
          station={editor === 'create' ? null : editor}
          onClose={() => setEditor(null)}
          onSave={handleSave}
        />
      )}

      {/* Assign Menu Items Modal */}
      {assigningStation && (
        <KitchenStationAssignMenuModal
          station={assigningStation}
          onClose={() => setAssigningStation(null)}
        />
      )}

      {/* Deactivate Confirmation */}
      {confirmDeactivate && (
        <div className="fixed inset-0 z-50 bg-primary/40 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-primary">
              Ngừng hoạt động trạm "{confirmDeactivate.name}"?
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              Các danh mục và món đang gán vào trạm này sẽ tự động quay về trạm mặc định. Các món đã đặt trước đó vẫn giữ nguyên trạm cũ.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDeactivate(null)}
                disabled={deleteStation.isPending}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => void handleDeactivate(confirmDeactivate)}
                disabled={deleteStation.isPending}
              >
                {deleteStation.isPending ? 'Đang xử lý...' : 'Xác nhận ngừng'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Activate Confirmation */}
      {confirmActivate && (
        <div className="fixed inset-0 z-50 bg-primary/40 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-primary">
              Kích hoạt lại trạm "{confirmActivate.name}"?
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              Trạm bếp sẽ hoạt động trở lại và có thể gán danh mục hoặc món ăn.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmActivate(null)}
                disabled={saveStation.isPending}
              >
                Hủy
              </Button>
              <Button
                type="button"
                onClick={() => void handleActivate(confirmActivate)}
                disabled={saveStation.isPending}
              >
                {saveStation.isPending ? 'Đang xử lý...' : 'Kích hoạt lại'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
