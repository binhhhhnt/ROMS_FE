import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Receipt,
  Percent,
  Plus,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  Printer,
  Store,
  Save,
  RotateCcw,
  ChefHat,
  Phone,
  MapPin,
  FileText,
  Trash2,
} from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { toast } from 'sonner'
import { settingsApi } from '@/features/settings/api/settingsApi'
import { stationApi } from '@/features/kitchen/api/stationApi'
import { TaxCategoryModal } from '@/features/settings/components/TaxCategoryModal'
import { getApiErrorMessage } from '@/shared/lib/axios'
import {
  getLocalPrinterConfigs,
  saveLocalPrinterConfigs,
  type LocalPrinterConfig,
  type PaperSize,
  type PrintJobType,
} from '@/shared/utils/localPrintSettings'
import type { UpdateSettingRequest } from '@/features/settings/types/settings.types'
import type { KitchenStationResponse } from '@/features/kitchen/types/station.types'

const JOB_TYPE_OPTIONS: { value: PrintJobType; label: string }[] = [
  { value: 'BILL', label: 'Hóa đơn' },
  { value: 'PROFORMA', label: 'Tạm tính' },
  { value: 'KITCHEN_ORDER', label: 'Order bếp' },
  { value: 'KITCHEN_READY', label: 'Ra món' },
]

