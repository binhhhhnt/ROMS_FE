import { Link } from 'react-router-dom'
import { Printer, Sliders } from 'lucide-react'
import { useAuthStore } from '@/app/store/authStore'
import { Button } from '@/shared/components/ui/button'
import { LocalPrinterSettingsSection } from '@/features/settings/components/LocalPrinterSettingsSection'

export function PrinterSettingsPage() {
  const user = useAuthStore((s) => s.user)
  const isOwner = user?.role === 'OWNER'

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2">
            <Printer className="w-6 h-6 text-primary" />
            Cài đặt Máy in trên máy này
          </h1>
          <p className="text-text-secondary mt-1 text-sm">
            Cấu hình máy in và khổ giấy cho trình duyệt trên thiết bị hiện tại (không ảnh hưởng đến máy khác).
          </p>
        </div>

        {isOwner && (
          <Link to="/owner/settings">
            <Button variant="outline" size="sm">
              <Sliders className="w-4 h-4 mr-2" />
              Cài đặt nhà hàng & Thuế
            </Button>
          </Link>
        )}
      </div>

      <LocalPrinterSettingsSection />
    </div>
  )
}
