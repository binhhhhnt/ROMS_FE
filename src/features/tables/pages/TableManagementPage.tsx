import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Filter, LayoutGrid, List, MapPin, Plus, Power, RefreshCw, Search, Settings2 } from 'lucide-react'
import { toast } from 'sonner'

import { tableApi } from '@/features/tables/api/tableApi'
import type { TableItem } from '@/features/tables/types/table.types'
import { TableModal } from '@/features/tables/components/TableModal'
import { AreaManagementModal } from '@/features/tables/components/AreaManagementModal'
import { TableLayoutEditor } from '@/features/tables/components/TableLayoutEditor'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Badge } from '@/shared/components/ui/badge'
import { cn } from '@/shared/utils/cn'

export function TableManagementPage() {
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState<'list' | 'layout'>('list')
  const [selectedAreaId, setSelectedAreaId] = useState<number | ''>('')
  const [selectedActiveFilter, setSelectedActiveFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [search, setSearch] = useState<string>('')

  const [isTableModalOpen, setIsTableModalOpen] = useState(false)
  const [isAreaModalOpen, setIsAreaModalOpen] = useState(false)
  const [tableToEdit, setTableToEdit] = useState<TableItem | null>(null)
  const [statusTargetTable, setStatusTargetTable] = useState<TableItem | null>(null)

  const {
    data: tablesData,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['tablesOverview'],
    queryFn: () => tableApi.getTables({ size: 100 }),
    staleTime: 0,
    refetchOnMount: 'always',
  })

  const { data: areas = [], refetch: refetchAreas } = useQuery({
    queryKey: ['tableAreas'],
    queryFn: () => tableApi.getAreas(),
  })

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      tableApi.updateTableStatus(id, isActive),
    onSuccess: (table) => {
      queryClient.invalidateQueries({ queryKey: ['tablesOverview'] })
      toast.success(`Bàn ${table.tableCode} đã ${table.isActive ? 'hoạt động' : 'tạm tắt'}!`)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const handleRefresh = () => {
    refetch()
    refetchAreas()
  }

  const tables = tablesData?.content || []

  const filteredTables = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    return tables.filter((t) => {
      if (selectedAreaId && t.areaId !== selectedAreaId) return false
      if (selectedActiveFilter === 'active' && !t.isActive) return false
      if (selectedActiveFilter === 'inactive' && t.isActive) return false
      if (keyword && !t.tableCode.toLowerCase().includes(keyword)) return false
      return true
    })
  }, [tables, selectedAreaId, selectedActiveFilter, search])

  const handleConfirmToggleStatus = () => {
    if (!statusTargetTable) return
    toggleStatusMutation.mutate(
      { id: statusTargetTable.id, isActive: !statusTargetTable.isActive },
      {
        onSettled: () => setStatusTargetTable(null),
      }
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-border">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-text">
            Quản lý bàn &amp; khu vực
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Thiết lập danh sách bàn ăn, sức chứa, khu vực phục vụ và trạng thái hoạt động.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isFetching}
            className="h-9 px-3 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAreaModalOpen(true)}
            className="h-9 px-3 text-xs font-medium"
          >
            <MapPin className="w-3.5 h-3.5 mr-1.5" />
            Quản lý khu vực
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setTableToEdit(null)
              setIsTableModalOpen(true)
            }}
            className="h-9 px-3.5 text-xs font-semibold"
          >
            <Plus className="w-4 h-4 mr-1" />
            Thêm bàn mới
          </Button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('list')}
          className={cn(
            'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
            activeTab === 'list'
              ? 'bg-primary text-white'
              : 'bg-card text-text border border-border hover:bg-muted-bg/60'
          )}
        >
          <List className="w-3.5 h-3.5" />
          Danh sách bàn
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('layout')}
          className={cn(
            'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
            activeTab === 'layout'
              ? 'bg-primary text-white'
              : 'bg-card text-text border border-border hover:bg-muted-bg/60'
          )}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          Sắp xếp sơ đồ
        </button>
      </div>

      {activeTab === 'layout' ? (
        isLoading ? (
          <div className="py-16 text-center text-muted">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            Đang tải dữ liệu bàn...
          </div>
        ) : (
          <TableLayoutEditor tables={tables} areas={areas} />
        )
      ) : (
        <>
          {/* Filters Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-card border border-border rounded-lg">
        <div className="relative">
          <Input
            placeholder="Tìm theo mã bàn (ví dụ: T01)..."
            leftIcon={<Search className="w-4 h-4 text-muted" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted shrink-0" />
          <select
            className="flex h-10 w-full rounded-md border border-border bg-card px-3 py-2 text-xs text-text focus:outline-hidden focus:ring-2 focus:ring-accent"
            value={selectedAreaId}
            onChange={(e) => setSelectedAreaId(e.target.value ? Number(e.target.value) : '')}
          >
            <option value="">Tất cả khu vực</option>
            {areas
              .filter((a) => a.isActive || a.id === selectedAreaId)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  Khu vực: {a.name}
                </option>
              ))}
          </select>
        </div>

        <div>
          <select
            className="flex h-10 w-full rounded-md border border-border bg-card px-3 py-2 text-xs text-text focus:outline-hidden focus:ring-2 focus:ring-accent"
            value={selectedActiveFilter}
            onChange={(e) =>
              setSelectedActiveFilter(e.target.value as 'all' | 'active' | 'inactive')
            }
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="inactive">Tạm ngưng</option>
          </select>
        </div>
      </div>

      {/* Table List */}
      {isLoading ? (
        <div className="py-16 text-center text-muted">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          Đang tải danh sách bàn...
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="py-16 text-center text-muted bg-card border border-border rounded-lg">
          Không tìm thấy bàn nào phù hợp với bộ lọc hiện tại.
        </div>
      ) : (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface/60 text-muted font-medium">
                  <th className="py-3 px-4 whitespace-nowrap">Mã bàn</th>
                  <th className="py-3 px-4 whitespace-nowrap">Khu vực</th>
                  <th className="py-3 px-4 whitespace-nowrap">Sức chứa</th>
                  <th className="py-3 px-4 whitespace-nowrap">Trạng thái</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredTables.map((t) => (
                  <tr key={t.id} className="hover:bg-muted-bg/50 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-semibold text-sm text-text">
                        Bàn {t.tableCode}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-text">
                      {t.area || <span className="text-muted">—</span>}
                    </td>
                    <td className="py-3.5 px-4 text-muted whitespace-nowrap">
                      {t.capacity} người
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {t.isActive ? (
                        <Badge variant="completed" className="whitespace-nowrap">
                          <span className="w-2 h-2 rounded-full bg-status-completed shrink-0" />
                          Hoạt động
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted whitespace-nowrap">
                          <span className="w-2 h-2 rounded-full bg-muted shrink-0" />
                          Tạm ngưng
                        </Badge>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setTableToEdit(t)
                            setIsTableModalOpen(true)
                          }}
                          className="h-8 px-2.5 text-xs"
                        >
                          <Settings2 className="w-3.5 h-3.5 mr-1 shrink-0" />
                          Sửa
                        </Button>
                        <Button
                          type="button"
                          variant={t.isActive ? 'destructiveOutline' : 'outline'}
                          size="sm"
                          onClick={() => setStatusTargetTable(t)}
                          className="h-8 px-2.5 text-xs"
                        >
                          <Power className="w-3.5 h-3.5 mr-1 shrink-0" />
                          {t.isActive ? 'Tắt bàn' : 'Bật bàn'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
        </>
      )}

      {/* Table Create/Edit Modal */}
      <TableModal
        isOpen={isTableModalOpen}
        onClose={() => setIsTableModalOpen(false)}
        onSuccess={() => refetch()}
        tableToEdit={tableToEdit}
        areas={areas}
        onManageAreas={() => {
          setIsTableModalOpen(false)
          setIsAreaModalOpen(true)
        }}
      />

      {/* Area Management Modal */}
      <AreaManagementModal
        isOpen={isAreaModalOpen}
        onClose={() => setIsAreaModalOpen(false)}
        areas={areas}
      />

      {/* Confirm Toggle Table Status Modal */}
      <ConfirmDialog
        isOpen={!!statusTargetTable}
        onClose={() => setStatusTargetTable(null)}
        onConfirm={handleConfirmToggleStatus}
        isLoading={toggleStatusMutation.isPending}
        title={
          statusTargetTable?.isActive
            ? `Tạm ngưng hoạt động Bàn ${statusTargetTable?.tableCode}`
            : `Kích hoạt Bàn ${statusTargetTable?.tableCode}`
        }
        description={
          <span>
            Bạn có chắc chắn muốn{' '}
            <strong
              className={
                statusTargetTable?.isActive ? 'text-status-cancelled' : 'text-status-completed'
              }
            >
              {statusTargetTable?.isActive ? 'tạm tắt / bảo trì' : 'bật hoạt động trở lại'}
            </strong>{' '}
            cho <strong className="text-text">Bàn {statusTargetTable?.tableCode}</strong>?
          </span>
        }
        confirmText={statusTargetTable?.isActive ? 'Tạm ngưng' : 'Kích hoạt'}
        cancelText="Hủy bỏ"
        variant={statusTargetTable?.isActive ? 'danger' : 'primary'}
      />
    </div>
  )
}

export default TableManagementPage
