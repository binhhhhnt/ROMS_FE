import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Monitor, Printer, RefreshCw } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { settingsApi } from '@/features/settings/api/settingsApi'
import {
  getFallbackPaperSize,
  getPairedAgentId,
  setFallbackPaperSize,
  setPairedAgentId,
  type PaperSize,
} from '@/shared/utils/localPrintSettings'

const ROLE_LABELS: Record<string, string> = {
  CASHIER: 'Hóa đơn & Tạm tính',
  KITCHEN_ORDER: 'Order bếp',
  KITCHEN_READY: 'Ra món',
}

export function LocalPrinterSettingsSection() {
  const [pairedAgentId, setPairedAgentState] = useState<string>(() => getPairedAgentId())
  const [fallbackPaperSize, setFallbackPaperState] = useState<PaperSize>(() =>
    getFallbackPaperSize()
  )

  const {
    data: printAgentStatus,
    isFetching: isRefreshingStatus,
    refetch: refetchPrintAgentStatus,
  } = useQuery({
    queryKey: ['print-agent-status'],
    queryFn: () => settingsApi.getPrintAgentStatus(),
    refetchInterval: 15000,
  })

  const agents = printAgentStatus?.agents ?? []
  const legacyPrinters = printAgentStatus?.printers ?? []

  const handlePairedAgentChange = (val: string) => {
    setPairedAgentState(val)
    setPairedAgentId(val)
  }

  const handleFallbackPaperChange = (val: PaperSize) => {
    setFallbackPaperState(val)
    setFallbackPaperSize(val)
  }

  return (
    <div className="space-y-6">
      <Card className="border-border shadow-sm">
        <CardHeader className="bg-surface/30 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Printer className="w-5 h-5 text-primary" />
              <div>
                <CardTitle className="text-lg">Trạng thái Print Agent & Máy in</CardTitle>
                <CardDescription>
                  Toàn bộ việc thêm máy in, chọn khổ giấy, gán Trạm bếp và In thử được cấu hình trực tiếp trong app ROMS Print Agent trên Windows
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {printAgentStatus?.online ? (
                <Badge
                  variant="outline"
                  className="text-xs text-emerald-700 border-emerald-300 bg-emerald-50"
                >
                  Print Agent: Online ({agents.length || 1} máy)
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="text-xs text-amber-700 border-amber-300 bg-amber-50"
                >
                  Print Agent: Offline (dùng in trình duyệt)
                </Badge>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => refetchPrintAgentStatus()}
                disabled={isRefreshingStatus}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 mr-1.5 ${isRefreshingStatus ? 'animate-spin' : ''}`}
                />
                Làm mới
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-5">
          {agents.length === 0 ? (
            <div className="p-6 rounded-lg border border-dashed border-border text-center text-xs text-text-secondary space-y-1">
              <p className="font-medium text-text">Hiện chưa có ROMS Print Agent nào kết nối.</p>
              <p>
                Mở ứng dụng <strong>ROMS Print Agent</strong> ở khay hệ thống Windows để thêm máy in và bấm <strong>Lưu &amp; Kết nối</strong>.
              </p>
              {legacyPrinters.length > 0 && (
                <p className="pt-2 text-text-secondary">
                  Máy in đã đồng bộ: {legacyPrinters.join(', ')}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {agents.map((agent) => (
                <div
                  key={agent.agentId}
                  className="p-4 rounded-xl border border-border bg-surface/20 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Monitor className="w-4 h-4 text-primary" />
                      <span className="font-semibold text-sm text-text">{agent.agentId}</span>
                    </div>
                    <Badge
                      variant="outline"
                      className="text-xs text-emerald-700 border-emerald-300 bg-emerald-50"
                    >
                      CONNECTED
                    </Badge>
                  </div>

                  {agent.printers.length === 0 ? (
                    <p className="text-xs text-text-secondary italic">
                      Agent này chưa cấu hình máy in nào trong phần Quản lý máy in.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {agent.printers.map((p) => {
                        const roleText =
                          p.role === 'STATION'
                            ? `Trạm: ${p.stationName || p.stationCode}`
                            : ROLE_LABELS[p.role] || p.role
                        return (
                          <div
                            key={`${agent.agentId}-${p.printerId}-${p.role}-${p.stationCode || ''}`}
                            className="p-3 rounded-lg border border-border bg-surface flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-text truncate">{p.name}</p>
                              <p className="text-xs text-text-secondary">
                                {roleText} • Khổ {p.paperSize || 'K80'}
                              </p>
                            </div>
                            <Badge
                              variant="outline"
                              className={
                                p.online
                                  ? 'text-[11px] text-emerald-700 border-emerald-300 bg-emerald-50'
                                  : 'text-[11px] text-red-700 border-red-300 bg-red-50'
                              }
                            >
                              {p.online ? 'Online' : 'Không thấy'}
                            </Badge>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Optional device pairing & offline browser fallback */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border/60">
            <div>
              <label className="block text-xs font-medium text-text mb-1">
                Ưu tiên in qua Print Agent (khi quán có từ 2 PC trở lên):
              </label>
              <select
                value={pairedAgentId}
                onChange={(e) => handlePairedAgentChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-surface border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">-- Tự động chọn Agent phù hợp --</option>
                {agents.map((a) => (
                  <option key={a.agentId} value={a.agentId}>
                    {a.agentId}
                  </option>
                ))}
                {pairedAgentId && !agents.some((a) => a.agentId === pairedAgentId) && (
                  <option value={pairedAgentId}>{pairedAgentId} (Offline)</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-text mb-1">
                Khổ giấy dự phòng khi in bằng trình duyệt (lúc Agent Offline):
              </label>
              <select
                value={fallbackPaperSize}
                onChange={(e) => handleFallbackPaperChange(e.target.value as PaperSize)}
                className="w-full px-3 py-2 text-sm bg-surface border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="K80">Khổ K80 (80mm)</option>
                <option value="K58">Khổ K58 (58mm)</option>
                <option value="A5">Khổ A5</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
