import { useEffect, useState } from 'react'

export default function ReadingProgressBar() {
    const [progress, setProgress] = useState(0)

    useEffect(() => {
        let rafId = 0

        const update = () => {
            rafId = 0
            const scrollTop = window.scrollY || document.documentElement.scrollTop
            const docHeight = document.documentElement.scrollHeight - window.innerHeight
            if (docHeight <= 0) {
                setProgress(0)
                return
            }
            const pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100))
            setProgress(pct)
        }

        const onScroll = () => {
            if (rafId) return
            rafId = window.requestAnimationFrame(update)
        }

        update()
        window.addEventListener('scroll', onScroll, { passive: true })
        window.addEventListener('resize', onScroll, { passive: true })
        return () => {
            if (rafId) window.cancelAnimationFrame(rafId)
            window.removeEventListener('scroll', onScroll)
            window.removeEventListener('resize', onScroll)
        }
    }, [])

    return (
        <div
            aria-hidden="true"
            className="fixed top-16 inset-x-0 z-40 h-0.5 bg-transparent pointer-events-none"
        >
            <div
                className="h-full bg-gradient-to-r from-[var(--color-brand-start)] to-[var(--color-brand-end)] transition-[width] duration-75 ease-out"
                style={{ width: `${progress}%` }}
            />
        </div>
    )
}
