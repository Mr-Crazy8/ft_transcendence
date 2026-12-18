const enabled = import.meta.env.DEV && import.meta.env.VITE_DEBUG_LOGS === 'true'

export function devLog(...args: unknown[]): void {
    if (enabled) console.log(...args)
}

export function devError(...args: unknown[]): void {
    if (enabled) console.error(...args)
}
