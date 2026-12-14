import type { ReactNode } from 'react'
import { useI18n } from '../../i18n'

export function PostCardSkeleton({ count = 3 }: { count?: number }) {
    const { t } = useI18n()
    return (
        <div aria-busy="true" aria-label={t('Loading posts')}>
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="border-b border-border-subtle py-8 animate-pulse">
                    <div className="mb-3 flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded-full bg-bg-elevated" />
                        <div className="h-3 w-24 rounded bg-bg-elevated" />
                        <div className="h-3 w-16 rounded bg-bg-elevated" />
                    </div>
                    <div className="mb-3 h-7 w-3/4 rounded bg-bg-elevated" />
                    <div className="space-y-2 max-w-2xl mb-5">
                        <div className="h-3.5 w-full rounded bg-bg-elevated" />
                        <div className="h-3.5 w-5/6 rounded bg-bg-elevated" />
                    </div>
                    <div className="flex items-center gap-5">
                        <div className="h-4 w-12 rounded bg-bg-elevated" />
                        <div className="h-4 w-12 rounded bg-bg-elevated" />
                    </div>
                </div>
            ))}
        </div>
    )
}

export function PostDetailSkeleton() {
    const { t } = useI18n()
    return (
        <section className="w-full mx-auto max-w-3xl py-8 animate-pulse" aria-busy="true" aria-label={t('Loading post')}>
            <div className="flex items-center gap-3 mb-5">
                <div className="h-4 w-28 rounded bg-bg-elevated" />
                <div className="h-4 w-20 rounded bg-bg-elevated" />
            </div>
            <div className="h-10 w-4/5 rounded bg-bg-elevated mb-3" />
            <div className="h-10 w-2/3 rounded bg-bg-elevated mb-8" />
            <div className="space-y-3 mb-10">
                <div className="h-4 w-full rounded bg-bg-elevated" />
                <div className="h-4 w-full rounded bg-bg-elevated" />
                <div className="h-4 w-5/6 rounded bg-bg-elevated" />
                <div className="h-4 w-4/5 rounded bg-bg-elevated" />
            </div>
            <div className="flex items-center gap-3 border-t border-border-subtle pt-6">
                <div className="h-10 w-10 rounded-full bg-bg-elevated" />
                <div className="space-y-2">
                    <div className="h-3.5 w-32 rounded bg-bg-elevated" />
                    <div className="h-3 w-24 rounded bg-bg-elevated" />
                </div>
            </div>
        </section>
    )
}

type EmptyStateProps = {
    title: string
    description?: string
    action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
    return (
        <div className="my-10 rounded-2xl border border-dashed border-border-subtle bg-bg-surface/60 px-6 py-12 text-center">
            <p className="font-[Newsreader,Georgia,serif] text-xl text-text-primary">{title}</p>
            {description && (
                <p className="mt-2 mx-auto max-w-md text-sm text-text-secondary leading-relaxed">
                    {description}
                </p>
            )}
            {action && <div className="mt-5 flex justify-center">{action}</div>}
        </div>
    )
}
