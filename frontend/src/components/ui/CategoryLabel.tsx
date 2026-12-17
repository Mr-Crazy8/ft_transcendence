import type { ReactNode } from 'react'

type CategoryLabelProps = {
    children: ReactNode
}

export default function CategoryLabel({ children }: CategoryLabelProps) {
    return (
        <span
            className={`text-[11px] font-semibold uppercase tracking-[0.08em] text-brand`}>
            {children}
        </span>
    )
}