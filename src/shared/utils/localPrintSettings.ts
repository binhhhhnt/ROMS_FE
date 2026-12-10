export type PrintJobType = 'BILL' | 'PROFORMA' | 'KITCHEN_ORDER' | 'KITCHEN_READY'
export type PaperSize = 'K80' | 'K58' | 'A5'

export interface LocalPrinterConfig {
  id: string
  printerName: string
  paperSize: PaperSize
  jobTypes: PrintJobType[]
  enabled: boolean
}

const STORAGE_KEY = 'roms_local_print_configs'
const VALID_PAPER_SIZES: PaperSize[] = ['K80', 'K58', 'A5']
const VALID_JOB_TYPES: PrintJobType[] = ['BILL', 'PROFORMA', 'KITCHEN_ORDER', 'KITCHEN_READY']

function normalizePaperSize(value: unknown): PaperSize {
  return typeof value === 'string' && VALID_PAPER_SIZES.includes(value as PaperSize)
    ? (value as PaperSize)
    : 'K80'
}

export function getLocalPrinterConfigs(): LocalPrinterConfig[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && typeof item === 'object')
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `printer-${idx}`,
        printerName: typeof item.printerName === 'string' ? item.printerName : '',
        paperSize: normalizePaperSize(item.paperSize),
        jobTypes: Array.isArray(item.jobTypes)
          ? item.jobTypes.filter((t: unknown): t is PrintJobType =>
              VALID_JOB_TYPES.includes(t as PrintJobType)
            )
          : [],
        enabled: item.enabled !== false,
      }))
  } catch {
    return []
  }
}

export function saveLocalPrinterConfigs(configs: LocalPrinterConfig[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(configs))
}

/**
 * Reads directly from localStorage at print time to avoid stale React state across tabs.
 */
export function resolveLocalPrintConfig(jobType: PrintJobType): {
  printerName: string
  paperSize: PaperSize
} {
  const configs = getLocalPrinterConfigs()
  const matched = configs.find((c) => c.enabled && c.jobTypes.includes(jobType))
  if (!matched) {
    return { printerName: '', paperSize: 'K80' }
  }
  return {
    printerName: matched.printerName.trim(),
    paperSize: normalizePaperSize(matched.paperSize),
  }
}