export function RestaurantSettingsPage() {
  const queryClient = useQueryClient()
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Form states
  const [includesVat, setIncludesVat] = useState<boolean>(true)
  const [restaurantName, setRestaurantName] = useState<string>('Nhà hàng ROMS')
  const [address, setAddress] = useState<string>('')
  const [phone, setPhone] = useState<string>('')
  const [receiptFooter, setReceiptFooter] = useState<string>('')
  const [printReadyTicket, setPrintReadyTicket] = useState<boolean>(true)
  const [printKitchenOrderTicket, setPrintKitchenOrderTicket] = useState<boolean>(false)
  const [localPrinters, setLocalPrinters] = useState<LocalPrinterConfig[]>(() =>
    getLocalPrinterConfigs()
  )
  const [updatingStationId, setUpdatingStationId] = useState<number | null>(null)

  const [isDirty, setIsDirty] = useState(false)

  // 1. Fetch current restaurant settings
  const {
    data: settings,
    isLoading: isLoadingSettings,
    isError: isSettingsError,
    refetch: refetchSettings,
  } = useQuery({
    queryKey: ['restaurant-settings'],
    queryFn: () => settingsApi.getSettings(),
  })

  // 2. Fetch available host OS printers
  const {
    data: availablePrinters = [],
    isLoading: isLoadingPrinters,
    refetch: refetchPrinters,
  } = useQuery({
    queryKey: ['available-printers'],
    queryFn: () => settingsApi.getAvailablePrinters(),
  })

  const { data: printAgentStatus, refetch: refetchPrintAgentStatus } = useQuery({
    queryKey: ['print-agent-status'],
    queryFn: () => settingsApi.getPrintAgentStatus(),
    refetchInterval: 15000,
  })

  const { data: kitchenStations = [] } = useQuery({
    queryKey: ['owner-kitchen-stations'],
    queryFn: () => stationApi.getAllStationsForOwner(),
  })

  // 3. Fetch tax categories
  const {
    data: taxCategories = [],
    isLoading: isLoadingTax,
    refetch: refetchTaxCategories,
  } = useQuery({
    queryKey: ['tax-categories'],
    queryFn: () => settingsApi.getTaxCategories(),
  })

  // Synchronize local form state when settings arrive
  const resetFormToSettings = () => {
    if (settings) {
      setIncludesVat(Boolean(settings.menuPriceIncludesVat))
      setRestaurantName(settings.restaurantName || 'Nhà hàng ROMS')
      setAddress(settings.address || '')
      setPhone(settings.phone || '')
      setReceiptFooter(settings.receiptFooter || '')
      setPrintReadyTicket(settings.printReadyTicket !== false)
      setPrintKitchenOrderTicket(Boolean(settings.printKitchenOrderTicket))
      setIsDirty(false)
    }
  }

  useEffect(() => {
    resetFormToSettings()
  }, [settings])

  // Track isDirty whenever user edits a DB field
  useEffect(() => {
    if (!settings) return
    const hasChanged =
      includesVat !== Boolean(settings.menuPriceIncludesVat) ||
      restaurantName !== (settings.restaurantName || 'Nhà hàng ROMS') ||
      address !== (settings.address || '') ||
      phone !== (settings.phone || '') ||
      receiptFooter !== (settings.receiptFooter || '') ||
      printReadyTicket !== (settings.printReadyTicket !== false) ||
      printKitchenOrderTicket !== Boolean(settings.printKitchenOrderTicket)

    setIsDirty(hasChanged)
  }, [
    includesVat,
    restaurantName,
    address,
    phone,
    receiptFooter,
    printReadyTicket,
    printKitchenOrderTicket,
    settings,
  ])

  const updateLocalPrinters = (next: LocalPrinterConfig[]) => {
    setLocalPrinters(next)
    saveLocalPrinterConfigs(next)
  }

  const handleAddLocalPrinter = () => {
    const newItem: LocalPrinterConfig = {
      id: `printer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      printerName: '',
      paperSize: 'K80',
      jobTypes: [],
      enabled: true,
    }
    updateLocalPrinters([...localPrinters, newItem])
  }

  const handleUpdateLocalPrinter = (
    id: string,
    patch: Partial<LocalPrinterConfig>
  ) => {
    updateLocalPrinters(
      localPrinters.map((item) => (item.id === id ? { ...item, ...patch } : item))
    )
  }

  const handleToggleJobType = (id: string, jobType: PrintJobType) => {
    updateLocalPrinters(
      localPrinters.map((item) => {
        if (item.id !== id) return item
        const exists = item.jobTypes.includes(jobType)
        return {
          ...item,
          jobTypes: exists
            ? item.jobTypes.filter((t) => t !== jobType)
            : [...item.jobTypes, jobType],
        }
      })
    )
  }

  const handleRemoveLocalPrinter = (id: string) => {
    updateLocalPrinters(localPrinters.filter((item) => item.id !== id))
  }

  const handleStationPrinterChange = async (
    station: KitchenStationResponse,
    printerName: string
  ) => {
    setUpdatingStationId(station.id)
    try {
      await stationApi.updateStation(station.id, {
        name: station.name,
        code: station.code,
        isActive: station.isActive,
        version: station.version,
        printerName: printerName.trim() || null,
      })
      await queryClient.invalidateQueries({ queryKey: ['owner-kitchen-stations'] })
      toast.success(`Đã cập nhật máy in cho trạm "${station.name}"`)
    } catch (err) {
      toast.error('Không thể cập nhật máy in trạm bếp: ' + getApiErrorMessage(err))
    } finally {
      setUpdatingStationId(null)
    }
  }

  // 4. Mutation to update all restaurant settings
  const updateMutation = useMutation({
    mutationFn: (payload: UpdateSettingRequest) => settingsApi.updateSettings(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(['restaurant-settings'], data)
      toast.success('Đã lưu toàn bộ cấu hình nhà hàng & in ấn thành công!')
      setIsDirty(false)
    },
    onError: (err) => {
      toast.error('Không thể cập nhật cấu hình: ' + getApiErrorMessage(err))
    },
  })

  const handleSaveAllSettings = () => {
    updateMutation.mutate({
      menuPriceIncludesVat: includesVat,
      restaurantName: restaurantName.trim(),
      address: address.trim(),
      phone: phone.trim(),
      receiptFooter: receiptFooter.trim(),
      printReadyTicket,
      printKitchenOrderTicket,
    })
  }

  // Example calculation calculation for demonstration
  const examplePrice = 100000
  const exampleTaxRate = 8
  const vatAmountIncluded = Math.round(examplePrice - examplePrice / (1 + exampleTaxRate / 100))
  const priceBeforeTaxIncluded = examplePrice - vatAmountIncluded

  const priceBeforeTaxExcluded = examplePrice
  const vatAmountExcluded = Math.round((examplePrice * exampleTaxRate) / 100)
  const totalCustomerPaysExcluded = priceBeforeTaxExcluded + vatAmountExcluded

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-text tracking-tight">Cài đặt Nhà hàng &amp; In ấn</h1>
          <p className="text-xs text-muted mt-0.5">
            Quản lý chính sách tính thuế VAT, thông tin biên lai và cấu hình máy in hóa đơn / phiếu bếp
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isDirty && (
            <Button
              variant="outline"
              size="sm"
              onClick={resetFormToSettings}
              disabled={updateMutation.isPending}
              className="h-9 px-3 text-xs gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Hoàn tác
            </Button>
          )}

          <Button
            variant="primary"
            size="sm"
            onClick={handleSaveAllSettings}
            disabled={!isDirty || updateMutation.isPending}
            className="h-9 px-3.5 text-xs font-semibold gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            Lưu cấu hình
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetchSettings()
              refetchPrinters()
              refetchPrintAgentStatus()
              refetchTaxCategories()
            }}
            className="h-9 px-2.5"
            title="Làm mới toàn bộ dữ liệu"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>


      {/* Section 1: VAT Policy & Tax Categories (2 columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: VAT Calculation Toggle Card (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="border-border rounded-lg h-full flex flex-col">
            <CardHeader className="bg-surface/60 border-b border-border">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-primary" />
                  <CardTitle className="text-base">Phương thức tính Thuế VAT</CardTitle>
                </div>
                {settings && (
                  <Badge variant={settings.menuPriceIncludesVat ? 'ready' : 'pending'}>
                    {settings.menuPriceIncludesVat ? 'Giá đã gồm VAT' : 'Giá chưa gồm VAT'}
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs">
                Quyết định giá niêm yết trên menu đã bao gồm thuế hay sẽ cộng thêm thuế khi tính tiền
              </CardDescription>
            </CardHeader>

            <CardContent className="p-6 space-y-6 flex-1 flex flex-col justify-between">
              {isLoadingSettings ? (
                <div className="py-8 text-center text-text-secondary text-sm">
                  Đang tải cấu hình nhà hàng...
                </div>
              ) : isSettingsError ? (
                <div className="py-6 text-center text-red-500 text-sm flex items-center justify-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  Không thể nạp cấu hình. Vui lòng nhấn nút Làm mới.
                </div>
              ) : (
                <>
                  {/* Radio / Toggle Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Option 1: Included */}
                    <div
                      onClick={() => setIncludesVat(true)}
                      className={`relative flex flex-col p-4 rounded-xl border-2 cursor-pointer transition-all ${includesVat
                        ? 'border-primary bg-primary/5 shadow-sm'
                        : 'border-border bg-card hover:bg-surface/50'
                        }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-text text-sm">Đã bao gồm VAT</span>
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center border ${includesVat ? 'border-primary bg-primary text-white' : 'border-border'
                            }`}
                        >
                          {includesVat && <CheckCircle2 className="w-3.5 h-3.5" />}
                        </div>
                      </div>
                      <p className="text-xs text-text-secondary leading-relaxed">
                        Giá hiển thị trên menu là số tiền cuối cùng khách phải thanh toán. Thuế được khấu trừ ngầm bên trong.
                      </p>
                    </div>

                    {/* Option 2: Excluded */}
                    <div
                      onClick={() => setIncludesVat(false)}
                      className={`relative flex flex-col p-4 rounded-xl border-2 cursor-pointer transition-all ${!includesVat
                        ? 'border-primary bg-primary/5 shadow-sm'
                        : 'border-border bg-card hover:bg-surface/50'
                        }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-text text-sm">Chưa bao gồm VAT</span>
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center border ${!includesVat ? 'border-primary bg-primary text-white' : 'border-border'
                            }`}
                        >
                          {!includesVat && <CheckCircle2 className="w-3.5 h-3.5" />}
                        </div>
                      </div>
                      <p className="text-xs text-text-secondary leading-relaxed">
                        Giá hiển thị trên menu là giá trước thuế. Khi thanh toán sẽ cộng thêm tiền thuế VAT vào hóa đơn.
                      </p>
                    </div>
                  </div>

                  {/* Illustrative Simulation Table */}
                  <div className="rounded-xl border border-border bg-surface/20 p-4 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-text uppercase tracking-wider">
                      <HelpCircle className="w-3.5 h-3.5 text-accent" />
                      Minh họa tính toán (Ví dụ món niêm yết 100.000đ, VAT 8%)
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[500px] text-xs text-left">
                        <thead>
                          <tr className="border-b border-border text-text-secondary">
                            <th className="py-2 pr-3 font-medium">Cấu hình</th>
                            <th className="py-2 px-3 font-medium">Giá trước thuế</th>
                            <th className="py-2 px-3 font-medium">VAT (8%)</th>
                            <th className="py-2 pl-3 font-medium text-right">Khách phải trả</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          <tr className={includesVat ? 'bg-primary/10 font-medium' : ''}>
                            <td className="py-2.5 pr-3 text-text">
                              Giá menu đã bao gồm VAT {includesVat && '✓ (Hiện chọn)'}
                            </td>
                            <td className="py-2.5 px-3 text-text-secondary">
                              {priceBeforeTaxIncluded.toLocaleString('vi-VN')}đ
                            </td>
                            <td className="py-2.5 px-3 text-text-secondary">
                              {vatAmountIncluded.toLocaleString('vi-VN')}đ
                            </td>
                            <td className="py-2.5 pl-3 text-right font-bold text-primary">
                              {examplePrice.toLocaleString('vi-VN')}đ
                            </td>
                          </tr>
                          <tr className={!includesVat ? 'bg-primary/10 font-medium' : ''}>
                            <td className="py-2.5 pr-3 text-text">
                              Giá menu chưa bao gồm VAT {!includesVat && '✓ (Hiện chọn)'}
                            </td>
                            <td className="py-2.5 px-3 text-text-secondary">
                              {priceBeforeTaxExcluded.toLocaleString('vi-VN')}đ
                            </td>
                            <td className="py-2.5 px-3 text-text-secondary">
                              {vatAmountExcluded.toLocaleString('vi-VN')}đ
                            </td>
                            <td className="py-2.5 pl-3 text-right font-bold text-primary">
                              {totalCustomerPaysExcluded.toLocaleString('vi-VN')}đ
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Tax Categories Management Card (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border-border shadow-sm h-full flex flex-col">
            <CardHeader className="bg-surface/30 border-b border-border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Percent className="w-5 h-5 text-accent" />
                  <CardTitle className="text-lg">Danh mục Thuế suất</CardTitle>
                </div>
                <Button
                  size="sm"
                  onClick={() => setIsModalOpen(true)}
                  className="bg-primary hover:bg-primary-hover text-white gap-1.5 h-8 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm mức thuế
                </Button>
              </div>
              <CardDescription>
                Các mức thuế suất (%) được cấu hình cho từng món trong thực đơn
              </CardDescription>
            </CardHeader>

            <CardContent className="p-0 flex-1 overflow-y-auto max-h-[360px]">
              {isLoadingTax ? (
                <div className="py-8 text-center text-text-secondary text-sm">
                  Đang tải danh sách thuế suất...
                </div>
              ) : taxCategories.length === 0 ? (
                <div className="py-8 text-center text-text-secondary text-sm">
                  Chưa có mức thuế suất nào. Vui lòng bấm &quot;Thêm mức thuế&quot;.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {taxCategories.map((tax) => {
                    const isDefault = Number(tax.rate) === 8.0
                    return (
                      <div
                        key={tax.id}
                        className="flex items-center justify-between p-4 hover:bg-surface/20 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center font-bold text-accent text-sm">
                            {tax.rate}%
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-text text-sm">
                                Thuế suất {tax.rate}%
                              </span>
                              {isDefault && (
                                <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">
                                  Mặc định F&B
                                </Badge>
                              )}
                              {Number(tax.rate) === 0 && (
                                <Badge variant="outline" className="text-[10px] text-text-secondary">
                                  Miễn thuế
                                </Badge>
                              )}
                            </div>
                            <span className="text-xs text-text-secondary">
                              Mã danh mục: #{tax.id}
                            </span>
                          </div>
                        </div>

                        <div className="text-right text-xs text-text-secondary">
                          {tax.createdAt ? new Date(tax.createdAt).toLocaleDateString('vi-VN') : ''}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Section 2: Printer & Hardware Settings */}
      <Card className="border-border shadow-sm">
        <CardHeader className="bg-surface/30 border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Printer className="w-5 h-5 text-primary" />
              <div>
                <CardTitle className="text-lg">Cấu hình Máy in & Khổ giấy (Hardware)</CardTitle>
                <CardDescription>
                  Kết nối máy in nhiệt POS hoặc máy in văn phòng đã cài đặt trên hệ điều hành máy chủ Windows
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {printAgentStatus?.online ? (
                <Badge variant="outline" className="text-xs text-emerald-700 border-emerald-300 bg-emerald-50">
                  Print Agent: Online
                </Badge>
              ) : (
                <Badge variant="outline" className="text-xs text-amber-700 border-amber-300 bg-amber-50">
                  Print Agent: Offline (dùng in trình duyệt)
                </Badge>
              )}
              {isLoadingPrinters ? (
                <Badge variant="outline" className="animate-pulse">Đang quét máy in...</Badge>
              ) : (
                <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-300">
                  Tìm thấy {availablePrinters.length} máy in
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          {/* Auto-print toggles (stored in DB) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-border bg-surface/10 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-text text-sm">Tự động in phiếu ra món</h3>
                <p className="text-xs text-text-secondary mt-0.5">
                  Tự động in phiếu ra món khi bếp nhấn &quot;Ready&quot;.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs text-text-secondary">
                  {printReadyTicket ? 'Đang bật' : 'Tắt'}
                </span>
                <button
                  type="button"
                  onClick={() => setPrintReadyTicket(!printReadyTicket)}
                  className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${printReadyTicket ? 'bg-primary' : 'bg-border'
                    }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${printReadyTicket ? 'translate-x-5' : 'translate-x-1'
                      }`}
                  />
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-border bg-surface/10 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-text text-sm">Tự in order gửi bếp</h3>
                <p className="text-xs text-text-secondary mt-0.5">
                  Tự động in phiếu order tại máy Bếp ngay khi có đơn mới gửi vào bếp.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs text-text-secondary">
                  {printKitchenOrderTicket ? 'Đang bật' : 'Tắt'}
                </span>
                <button
                  type="button"
                  onClick={() => setPrintKitchenOrderTicket(!printKitchenOrderTicket)}
                  className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${printKitchenOrderTicket ? 'bg-primary' : 'bg-border'
                    }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${printKitchenOrderTicket ? 'translate-x-5' : 'translate-x-1'
                      }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Local printer list (stored in localStorage) */}
          <div className="p-5 rounded-xl border border-border bg-surface/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-text text-sm flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-primary" />
                  Danh sách máy in trên máy này (lưu LocalStorage)
                </h3>
                <p className="text-xs text-text-secondary mt-0.5">
                  Tự động lưu ngay trên trình duyệt của máy này. Mỗi loại phiếu sẽ dùng máy in đang bật đầu tiên khớp loại phiếu.
                </p>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={handleAddLocalPrinter}>
                <Plus className="w-4 h-4 mr-1.5" />
                Thêm máy in
              </Button>
            </div>

            {localPrinters.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-border text-center text-xs text-text-secondary">
                Chưa có máy in nào được cấu hình trên trình duyệt này. Hệ thống sẽ dùng khổ K80 mặc định hoặc cấu hình Local trên ROMS Print Agent.
              </div>
            ) : (
              <div className="space-y-3">
                {localPrinters.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg border border-border bg-surface space-y-3"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-text cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={(e) =>
                            handleUpdateLocalPrinter(item.id, { enabled: e.target.checked })
                          }
                          className="rounded border-border text-primary focus:ring-primary"
                        />
                        Bật
                      </label>

                      <select
                        value={item.printerName}
                        onChange={(e) =>
                          handleUpdateLocalPrinter(item.id, { printerName: e.target.value })
                        }
                        className="flex-1 min-w-[200px] px-3 py-1.5 text-sm bg-surface border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="">-- Mặc định / In qua trình duyệt --</option>
                        {availablePrinters.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>

                      <select
                        value={item.paperSize}
                        onChange={(e) =>
                          handleUpdateLocalPrinter(item.id, {
                            paperSize: e.target.value as PaperSize,
                          })
                        }
                        className="w-44 px-3 py-1.5 text-sm bg-surface border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="K80">Khổ K80 (80mm)</option>
                        <option value="K58">Khổ K58 (58mm)</option>
                        <option value="A5">Khổ A5</option>
                      </select>

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveLocalPrinter(item.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50 px-2"
                        title="Xóa máy in này"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-text-secondary mr-1">Áp dụng cho:</span>
                      {JOB_TYPE_OPTIONS.map((opt) => {
                        const checked = item.jobTypes.includes(opt.value)
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleToggleJobType(item.id, opt.value)}
                            className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${checked
                              ? 'bg-primary text-white border-primary'
                              : 'bg-surface text-text-secondary border-border hover:border-primary/50'
                              }`}
                          >
                            {opt.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Per-station printers (stored in DB KitchenStation.printerName) */}
          {kitchenStations.length > 0 && (
            <div className="p-5 rounded-xl border border-border bg-surface/10 space-y-3">
              <div className="flex items-center gap-2">
                <ChefHat className="w-4 h-4 text-accent" />
                <h3 className="font-semibold text-text text-sm">
                  Máy in riêng theo từng Trạm bếp (tùy chọn)
                </h3>
              </div>
              <p className="text-xs text-text-secondary">
                Dùng khi quán có nhiều khu bếp/bar tách máy in riêng. Nếu để trống, trạm sẽ dùng máy in chung hoặc cấu hình trên ROMS Print Agent.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {kitchenStations.map((station) => (
                  <div
                    key={station.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-surface"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text truncate">{station.name}</p>
                      <p className="text-[11px] text-text-secondary">
                        {station.isActive ? 'Đang hoạt động' : 'Đang tắt'}
                      </p>
                    </div>
                    <select
                      value={station.printerName || ''}
                      disabled={updatingStationId === station.id}
                      onChange={(e) => handleStationPrinterChange(station, e.target.value)}
                      className="w-52 px-2.5 py-1.5 text-xs bg-surface border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="">-- Theo máy in chung --</option>
                      {availablePrinters.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section 3: Store & Receipt Information */}
      <Card className="border-border shadow-sm">
        <CardHeader className="bg-surface/30 border-b border-border">
          <div className="flex items-center gap-2">
            <Store className="w-5 h-5 text-accent" />
            <div>
              <CardTitle className="text-lg">Thông tin Nhà hàng trên Biên lai & Hóa đơn</CardTitle>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Restaurant Name */}
            <div>
              <label className="block text-xs font-medium text-text mb-1 flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-text-secondary" />
                Tên nhà hàng / Quán ăn:
              </label>
              <input
                type="text"
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                placeholder="Nhà hàng ROMS"
                maxLength={255}
                className="w-full px-3 py-2 text-sm bg-surface border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>

            {/* Hotline / Phone */}
            <div>
              <label className="block text-xs font-medium text-text mb-1 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-text-secondary" />
                Số hotline / Điện thoại:
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0901 234 567"
                maxLength={30}
                className="w-full px-3 py-2 text-sm bg-surface border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>

            {/* Address */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-text mb-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-text-secondary" />
                Địa chỉ nhà hàng:
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="123 Đường Ẩm Thực, Quận 1, TP. Hồ Chí Minh"
                maxLength={500}
                className="w-full px-3 py-2 text-sm bg-surface border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>

            {/* Footer / Thank you note & Wifi */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-text mb-1 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-text-secondary" />
                Lời cảm ơn & Thông tin chân hóa đơn (Receipt Footer):
              </label>
              <textarea
                rows={2}
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                placeholder="Cảm ơn quý khách và hẹn gặp lại! Wifi: ROMS_VIP / Pass: 88888888"
                maxLength={500}
                className="w-full px-3 py-2 text-sm bg-surface border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
              />
              <span className="text-[11px] text-text-secondary mt-1 block">
                Thông tin này sẽ được in ở cuối mỗi phiếu tạm tính và hóa đơn thanh toán.
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modal create tax category */}
      <TaxCategoryModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['tax-categories'] })
        }}
      />
    </div>
  )
}
