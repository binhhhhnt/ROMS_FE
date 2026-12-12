export interface TransferHistoryEntry {
  id: number
  transferredAt: string
  fromTableCode: string
  toTableCode: string
  transferredByName?: string | null
}

interface TransferHistoryCardProps {
  transfers: TransferHistoryEntry[]
}

export function TransferHistoryCard({ transfers }: TransferHistoryCardProps) {
  if (transfers.length === 0) return null

  return (
    <div className="bg-card border border-teal-700/60 rounded-lg overflow-hidden">
      <div className="px-4 py-3 sm:px-5 border-b border-teal-700 bg-teal-700">
        <h3 className="text-sm font-bold text-white">
          Lịch sử chuyển bàn
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface/60 border-b border-border text-muted font-medium">
            <tr>
              <th className="py-2.5 px-4 sm:px-5">Thời gian</th>
              <th className="py-2.5 px-3">Từ bàn</th>
              <th className="py-2.5 px-3">Đến bàn</th>
              <th className="py-2.5 px-4 sm:px-5">Nhân viên</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {transfers.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 px-4 sm:px-5 text-muted font-mono">
                  {new Date(item.transferredAt).toLocaleTimeString('vi-VN')}
                </td>
                <td className="py-2.5 px-3 font-medium text-text">
                  Bàn {item.fromTableCode}
                </td>
                <td className="py-2.5 px-3 font-semibold text-primary">
                  Bàn {item.toTableCode}
                </td>
                <td className="py-2.5 px-4 sm:px-5 text-muted">
                  {item.transferredByName || 'Hệ thống'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
