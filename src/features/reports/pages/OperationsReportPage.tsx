import { useEffect, useState } from 'react'
import { formatLocalDate } from '@/shared/utils/date'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { reportApi } from '@/features/reports/api/reportApi'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { ReportNavTabs } from '@/features/reports/components/ReportNavTabs'
import { ReportFilterBar } from '@/features/reports/components/ReportFilterBar'
import { CancelReturnSummaryCards } from '@/features/reports/components/CancelReturnSummaryCards'
import { CancelReturnAuditTable } from '@/features/reports/components/CancelReturnAuditTable'
import type { CancelReturnEventType } from '@/features/dashboard/types/dashboard.types'

const PAGE_SIZE = 50

export function OperationsReportPage() {
  const queryClient = useQueryClient()

  // Default date range: 30 days
  const [dates, setDates] = useState(() => {
    const today = new Date()
    const past = new Date()
    past.setDate(today.getDate() - 30)
    return {
      startDate: formatLocalDate(past),
      endDate: formatLocalDate(today),
    }
  })

  const [typeFilter, setTypeFilter] = useState<CancelReturnEventType>('ALL')
  const [keywordInput, setKeywordInput] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [page, setPage] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keywordInput)
      setPage(0)
    }, 300)
    return () => clearTimeout(timer)
  }, [keywordInput])

  const {
    data: auditData,
    isLoading,
    isRefetching,
    isError,
    error,
  } = useQuery({
    queryKey: [
      'reports',
      'cancel-return-audit',
      dates.startDate,
      dates.endDate,
      typeFilter,
      debouncedKeyword,
      page,
    ],
    queryFn: () =>
      reportApi.getCancelReturnAudit({
        startDate: dates.startDate,
        endDate: dates.endDate,
        type: typeFilter,
        keyword: debouncedKeyword,
        page,
        size: PAGE_SIZE,
      }),
  })

  const handleRefresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['reports', 'cancel-return-audit'] })
  }

  return (
    <div className="flex flex-col gap-6 text-left max-w-7xl mx-auto">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-black text-text tracking-tight">
          Kiểm soát Hủy & Trả món
        </h1>
        <p className="text-xs text-muted mt-1">
          Đối soát lịch sử hủy món, kiểm đồ trả lại (chế biến & đóng gói), lý do và truy vết phiên bàn.
        </p>
      </div>

      {/* Navigation Tabs */}
      <ReportNavTabs />

      {/* Filter Toolbar */}
      <ReportFilterBar
        startDate={dates.startDate}
        endDate={dates.endDate}
        onDateChange={(start, end) => {
          setDates({ startDate: start, endDate: end })
          setPage(0)
        }}
        onRefresh={handleRefresh}
        isRefreshing={isRefetching}
      />

      {/* Error Alert */}
      {isError && (
        <div className="p-4 rounded-xl bg-status-cancelled/10 border border-status-cancelled/30 text-status-cancelled text-xs">
          Có lỗi khi tải dữ liệu kiểm soát hủy & trả món: {getApiErrorMessage(error)}
        </div>
      )}

      {/* KPI Summary Cards */}
      <CancelReturnSummaryCards summary={auditData?.summary} isLoading={isLoading} />

      {/* Unified Audit Table */}
      <CancelReturnAuditTable
        items={auditData?.items ?? []}
        isLoading={isLoading}
        typeFilter={typeFilter}
        onTypeFilterChange={(nextType) => {
          setTypeFilter(nextType)
          setPage(0)
        }}
        keyword={keywordInput}
        onKeywordChange={setKeywordInput}
        page={auditData?.page ?? page}
        totalPages={auditData?.totalPages ?? 0}
        totalElements={auditData?.totalElements ?? 0}
        onPageChange={setPage}
      />
    </div>
  )
}
export default OperationsReportPage
