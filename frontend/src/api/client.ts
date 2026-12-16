import { api } from '../api/api'
import { apiError } from './functions'
import { translate } from '../i18n'

export class ApiError extends Error {
    status: number
    data: unknown
    constructor(status: number, message: string, data?: unknown) {
        super(message)
        this.name = 'ApiError'
        this.status = status
        this.data = data
    }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers)
    if (options.body) headers.set('Content-Type', 'application/json')
    let res: Response
    try {
        res = await api(`/api${endpoint}`, { ...options, headers })
    } catch (err) {
        // Cancelled requests keep their AbortError: callers check for it.
        if (err instanceof DOMException && err.name === 'AbortError') throw err
        // fetch() rejects with untranslated, browser-specific text when the server is unreachable.
        throw new ApiError(0, translate('Cannot reach the server. Please try again in a moment.'))
    }
    if (res.status === 204) return null as T
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new ApiError(res.status, apiError(data ?? {}, translate('An error occurred')), data)
    return data as T
}

export const client = {
    get: <T>(endpoint: string, options?: RequestInit) => request<T>(endpoint, { ...options, method: 'GET' }),
    post: <T>(endpoint: string, body?: unknown, options?: RequestInit) => request<T>(endpoint, { ...options, method: 'POST', body: body ? JSON.stringify(body) : undefined }),
    patch: <T>(endpoint: string, body?: unknown, options?: RequestInit) => request<T>(endpoint, { ...options, method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
    put: <T>(endpoint: string, body?: unknown, options?: RequestInit) => request<T>(endpoint, { ...options, method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
    delete: <T>(endpoint: string, options?: RequestInit) => request<T>(endpoint, { ...options, method: 'DELETE' }),
}