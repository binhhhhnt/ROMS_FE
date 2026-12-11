import { Users } from 'lucide-react'
import type { TableItem } from '@/features/tables/types/table.types'
import { cn } from '@/shared/utils/cn'

const MERGE_GROUP_BAR_COLORS = [
  'bg-yellow-300',
  'bg-fuchsia-400',
  'bg-lime-300',
  'bg-rose-400',
  'bg-violet-300',
  'bg-white',
  'bg-pink-400',
  'bg-red-400',
]

interface TableCardProps {
  table: TableItem
  readyItemsCount?: number
  mergeGroupIndex?: number
  onSelect: (table: TableItem) => void
}

export function TableCard({
  table,
  readyItemsCount = 0,
  mergeGroupIndex,
  onSelect,
}: TableCardProps) {
  const isOutOfService = !table.isActive || table.realtimeStatus === 'OUT_OF_SERVICE'
  const isOccupied = !isOutOfService && table.realtimeStatus === 'OCCUPIED'
  const hasReadyDishes = isOccupied && readyItemsCount > 0
  const isMerged = isOccupied && (table.mergedTableCodes?.length ?? 0) > 1
  const groupIdx = mergeGroupIndex ?? (table.activeSessionId ?? 0)
  const mergeBarClass = isMerged
    ? MERGE_GROUP_BAR_COLORS[groupIdx % MERGE_GROUP_BAR_COLORS.length]
    : null

  return (
    <button
      type="button"
      disabled={isOutOfService}
      onClick={() => onSelect(table)}
      aria-label={`Bàn ${table.tableCode} (${table.capacity} khách)`}
      className={cn(
        'relative overflow-hidden flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 p-3 min-h-[104px] w-full text-center transition-all select-none',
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
      {isMerged && mergeBarClass && (
        <span
          title={`Nhóm gộp: ${table.mergedTableCodes!.join(', ')}`}
          className={cn('absolute inset-x-0 top-0 h-1.5', mergeBarClass)}
        />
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
