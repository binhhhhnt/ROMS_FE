import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

/** Catches unexpected render errors so the app shows a recoverable fallback instead of a white screen. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo)
  }

  render() {
    const { error } = this.state
    if (!error) {
      return this.props.children
    }

    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-card border border-border rounded-2xl p-6 shadow-lg flex flex-col gap-4 text-left">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-status-cancelled/10 text-status-cancelled shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-text">Đã xảy ra lỗi hiển thị</h2>
              <p className="text-xs text-muted mt-0.5">
                Vui lòng chụp lại thông tin bên dưới để kiểm tra, sau đó tải lại trang.
              </p>
            </div>
          </div>

          <pre className="text-xs font-mono bg-surface border border-border rounded-lg p-3 overflow-x-auto text-status-cancelled whitespace-pre-wrap break-words">
            {`${window.location.pathname}\n${error.name}: ${error.message}`}
          </pre>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.location.assign('/tables')}
            >
              Về Sơ đồ bàn
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => window.location.reload()}
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              Tải lại trang
            </Button>
          </div>
        </div>
      </div>
    )
  }
}
