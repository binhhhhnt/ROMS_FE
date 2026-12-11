import { Link2, Users } from 'lucide-react'
import type { TableItem } from '@/features/tables/types/table.types'
import { cn } from '@/shared/utils/cn'

const MERGE_GROUP_STYLES = [
  { bar: 'bg-emerald-300', badge: 'bg-emerald-300 text-slate-950' },
  { bar: 'bg-violet-400', badge: 'bg-violet-400 text-slate-950' },
  { bar: 'bg-pink-400', badge: 'bg-pink-400 text-slate-950' },
  { bar: 'bg-cyan-300', badge: 'bg-cyan-300 text-slate-950' },
  { bar: 'bg-lime-400', badge: 'bg-lime-400 text-slate-950' },
  { bar: 'bg-rose-400', badge: 'bg-rose-400 text-slate-950' },
  { bar: 'bg-sky-300', badge: 'bg-sky-300 text-slate-950' },
  { bar: 'bg-yellow-300', badge: 'bg-yellow-300 text-slate-950' },
]

interface TableCardProps {
  table: TableItem
  readyItemsCount?: number
  onSelect: (table: TableItem) => void
}

export function TableCard({
  table,
  readyItemsCount = 0,
  onSelect,
}: TableCardProps) {
  const isOutOfService = !table.isActive || table.realtimeStatus === 'OUT_OF_SERVICE'
  const isOccupied = !isOutOfService && table.realtimeStatus === 'OCCUPIED'
  const hasReadyDishes = isOccupied && readyItemsCount > 0
  const isMerged = isOccupied && (table.mergedTableCodes?.length ?? 0) > 1
  const sessionId = table.activeSessionId ?? 0
  const mergeStyle = isMerged
    ? MERGE_GROUP_STYLES[sessionId % MERGE_GROUP_STYLES.length]
    : null

  return (
    <button
      type="button"
      disabled={isOutOfService}
      onClick={() => onSelect(table)}
      aria-label={`Bàn ${table.tableCode} (${table.capacity} khách)`}
      className={cn(
        'relative overflow-hidden flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 p-3 pt-6 min-h-[104px] w-full text-center transition-all select-none',
        isOutOfService &&
          'bg-muted-bg/60 border-border text-muted opacity-55 cursor-not-allowed',
        !isOutOfService &&
          isOccupied &&
          'bg-status-completed border-status-completed text-white shadow-sm hover:bg-status-completed/90 cursor-pointer active:scale-[0.98]',
        !isOutOfService &&
          !isOccupied &&
          'bg-accent/20 border-accent text-accent hover:bg-accent/30 cursor-pointer active:scale-[0.98]'
      )}
    >
      {isMerged && mergeStyle && (
        <>
          <span
            aria-hidden="true"
            className={cn('absolute inset-x-0 top-0 h-1', mergeStyle.bar)}
          />
          <span
            title={`Nhóm gộp: ${table.mergedTableCodes!.join(', ')}`}
            className={cn(
              'absolute top-0 left-0 inline-flex items-center gap-1 px-2 py-1 rounded-br-lg text-[10px] font-bold leading-none shadow-xs',
              mergeStyle.badge
            )}
          >
            <Link2 className="w-2.5 h-2.5 shrink-0" />
            <span>Nhóm #{sessionId}</span>
          </span>
        </>
      )}

      {hasReadyDishes && (
        <span
          title={`${readyItemsCount} món chờ trả`}
          className="absolute top-2 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-orange-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white/90 shadow-xs"
        >
          {readyItemsCount}
        </span>
      )}

      <span
        className={cn(
          'text-lg sm:text-xl font-bold leading-tight truncate max-w-full',
          isOccupied ? 'text-white' : 'text-text'
        )}
      >
        {table.tableCode}
      </span>

      <span
        className={cn(
          'inline-flex items-center gap-1 text-xs font-medium',
          isOccupied ? 'text-white/90' : 'text-muted'
        )}
      >
        <Users className="w-3.5 h-3.5 shrink-0" />
        <span>{table.capacity}</span>
      </span>

      {isMerged && (
        <span
          className={cn(
            'text-[10px] font-semibold truncate max-w-full leading-tight',
            isOccupied ? 'text-white/90' : 'text-muted'
          )}
        >
          Gộp: {table.mergedTableCodes!.join(', ')}
        </span>
      )}
    </button>
  )
}
