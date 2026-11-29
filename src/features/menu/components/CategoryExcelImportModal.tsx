import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { Download, FileSpreadsheet, X, AlertCircle, CheckCircle2, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { categoryApi } from '../api/categoryApi'
import {
  readCategoryExcel,
  validateCategoryImportRow,
  MAX_CATEGORY_IMPORT_BYTES,
  type CategoryImportRow,
} from '../utils/categoryImport'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { Button } from '@/shared/components/ui/button'
import { Badge } from '@/shared/components/ui/badge'

interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export function CategoryExcelImportModal({ isOpen, onClose, onSuccess }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [rows, setRows] = useState<CategoryImportRow[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [serverErrors, setServerErrors] = useState<string[]>([])
  const [isReading, setIsReading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const submitLock = useRef(false)

  const busy = isReading || isSubmitting
  const selectedRows = rows.filter((row) => selected.has(row.rowNumber))
  const invalidCount = selectedRows.filter(
    (row) => validateCategoryImportRow(row, selectedRows).length > 0
  ).length

  useEffect(() => {
    if (!isOpen) return
    const previousFocus = document.activeElement as HTMLElement | null
    dialogRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      if (!busy) onClose()
    }
    if (event.key !== 'Tab') return
    const elements = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), [tabindex="0"]'
    )
    if (!elements?.length) return
    const first = elements[0]
    const last = elements[elements.length - 1]
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    event.target.value = ''
    if (!selectedFile) return

    setError('')
    setServerErrors([])
    setRows([])
    setSelected(new Set())
    setFileName('')
    setFile(null)

    if (!/\.xlsx$/i.test(selectedFile.name)) {
      setError('Vui lòng chọn file Excel .xlsx. Với file .xls, hãy lưu lại dưới dạng .xlsx.')
      return
    }
    if (selectedFile.size > MAX_CATEGORY_IMPORT_BYTES) {
      setError('File quá lớn. Dung lượng tối đa là 10 MB.')
      return
    }

    setIsReading(true)
    try {
      const buffer = await selectedFile.arrayBuffer()
      const imported = await readCategoryExcel(buffer)
      setRows(imported)
      setSelected(new Set(imported.map((row) => row.rowNumber)))
      setFileName(selectedFile.name)
      setFile(selectedFile)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được file. Vui lòng dùng file mẫu và thử lại.')
    } finally {
      setIsReading(false)
    }
  }

  const toggleRow = (rowNumber: number) => {
    setError('')
    setServerErrors([])
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(rowNumber)) next.delete(rowNumber)
      else next.add(rowNumber)
      return next
    })
  }

  const toggleAll = () => {
    if (selected.size === rows.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(rows.map((r) => r.rowNumber)))
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      setIsDownloading(true)
      const blob = await categoryApi.downloadTemplate()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'categories_template.xlsx'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      toast.success('Đã tải file mẫu Excel danh mục!')
    } catch (err) {
      toast.error('Lỗi khi tải file mẫu: ' + getApiErrorMessage(err))
    } finally {
      setIsDownloading(false)
    }
  }

  const confirmImport = async () => {
    if (submitLock.current || busy || !selectedRows.length || invalidCount || !file) return
    submitLock.current = true
    setIsSubmitting(true)
    setError('')
    setServerErrors([])
    try {
      const result = await categoryApi.importExcel(file)
      const successCount = result.insertedCount + result.updatedCount
      if (result.errorCount === 0) {
        toast.success(`Đã nhập thành công ${successCount} danh mục!`)
        onSuccess()
        onClose()
        return
      }
      if (successCount > 0) {
        onSuccess()
      }
      toast.warning(`Hoàn tất nhập: ${successCount} danh mục thành công, ${result.errorCount} lỗi.`)
      setError(`Có ${result.errorCount} dòng bị lỗi khi nhập trên máy chủ${successCount > 0 ? ` (${successCount} danh mục hợp lệ đã được lưu)` : ''}:`)
      setServerErrors(result.errors ?? [])
    } catch (err) {
      setError(`${getApiErrorMessage(err)} Vui lòng kiểm tra lại danh sách trước khi xác nhận.`)
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-categories-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl border border-border bg-card text-left shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-border p-5 bg-surface/30">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 id="import-categories-title" className="text-lg font-bold text-primary">
                Nhập danh mục từ Excel
              </h2>
              <p className="text-xs text-muted">
                Chọn file → Kiểm tra danh sách danh mục → Xác nhận thêm hoặc cập nhật
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            disabled={busy}
            onClick={onClose}
            className="rounded-lg p-2 text-muted hover:bg-surface disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto p-5" aria-busy={busy}>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface/20 p-4">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-text">Chọn file Excel dữ liệu danh mục</span>
              <span className="text-xs text-muted">
                Hỗ trợ định dạng .xlsx. Gồm Tên danh mục (*), Mô tả, Thứ tự hiển thị (*) và Trạng thái phục vụ.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                disabled={isDownloading || busy}
                className="gap-1.5 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5 text-accent" />
                {isDownloading ? 'Đang tải...' : 'Tải file mẫu'}
              </Button>

              <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {fileName ? 'Đổi file khác' : 'Chọn file Excel'}
                <input
                  type="file"
                  accept=".xlsx"
                  className="sr-only"
                  onChange={handleFileChange}
                  disabled={busy}
                />
              </label>
            </div>
          </div>

          {error && (
            <div className="flex flex-col gap-2 rounded-xl bg-status-cancelled/10 border border-status-cancelled/30 p-3.5 text-sm text-status-cancelled">
              <div className="flex items-center gap-2 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {serverErrors.length > 0 && (
                <ul className="max-h-40 list-disc space-y-1 overflow-y-auto pl-6 text-xs">
                  {serverErrors.map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {isReading && (
            <div className="flex items-center justify-center py-12 text-sm text-muted">
              Đang đọc và phân tích dữ liệu file Excel...
            </div>
          )}

          {rows.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-primary">{fileName}</span>
                  <Badge variant="outline" className="text-xs">
                    Đã chọn {selectedRows.length} / {rows.length} dòng
                  </Badge>
                  {invalidCount > 0 && (
                    <Badge className="bg-status-cancelled text-white text-xs">
                      {invalidCount} dòng lỗi
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={toggleAll} disabled={busy} className="text-xs">
                    {selected.size === rows.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                  </Button>
                </div>
              </div>

              <div className="max-h-[45vh] overflow-auto rounded-xl border border-border shadow-inner">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-surface text-primary border-b border-border shadow-xs">
                    <tr>
                      <th className="p-3 w-10 text-center">Chọn</th>
                      <th className="p-3 w-14">Dòng</th>
                      <th className="p-3 min-w-44">Tên danh mục</th>
                      <th className="p-3 min-w-52">Mô tả</th>
                      <th className="p-3 w-28 text-center">Thứ tự</th>
                      <th className="p-3 w-36">Trạng thái</th>
                      <th className="p-3 min-w-48">Kiểm tra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((row) => {
                      const isChecked = selected.has(row.rowNumber)
                      const rowErrors = isChecked ? validateCategoryImportRow(row, selectedRows) : []
                      return (
                        <tr
                          key={row.rowNumber}
                          className={`transition-colors ${!isChecked ? 'opacity-50 bg-muted/5' : rowErrors.length ? 'bg-status-cancelled/5' : 'hover:bg-surface/30'}`}
                        >
                          <td className="p-3 text-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              disabled={busy}
                              onChange={() => toggleRow(row.rowNumber)}
                              className="h-4 w-4 rounded accent-primary cursor-pointer"
                            />
                          </td>
                          <td className="p-3 font-mono text-muted">{row.rowNumber}</td>
                          <td className="p-3 font-bold text-text">{row.name || '—'}</td>
                          <td className="p-3 text-muted">{row.description || '—'}</td>
                          <td className="p-3 text-center tabular-nums font-medium">{row.displayOrder || '—'}</td>
                          <td className="p-3 text-text">{row.status || 'Đang phục vụ'}</td>
                          <td className="p-3">
                            {!isChecked ? (
                              <span className="text-muted italic">Đã bỏ qua</span>
                            ) : rowErrors.length > 0 ? (
                              <div className="flex items-start gap-1 text-status-cancelled font-medium">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                <span>{rowErrors.join(' ')}</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 text-status-ready font-semibold">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span>Hợp lệ</span>
                              </div>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-5 bg-surface/20">
          <div className="text-xs text-muted">
            {isSubmitting ? (
              <span className="font-medium text-accent">Đang xử lý đồng bộ dữ liệu danh mục lên máy chủ...</span>
            ) : (
              <span>Lưu ý: Nếu trùng tên danh mục, hệ thống sẽ cập nhật đè thông tin theo file mới.</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={confirmImport}
              isLoading={isSubmitting}
              disabled={busy || !selectedRows.length || invalidCount > 0}
            >
              Xác nhận nhập ({selectedRows.length}) danh mục
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
