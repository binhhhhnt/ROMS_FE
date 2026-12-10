import { Users } from 'lucide-react'
import type { TableItem } from '@/features/tables/types/table.types'
import { cn } from '@/shared/utils/cn'

const MERGE_DOT_COLORS = [
  'bg-amber-500',
  'bg-violet-500',
  'bg-pink-500',
  'bg-cyan-500',
  'bg-orange-500',
  'bg-indigo-500',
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
  const mergeDotClass = isMerged
    ? MERGE_DOT_COLORS[(table.activeSessionId ?? 0) % MERGE_DOT_COLORS.length]
    : ''

  return (
    <button
      type="button"
      disabled={isOutOfService}
      onClick={() => onSelect(table)}
      aria-label={`Bàn ${table.tableCode} (${table.capacity} khách)`}
      className={cn(
        'relative flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 p-3 min-h-[104px] w-full text-center transition-all select-none',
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
      {isMerged && (
        <span
          title={`Nhóm gộp: ${table.mergedTableCodes!.join(', ')}`}
          className={cn(
            'absolute top-2 left-2 w-2.5 h-2.5 rounded-full ring-2',
            isOccupied ? 'ring-white/80' : 'ring-card',
            mergeDotClass
          )}
        />
      )}

      {hasReadyDishes && (
        <span
          title={`${readyItemsCount} món chờ trả`}
          className="absolute top-1.5 right-1.5 min-w-[20px] h-5 px-1.5 rounded-full bg-status-ready text-white text-[11px] font-bold flex items-center justify-center shadow-xs"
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
