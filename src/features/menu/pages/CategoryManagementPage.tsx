import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FileCheck, FileSpreadsheet, FolderOpen, Pencil, Plus, RefreshCw, Search, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/app/store/authStore'
import { Button } from '@/shared/components/ui/button'
import { Badge } from '@/shared/components/ui/badge'
import { CategoryFormModal } from '../components/CategoryFormModal'
import { CategoryExcelImportModal } from '../components/CategoryExcelImportModal'
import { CatalogDeleteButton } from '../components/CatalogDeleteButton'
import { useCategories, useSaveCategory } from '../hooks/useCategories'
import { categoryApi, getCategoryErrorMessage } from '../api/categoryApi'
import type { CategoryFormValues } from '../schemas/categorySchema'
import type { CategoryResponse } from '../types/category.types'

const PAGE_SIZE = 20

export function CategoryManagementPage() {
  const userId = useAuthStore((state) => state.user?.id)
  const [searchParams, setSearchParams] = useSearchParams()
  const rawPage = Number(searchParams.get('page') ?? 0)
  const page = Number.isSafeInteger(rawPage) && rawPage >= 0 && rawPage < 2147483647 ? rawPage : 0
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const isActiveFilter = statusFilter === 'all' ? undefined : statusFilter === 'active'
  const hasFilters = Boolean(debouncedSearch) || statusFilter !== 'all'
  const query = useCategories(userId, page, PAGE_SIZE, {
    search: debouncedSearch || undefined,
    isActive: isActiveFilter,
  })
  const saveCategory = useSaveCategory()
  const [editor, setEditor] = useState<CategoryResponse | 'create' | null>(null)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false)
  const [isExportingExcel, setIsExportingExcel] = useState(false)

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  }

  const handleDownloadTemplate = async () => {
    try {
      setIsDownloadingTemplate(true)
      const blob = await categoryApi.downloadTemplate()
      triggerBlobDownload(blob, 'categories_template.xlsx')
      toast.success('Đã tải file mẫu Excel danh mục!')
    } catch (err) {
      toast.error('Lỗi khi tải file mẫu: ' + getCategoryErrorMessage(err))
    } finally {
      setIsDownloadingTemplate(false)
    }
  }

  const handleExportExcel = async () => {
    try {
      setIsExportingExcel(true)
      const blob = await categoryApi.exportExcel()
      triggerBlobDownload(blob, `categories_${new Date().toISOString().split('T')[0]}.xlsx`)
      toast.success('Đã xuất danh sách danh mục ra file Excel!')
    } catch (err) {
      toast.error('Lỗi khi xuất file Excel: ' + getCategoryErrorMessage(err))
    } finally {
      setIsExportingExcel(false)
    }
  }

  const changePage = (nextPage: number) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('page', String(nextPage))
      return next
    })
  }

  const handleSave = async (values: CategoryFormValues) => {
    const id = editor && editor !== 'create' ? editor.id : undefined
    await saveCategory.mutateAsync({ id, values })
    toast.success(id === undefined ? 'Đã tạo danh mục món.' : 'Đã cập nhật danh mục món.')
    setEditor(null)
  }

  const data = query.data
  const handleDeleted = () => {
    setEditor(null)
    if (data?.content.length === 1 && page > 0) changePage(page - 1)
  }

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6" aria-labelledby="categories-title">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-accent">Quản lý thực đơn</p>
          <h1 id="categories-title" className="text-2xl font-bold text-primary">Danh mục món</h1>
          <p className="mt-2 text-sm text-muted">Tổ chức nhóm món và thứ tự hiển thị trên thực đơn.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            disabled={isDownloadingTemplate}
            className="gap-1.5 text-xs font-semibold h-9"
          >
            <FileCheck aria-hidden="true" className="h-3.5 w-3.5 text-accent" />
            {isDownloadingTemplate ? 'Đang tải...' : 'Tải file mẫu'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            disabled={isExportingExcel}
            className="gap-1.5 text-xs font-semibold h-9"
          >
            <FileSpreadsheet aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
            {isExportingExcel ? 'Đang xuất...' : 'Xuất Excel'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsImportModalOpen(true)}
            className="gap-1.5 text-xs font-semibold h-9"
          >
            <Upload aria-hidden="true" className="h-3.5 w-3.5 text-status-ready" />
            Nhập Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className="gap-1.5 text-xs font-semibold h-9"
          >
            <RefreshCw aria-hidden="true" className={`h-3.5 w-3.5 ${query.isFetching ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setEditor('create')}
            className="gap-1.5 text-xs font-semibold h-9 shadow-xs"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Thêm danh mục
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3.5">
        <div className="relative flex-1 min-w-56">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value)
              if (page !== 0) changePage(0)
            }}
            placeholder="Tìm theo tên danh mục hoặc mô tả..."
            aria-label="Tìm kiếm danh mục"
            className="w-full rounded-md border border-border bg-card py-2 pl-9 pr-3 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
            if (page !== 0) changePage(0)
          }}
          aria-label="Lọc theo trạng thái phục vụ"
          className="rounded-md border border-border bg-card px-3 py-2 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="active">Đang phục vụ</option>
          <option value="inactive">Tạm ngưng</option>
        </select>
        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput('')
              setDebouncedSearch('')
              setStatusFilter('all')
              if (page !== 0) changePage(0)
            }}
          >
            Xóa bộ lọc
          </Button>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card" aria-busy={query.isFetching}>
        <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-5 py-3.5">
          <h2 className="font-semibold text-sm text-text">Danh sách danh mục</h2>
          {data && <span className="text-xs text-muted tabular-nums">{data.totalElements} danh mục</span>}
        </div>
        {query.isPending ? (
          <p role="status" className="p-12 text-center text-sm text-muted">Đang tải danh mục món...</p>
        ) : query.isError ? (
          <div role="alert" className="flex flex-col items-center gap-4 p-8 text-center">
            <p className="text-sm text-status-cancelled">{getCategoryErrorMessage(query.error)}</p>
            <Button variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>Thử lại</Button>
          </div>
        ) : data?.content.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center">
            <FolderOpen aria-hidden="true" className="h-10 w-10 text-accent" />
            <h3 className="font-semibold">
              {hasFilters
                ? 'Không có danh mục phù hợp'
                : page > 0
                  ? 'Trang này không có danh mục'
                  : 'Chưa có danh mục món'}
            </h3>
            <p className="text-sm text-muted">
              {hasFilters
                ? 'Thử đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái.'
                : page > 0
                  ? 'Quay về trang đầu để xem danh sách hiện tại.'
                  : 'Tạo danh mục đầu tiên để sắp xếp thực đơn nhà hàng.'}
            </p>
            <Button
              variant="outline"
              onClick={() => {
                if (hasFilters) {
                  setSearchInput('')
                  setDebouncedSearch('')
                  setStatusFilter('all')
                  if (page !== 0) changePage(0)
                } else if (page > 0) {
                  changePage(0)
                } else {
                  setEditor('create')
                }
              }}
            >
              {hasFilters ? 'Xóa bộ lọc' : page > 0 ? 'Về trang đầu' : 'Thêm danh mục'}
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Danh mục món, mô tả, thứ tự hiển thị và trạng thái phục vụ</caption>
              <thead className="border-b border-border bg-surface/60 text-xs text-muted font-medium">
                <tr><th scope="col" className="px-5 py-3">Tên danh mục</th><th scope="col" className="px-5 py-3">Mô tả</th><th scope="col" className="whitespace-nowrap px-5 py-3">Thứ tự</th><th scope="col" className="px-5 py-3">Trạng thái</th><th scope="col" className="px-5 py-3 text-right">Thao tác</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data?.content.map((category) => (
                  <tr key={category.id} className="hover:bg-muted-bg/40 transition-colors">
                    <th scope="row" className="min-w-40 max-w-xs break-words px-5 py-3.5 font-semibold text-text">{category.name}</th>
                    <td className="min-w-48 max-w-sm whitespace-pre-wrap break-words px-5 py-3.5 text-muted">{category.description || '—'}</td>
                    <td className="px-5 py-3.5 tabular-nums">{category.displayOrder}</td>
                    <td className="whitespace-nowrap px-5 py-3.5"><Badge variant={category.isActive ? 'ready' : 'outline'}>{category.isActive ? 'Đang phục vụ' : 'Tạm ngưng'}</Badge></td>
                    <td className="px-5 py-3.5"><div className="flex items-center justify-end gap-2 whitespace-nowrap"><Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" aria-label={`Chỉnh sửa danh mục ${category.name}`} onClick={() => setEditor(category)}><Pencil aria-hidden="true" className="h-3.5 w-3.5 mr-1" />Chỉnh sửa</Button><CatalogDeleteButton kind="category" id={category.id} name={category.name} onDeleted={handleDeleted} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && !query.isError && data.content.length > 0 && (
          <nav aria-label="Phân trang danh mục" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
            <p className="text-sm text-muted" aria-live="polite">Trang {data.page + 1} / {Math.max(1, data.totalPages)} · {data.totalElements} danh mục</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => changePage(page - 1)} disabled={page === 0 || query.isFetching}>Trang trước</Button>
              <Button variant="outline" size="sm" onClick={() => changePage(page + 1)} disabled={page + 1 >= data.totalPages || query.isFetching}>Trang sau</Button>
            </div>
          </nav>
        )}
      </div>
      {editor !== null && <CategoryFormModal category={editor === 'create' ? null : editor} onClose={() => setEditor(null)} onSave={handleSave} onDeleted={handleDeleted} />}
      <CategoryExcelImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => void query.refetch()}
      />
    </section>
  )
}
