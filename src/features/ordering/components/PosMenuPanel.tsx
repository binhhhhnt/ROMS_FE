import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Utensils, Plus, Minus } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Badge } from '@/shared/components/ui/badge'
import { menuApi } from '@/features/menu/api/menuApi'
import { categoryApi } from '@/features/menu/api/categoryApi'
import { useMenuRealtime } from '@/features/menu/hooks/useMenuRealtime'
import { fetchAllPages } from '@/shared/utils/pagination'

export interface PosCartItem {
  menuItemId: number
  name: string
  price: number
  quantity: number
  note: string
}

interface PosMenuPanelProps {
  enabled: boolean
  cart: PosCartItem[]
  onAddToCart: (item: { id: number; name: string; price: number }) => void
  onUpdateQuantity: (menuItemId: number, delta: number) => void
  formatPrice: (amount: number) => string
}

export function PosMenuPanel({
  enabled,
  cart,
  onAddToCart,
  onUpdateQuantity,
  formatPrice,
}: PosMenuPanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState<string>('')

  useMenuRealtime(enabled)

  const { data: menuData, isLoading: isLoadingMenu } = useQuery({
    queryKey: ['menu-items', 'staff-order'],
    queryFn: () =>
      fetchAllPages((page) =>
        menuApi.list({ page, size: 100, sort: 'name,asc', forOrder: true })
      ),
    enabled,
  })

  const { data: categoryData } = useQuery({
    queryKey: ['categories', 'active'],
    queryFn: () => fetchAllPages((page) => categoryApi.list(page, 100)),
    enabled,
  })

  const menuItems = useMemo(() => menuData?.content || [], [menuData])
  const categories = useMemo(
    () => (categoryData?.content || []).filter((cat) => cat.isActive),
    [categoryData]
  )

  const filteredMenuItems = useMemo(() => {
    return menuItems.filter((item) => {
      if (item.status === 'DISCONTINUED') return false
      if (selectedCategory !== 'ALL' && item.category?.id?.toString() !== selectedCategory) {
        return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchName = item.name.toLowerCase().includes(q)
        const matchDesc = item.description?.toLowerCase().includes(q)
        if (!matchName && !matchDesc) return false
      }
      return true
    })
  }, [menuItems, selectedCategory, searchQuery])

  return (
    <div className="bg-card border border-border rounded-lg p-4 space-y-4">
      {/* Search + Categories */}
      <div className="flex flex-col gap-3">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Tìm món nhanh..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs w-full"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`text-xs px-3 py-1.5 rounded-md border whitespace-nowrap font-medium transition-colors cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-primary text-white border-primary'
                : 'bg-card border-border hover:bg-muted-bg text-text'
            }`}
          >
            Tất cả
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id.toString())}
              className={`text-xs px-3 py-1.5 rounded-md border whitespace-nowrap font-medium transition-colors cursor-pointer ${
                selectedCategory === cat.id.toString()
                  ? 'bg-primary text-white border-primary'
                  : 'bg-card border-border hover:bg-muted-bg text-text'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Grid */}
      {isLoadingMenu ? (
        <div className="py-12 text-center text-xs text-muted">Đang tải danh sách món...</div>
      ) : filteredMenuItems.length === 0 ? (
        <div className="py-12 flex flex-col items-center justify-center text-center text-muted">
          <Utensils className="w-9 h-9 mb-2 opacity-30" />
          <p className="text-xs">Không tìm thấy món nào phù hợp</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[620px] overflow-y-auto pr-1">
          {filteredMenuItems.map((item) => {
            const inCartItem = cart.find((c) => c.menuItemId === item.id)
            const qty = inCartItem?.quantity || 0
            const isOutOfStock =
              item.status === 'TEMPORARILY_UNAVAILABLE' || item.availability?.sellable === false

            return (
              <div
                key={item.id}
                className={`p-3 rounded-lg border flex flex-col justify-between gap-2.5 transition-colors ${
                  isOutOfStock
                    ? 'border-border bg-card opacity-60'
                    : qty > 0
                      ? 'border-primary bg-surface/40'
                      : 'border-border bg-card hover:border-primary/40'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-1.5">
                    <h4
                      className={`font-semibold text-sm leading-snug ${
                        isOutOfStock ? 'text-muted' : 'text-text'
                      }`}
                    >
                      {item.name}
                    </h4>
                    {item.isFeatured && (
                      <Badge variant="pending" className="shrink-0">
                        Nổi bật
                      </Badge>
                    )}
                  </div>
                  {item.description && (
                    <p className="text-xs text-muted line-clamp-1 mt-1">{item.description}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <span
                    className={`font-semibold font-mono text-sm tabular-nums ${
                      isOutOfStock ? 'text-muted line-through' : 'text-text'
                    }`}
                  >
                    {formatPrice(item.price)}
                  </span>

                  {isOutOfStock && qty === 0 ? (
                    <Badge variant="cancelled">Hết món</Badge>
                  ) : qty === 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onAddToCart(item)}
                      className="h-8 text-xs px-2.5"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      Thêm
                    </Button>
                  ) : (
                    <div className="flex items-center gap-1 bg-card border border-border rounded-md p-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, -1)}
                        className="w-7 h-7 rounded flex items-center justify-center hover:bg-muted-bg text-text cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-mono font-bold text-text w-5 text-center tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={isOutOfStock}
                        onClick={() => onUpdateQuantity(item.id, 1)}
                        className={`w-7 h-7 rounded flex items-center justify-center text-text ${
                          isOutOfStock
                            ? 'opacity-30 cursor-not-allowed'
                            : 'hover:bg-muted-bg cursor-pointer'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
