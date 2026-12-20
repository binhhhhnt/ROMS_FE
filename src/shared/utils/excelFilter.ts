/**
 * Creates a new .xlsx File containing only the header row and rows whose 1-based
 * worksheet row numbers are in `selectedRowNumbers`.
 */
export async function filterExcelFileRows(
  file: File,
  selectedRowNumbers: Set<number>
): Promise<File> {
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(await file.arrayBuffer())
  const sheet = workbook.worksheets[0]
  if (!sheet) return file

  for (let rowNumber = sheet.rowCount; rowNumber >= 2; rowNumber--) {
    if (!selectedRowNumbers.has(rowNumber)) {
      sheet.spliceRows(rowNumber, 1)
    }
  }

  const buffer = await workbook.xlsx.writeBuffer()
  return new File([buffer], file.name, {
    type:
      file.type ||
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}
