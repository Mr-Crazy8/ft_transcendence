import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useI18n } from '../../i18n'

export type ToastVariant = 'success' | 'error' | 'info'

export type ToastItem = {
    id: number
    message: string
    variant: ToastVariant
}

type ToastContextValue = {
    show: (message: string, variant?: ToastVariant) => void
    success: (message: string) => void
    error: (message: string) => void
    info: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

type ToastListener = (message: string, variant: ToastVariant) => void
const listeners = new Set<ToastListener>()

// eslint-disable-next-line react-refresh/only-export-components
export const toast = {
    show: (message: string, variant: ToastVariant = 'info') => {
        listeners.forEach((fn) => fn(message, variant))
    },
    success: (message: string) => toast.show(message, 'success'),
    error: (message: string) => toast.show(message, 'error'),
    info: (message: string) => toast.show(message, 'info'),
}

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
    const { t } = useI18n()
    const [toasts, setToasts] = useState<ToastItem[]>([])

    const dismiss = useCallback((id: number) => {
        setToasts((prev) => prev.filter((item) => item.id !== id))
    }, [])

    const show = useCallback((message: string, variant: ToastVariant = 'info') => {
        const id = nextId++
        setToasts((prev) => [...prev.slice(-3), { id, message, variant }])
        window.setTimeout(() => {
            setToasts((prev) => prev.filter((item) => item.id !== id))
        }, 3800)
    }, [])

    useEffect(() => {
        listeners.add(show)
        return () => {
            listeners.delete(show)
        }
    }, [show])

    const value: ToastContextValue = {
        show,
        success: useCallback((msg: string) => show(msg, 'success'), [show]),
        error: useCallback((msg: string) => show(msg, 'error'), [show]),
        info: useCallback((msg: string) => show(msg, 'info'), [show]),
    }

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div
                aria-live="polite"
                aria-atomic="false"
                className="fixed bottom-20 md:bottom-5 end-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
            >
                {toasts.map((item) => {
                    const accent =
                        item.variant === 'success'
                            ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                            : item.variant === 'error'
                              ? 'border-danger/40 text-danger'
                              : 'border-brand/40 text-brand'

                    const dot =
                        item.variant === 'success'
                            ? 'bg-emerald-500'
                            : item.variant === 'error'
                              ? 'bg-danger'
                              : 'bg-brand'

                    return (
                        <div
                            key={item.id}
                            role="status"
                            className={`pointer-events-auto flex items-center gap-3 rounded-xl border bg-bg-surface/95 backdrop-blur-sm px-4 py-3 shadow-lg text-sm ${accent}`}
                        >
                            <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} aria-hidden="true" />
                            <p className="flex-1 min-w-0 break-words text-text-primary text-xs sm:text-sm leading-snug">
                                {item.message}
                            </p>
                            <button
                                type="button"
                                onClick={() => dismiss(item.id)}
                                aria-label={t('Dismiss notification')}
                                className="shrink-0 text-text-muted hover:text-text-primary transition-colors cursor-pointer p-0.5"
                            >
                                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                                    <path d="M18 6 6 18M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                    )
                })}
            </div>
        </ToastContext.Provider>
    )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextValue {
    const ctx = useContext(ToastContext)
    if (!ctx) {
        return {
            show: toast.show,
            success: toast.success,
            error: toast.error,
            info: toast.info,
        }
    }
    return ctx
}
