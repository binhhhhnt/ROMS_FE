import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { getApiErrorMessage } from '@/shared/lib/axios'
import { settingsApi } from '@/features/settings/api/settingsApi'
import type {
  KitchenStationRequest,
  KitchenStationResponse,
} from '@/features/kitchen/types/station.types'

const stationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên trạm')
    .max(100, 'Tên trạm tối đa 100 ký tự'),
  code: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập mã trạm')
    .max(50, 'Mã trạm tối đa 50 ký tự')
    .regex(/^[A-Za-z0-9_-]+$/, 'Mã trạm chỉ gồm chữ, số, dấu gạch ngang hoặc gạch dưới'),
  printerName: z.string().max(255, 'Tên máy in tối đa 255 ký tự'),
  isActive: z.boolean(),
})

type StationFormValues = z.infer<typeof stationSchema>

interface KitchenStationFormModalProps {
  station: KitchenStationResponse | null
  onClose: () => void
  onSave: (data: KitchenStationRequest) => Promise<void>
}

export function KitchenStationFormModal({
  station,
  onClose,
  onSave,
}: KitchenStationFormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const { data: systemPrinters = [] } = useQuery({
    queryKey: ['settings', 'printers'],
    queryFn: () => settingsApi.getAvailablePrinters(),
    staleTime: 60_000,
  })

  const { data: agentStatus } = useQuery({
    queryKey: ['settings', 'print-agent-status'],
    queryFn: () => settingsApi.getPrintAgentStatus(),
    staleTime: 30_000,
  })

  const printerOptions = Array.from(
    new Set([...(agentStatus?.printers ?? []), ...systemPrinters])
  ).filter(Boolean)

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<StationFormValues>({
    resolver: zodResolver(stationSchema),
    defaultValues: {
      name: station?.name ?? '',
      code: station?.code ?? '',
      printerName: station?.printerName ?? '',
      isActive: station?.isActive ?? true,
    },
  })

  const isActive = useWatch({ control, name: 'isActive' })

  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [])

  const submit = handleSubmit(async (values) => {
    setSubmitError(null)
    try {
      await onSave({
        name: values.name.trim(),
        code: values.code.trim().toUpperCase(),
        printerName: values.printerName.trim() || null,
        isActive: values.isActive,
        version: station?.version,
      })
    } catch (error) {
      setSubmitError(getApiErrorMessage(error))
    }
  })

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="station-dialog-title"
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault()
        if (!isSubmitting) onClose()
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-0 text-left text-text shadow-xl backdrop:bg-primary/40"
    >
      <div className="flex items-start justify-between gap-4 border-b border-border p-6">
        <div>
          <h2 id="station-dialog-title" className="text-xl font-bold text-primary">
            {station ? 'Chỉnh sửa trạm bếp' : 'Thêm trạm bếp mới'}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Phân chia màn hình KDS và máy in theo từng khu vực.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Đóng biểu mẫu"
          onClick={onClose}
          disabled={isSubmitting}
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      <form onSubmit={submit} noValidate aria-busy={isSubmitting}>
        <fieldset disabled={isSubmitting} className="flex flex-col gap-4 p-6">
          <div>
            <label htmlFor="station-name" className="mb-1.5 block text-sm font-semibold">
              Tên trạm <span className="text-status-cancelled">*</span>
            </label>
            <Input
              id="station-name"
              autoFocus
              maxLength={100}
              placeholder="VD: Bếp nóng, Quầy Bar, Bếp lạnh"
              error={!!errors.name}
              {...register('name')}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-status-cancelled">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="station-code" className="mb-1.5 block text-sm font-semibold">
              Mã trạm <span className="text-status-cancelled">*</span>
            </label>
            <Input
              id="station-code"
              maxLength={50}
              placeholder="VD: HOT_KITCHEN, BAR"
              error={!!errors.code}
              {...register('code')}
            />
            {errors.code && (
              <p className="mt-1 text-xs text-status-cancelled">{errors.code.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="station-printer" className="mb-1.5 block text-sm font-semibold">
              Máy in riêng của trạm (tùy chọn)
            </label>
            <Input
              id="station-printer"
              list="station-printer-options"
              maxLength={255}
              placeholder="Để trống để dùng máy in phiếu bếp chung"
              error={!!errors.printerName}
              {...register('printerName')}
            />
            <datalist id="station-printer-options">
              {printerOptions.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <p className="mt-1 text-xs text-muted">
              Nếu bỏ trống, phiếu của trạm này sẽ tự động in qua máy in phiếu ra món chung trong Cài đặt.
            </p>
            {errors.printerName && (
              <p className="mt-1 text-xs text-status-cancelled">
                {errors.printerName.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="station-active" className="mb-1.5 block text-sm font-semibold">
              Trạng thái hoạt động
            </label>
            <select
              id="station-active"
              disabled={Boolean(station?.isDefault)}
              value={isActive ? 'active' : 'inactive'}
              onChange={(e) =>
                setValue('isActive', e.target.value === 'active', {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
            >
              <option value="active">Đang hoạt động</option>
              <option value="inactive">Ngừng hoạt động</option>
            </select>
            {station?.isDefault && (
              <p className="mt-1 text-xs text-muted">
                Trạm mặc định luôn hoạt động và không thể vô hiệu hóa.
              </p>
            )}
          </div>

          {submitError && (
            <p
              role="alert"
              className="rounded-lg border border-status-cancelled/30 bg-status-cancelled/5 p-3 text-sm text-status-cancelled"
            >
              {submitError}
            </p>
          )}
        </fieldset>

        <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4 bg-surface/30">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Đang lưu...' : station ? 'Lưu thay đổi' : 'Tạo trạm'}
          </Button>
        </div>
      </form>
    </dialog>
  )
}
