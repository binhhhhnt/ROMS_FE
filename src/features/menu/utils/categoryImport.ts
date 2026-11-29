import type { CellValue } from 'exceljs'

export const MAX_CATEGORY_IMPORT_ROWS = 500
export const MAX_CATEGORY_IMPORT_BYTES = 10 * 1024 * 1024

export interface CategoryImportRow {
  rowNumber: number
  name: string
  description: string
  displayOrder: string
  status: string
  cellError?: string
}

const normalizeHeader = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[\s_*()]+/g, '')

function cellText(value: CellValue): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim()
  }
  if (typeof value === 'object' && 'richText' in value) {
    return value.richText.map((part) => part.text).join('').trim()
  }
  if (typeof value === 'object' && 'result' in value) {
    const res = value.result
    return res !== null && res !== undefined ? String(res).trim() : ''
  }
  throw new Error('Dữ liệu ô không hợp lệ; chỉ dùng văn bản hoặc số.')
}

export async function readCategoryExcel(data: ArrayBuffer): Promise<CategoryImportRow[]> {
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  try {
    await workbook.xlsx.load(data)
  } catch {
    throw new Error('Không đọc được file Excel. File có thể bị hỏng hoặc được đặt mật khẩu; vui lòng dùng file mẫu.')
  }

  const sheet = workbook.worksheets[0]
  if (!sheet) throw new Error('File không có trang tính nào.')
  if (sheet.rowCount > MAX_CATEGORY_IMPORT_ROWS + 1) {
    throw new Error(`File chỉ được có tối đa ${MAX_CATEGORY_IMPORT_ROWS} dòng dữ liệu. Vui lòng chia nhỏ file.`)
  }

  const columns: Partial<Record<'name' | 'description' | 'displayOrder' | 'status', number>> = {}
  const aliases: Record<string, keyof typeof columns> = {
    tendanhmuc: 'name',
    name: 'name',
    mota: 'description',
    description: 'description',
    thutuhienthi: 'displayOrder',
    thutu: 'displayOrder',
    displayorder: 'displayOrder',
    trangthaiphucvu: 'status',
    trangthai: 'status',
    danghoatdong: 'status',
    status: 'status',
    isactive: 'status',
  }

  sheet.getRow(1).eachCell((cell, col) => {
    const key = aliases[normalizeHeader(cellText(cell.value))]
    if (!key) return
    if (columns[key]) throw new Error(`Cột "${cell.text}" bị trùng lặp trong file.`)
    columns[key] = col
  })

  if (!columns.name || !columns.displayOrder) {
    throw new Error('Dòng đầu cần có các cột bắt buộc: "Tên danh mục (*)" và "Thứ tự hiển thị (*)". Vui lòng dùng file mẫu.')
  }

  const rows: CategoryImportRow[] = []
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return
    const parsed: CategoryImportRow = {
      rowNumber,
      name: '',
      description: '',
      displayOrder: '',
      status: '',
    }

    const keys = ['name', 'description', 'displayOrder', 'status'] as const
    for (const key of keys) {
      const col = columns[key]
      if (!col) continue
      try {
        parsed[key] = cellText(row.getCell(col).value)
      } catch (err) {
        parsed.cellError = (err as Error).message
      }
    }

    if (parsed.name || parsed.description || parsed.displayOrder || parsed.status || parsed.cellError) {
      rows.push(parsed)
    }
  })

  if (!rows.length) {
    throw new Error('File chưa có dữ liệu danh mục.')
  }
  return rows
}

const VALID_STATUS_VALUES = new Set([
  'ĐANG PHỤC VỤ',
  'DANG PHUC VU',
  'CÓ',
  'CO',
  'TRUE',
  'YES',
  '1',
  'ACTIVE',
  'TẠM NGƯNG PHỤC VỤ',
  'TAM NGUNG PHUC VU',
  'TẠM NGƯNG',
  'TAM NGUNG',
  'KHÔNG',
  'KHONG',
  'FALSE',
  'NO',
  '0',
  'PAUSED',
])

export function validateCategoryImportRow(
  row: CategoryImportRow,
  selectedRows: CategoryImportRow[]
): string[] {
  const errors: string[] = []
  if (row.cellError) errors.push(row.cellError)

  if (!row.name || row.name.trim().length > 100) {
    errors.push('Tên danh mục bắt buộc, tối đa 100 ký tự.')
  } else {
    const dupCount = selectedRows.filter(
      (other) => other.name.trim().toLocaleLowerCase('vi') === row.name.trim().toLocaleLowerCase('vi')
    ).length
    if (dupCount > 1) {
      errors.push('Trùng tên danh mục trong file.')
    }
  }

  if (row.description && row.description.trim().length > 255) {
    errors.push('Mô tả tối đa 255 ký tự.')
  }

  if (!row.displayOrder || !/^\d+$/.test(row.displayOrder.trim())) {
    errors.push('Thứ tự hiển thị bắt buộc là số nguyên >= 0.')
  }

  if (row.status && !VALID_STATUS_VALUES.has(row.status.trim().toUpperCase())) {
    errors.push('Trạng thái chỉ nhận: Đang phục vụ hoặc Tạm ngưng phục vụ.')
  }

  return errors
}
