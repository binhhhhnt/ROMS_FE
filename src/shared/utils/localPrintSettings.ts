export type PrintJobType = 'BILL' | 'PROFORMA' | 'KITCHEN_ORDER' | 'KITCHEN_READY'
export type PaperSize = 'K80' | 'K58' | 'A5'

const PAIRED_AGENT_KEY = 'roms_paired_agent_id'
const FALLBACK_PAPER_KEY = 'roms_fallback_paper_size'
const VALID_PAPER_SIZES: PaperSize[] = ['K80', 'K58', 'A5']

function normalizePaperSize(value: unknown): PaperSize {
  return typeof value === 'string' && VALID_PAPER_SIZES.includes(value as PaperSize)
    ? (value as PaperSize)
    : 'K80'
}

export function getPairedAgentId(): string {
  if (typeof window === 'undefined') return ''
  try {
    return (window.localStorage.getItem(PAIRED_AGENT_KEY) || '').trim()
  } catch {
    return ''
  }
}

export function setPairedAgentId(agentId: string): void {
  if (typeof window === 'undefined') return
  const trimmed = agentId.trim()
  if (!trimmed) {
    window.localStorage.removeItem(PAIRED_AGENT_KEY)
  } else {
    window.localStorage.setItem(PAIRED_AGENT_KEY, trimmed)
  }
}

export function getFallbackPaperSize(): PaperSize {
  if (typeof window === 'undefined') return 'K80'
  try {
    return normalizePaperSize(window.localStorage.getItem(FALLBACK_PAPER_KEY))
  } catch {
    return 'K80'
  }
}

export function setFallbackPaperSize(paperSize: PaperSize): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(FALLBACK_PAPER_KEY, normalizePaperSize(paperSize))
}

/**
 * Reads directly from localStorage at print time to avoid stale React state across tabs.
 */
export function resolveLocalPrintConfig(_jobType: PrintJobType): {
  agentId: string
  printerName: string
  paperSize: PaperSize
} {
  return {
    agentId: getPairedAgentId(),
    printerName: '',
    paperSize: getFallbackPaperSize(),
  }
}
