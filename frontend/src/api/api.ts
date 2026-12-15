import { useSyncExternalStore } from 'react'
import { translate } from '../i18n'

type RefreshResult = 'ok' | 'unauthorized' | 'retry_later'

const REFRESH_LEAD_MS = 60_000 // refresh 1 minute before access token expires

let accessToken: string | null = null
let accessTokenExpMs: number | null = null
let refreshTimer: ReturnType<typeof setTimeout> | null = null
let refreshPromise: Promise<RefreshResult> | null = null
let sessionDead = false
let authReady = false
let bootstrapping = false

function getTokenExpiryMs(token: string | null): number | null
{
	if (!token) return null
	try
	{
		const parts = token.split('.')
		if (parts.length !== 3) return null
		const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
		const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
		const payload = JSON.parse(atob(padded))
		return typeof payload?.exp === 'number' ? payload.exp * 1000 : null
	}
	catch
	{
		return null
	}
}

function clearRefreshTimer(): void
{
	if (refreshTimer !== null)
	{
		clearTimeout(refreshTimer)
		refreshTimer = null
	}
}

function scheduleProactiveRefresh(token: string | null): void
{
	clearRefreshTimer()
	accessTokenExpMs = getTokenExpiryMs(token)
	if (accessTokenExpMs === null || sessionDead)
		return
	const delay = Math.max(1_000, accessTokenExpMs - Date.now() - REFRESH_LEAD_MS)
	refreshTimer = setTimeout(() => {
		refreshTimer = null
		if (accessToken && !sessionDead)
			void tryRefreshStatus()
	}, delay)
}

function needsProactiveRefresh(): boolean
{
	return Boolean(
		accessToken &&
		accessTokenExpMs !== null &&
		Date.now() >= accessTokenExpMs - REFRESH_LEAD_MS
	)
}

const sessionEndHandlers = new Set<() => void>()

export function onSessionEnd(handler: () => void): () => void
{
	sessionEndHandlers.add(handler)
	return () => { sessionEndHandlers.delete(handler) }
}

function notifySessionEnd(): void
{
	sessionEndHandlers.forEach((fn) => {
		try { fn() } catch { /* ignore cleanup errors */ }
	})
}

function markSessionDead(): void
{
	if (sessionDead)
		return
	sessionDead = true
	clearRefreshTimer()
	notifySessionEnd()
	accessToken = null
	accessTokenExpMs = null
	setCurrentUser(null)
	if (window.location.pathname.toLowerCase() !== '/login'
		&& window.location.pathname.toLowerCase() !== '/register')
	{
		window.location.href = '/login'
	}
}

if (typeof document !== 'undefined')
{
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible' && !sessionDead && needsProactiveRefresh())
			void tryRefreshStatus()
	})
}

export type AuthUser = {
	id: number
	username: string
	email: string
	avatar_url: string | null
	expertise: string | null
	bio?: string | null
	interview_passed: boolean
	totp_enabled?: boolean
	has_password?: boolean
	interview_status?: 'passed' | 'failed' | 'pending' | 'unverified'
	interview_fail_count?: number
	interview_retry_after?: string | null
	interview_current_cooldown_hours?: number
	interview_next_cooldown_hours?: number
	interview_last_score?: number | null
	interview_last_feedback?: string[]
	interview_last_reason?: string | null
}
const skipRefPaths = new Set<string>(['/auth/login', '/auth/2fa/login', '/auth/register', '/auth/refresh'])

// The session lives in a module variable, so React needs a store to re-render
// when it appears/disappears (otherwise pages never learn a user is logged in).
let currentUser: AuthUser | null = null
const authListeners = new Set<() => void>()

function subscribeAuth(listener: () => void)
{
	authListeners.add(listener)
	return () => { authListeners.delete(listener) }
}

export function setCurrentUser(u: AuthUser | null)
{
	currentUser = u
	authListeners.forEach((l) => l())
}

export function getAuthReady(): boolean
{
	return authReady
}
export function useAuthReady(): boolean
{
	return useSyncExternalStore(subscribeAuth, getAuthReady)
}

export function getCurrentUser()
{
	return currentUser
}

export function useAuth(): AuthUser | null
{
	return useSyncExternalStore(subscribeAuth, getCurrentUser)
}

export function setAccessToken(t: string | null)
{
	accessToken = t
	if (t)
	{
		sessionDead = false
		scheduleProactiveRefresh(t)
	}
	else
	{
		clearRefreshTimer()
		accessTokenExpMs = null
	}
}

export function getAccessToken()
{
	return accessToken
}

async function tryRefreshStatus(): Promise<RefreshResult>
{
	if (refreshPromise)
		return refreshPromise
	refreshPromise = (async (): Promise<RefreshResult> => {
		try
		{
			const res = await fetch('/auth/refresh', {method: 'POST', credentials: 'include'})
			if (res.status === 429 || res.status >= 500)
			{
				if (res.status === 429 && accessToken && !sessionDead)
				{
					const retryAfterHeader = Number(res.headers.get('Retry-After'))
					const retrySec = Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
						? Math.min(120, Math.max(10, retryAfterHeader))
						: 30
					clearRefreshTimer()
					refreshTimer = setTimeout(() => {
						refreshTimer = null
						if (accessToken && !sessionDead && needsProactiveRefresh())
							void tryRefreshStatus()
					}, retrySec * 1000)
				}
				return 'retry_later'
			}
			if (!res.ok || res.status === 204)
				return 'unauthorized'
			const data = await res.json()
			if (typeof data?.access_token !== 'string')
				return 'unauthorized'
			accessToken = data.access_token
			sessionDead = false
			scheduleProactiveRefresh(accessToken)
			return 'ok'
		}
		catch
		{
			return 'retry_later'
		}
		finally
		{
			refreshPromise = null
		}
	})()
	return refreshPromise
}

export async function tryRefresh(): Promise<boolean>
{
	return (await tryRefreshStatus()) === 'ok'
}

export async function api(path: string, opts: RequestInit = {}): Promise<Response>
{
	if (sessionDead && !skipRefPaths.has(path))
	{
		return new Response(JSON.stringify({detail: translate('Session Expired')}), {status: 401, headers: {'Content-Type': 'application/json'}})
	}

	if (!skipRefPaths.has(path) && needsProactiveRefresh())
	{
		const status = await tryRefreshStatus()
		if (status === 'unauthorized' && accessTokenExpMs !== null && Date.now() >= accessTokenExpMs)
		{
			markSessionDead()
			return new Response(JSON.stringify({detail: translate('Session Expired')}), {status: 401, headers: {'Content-Type': 'application/json'}})
		}
	}

	const headers = new Headers(opts.headers)
	if (accessToken)
		headers.set('Authorization', `Bearer ${accessToken}`)
	let res = await fetch(path, { ...opts, headers, credentials: 'include'})

	if (res.status === 401 && !(skipRefPaths.has(path)))
	{
		const status = await tryRefreshStatus()
		if (status === 'ok')
		{
			headers.set('Authorization', `Bearer ${accessToken}`)
			res = await fetch(path, { ...opts, headers, credentials: 'include'})
		}
		else if (status === 'unauthorized')
		{
			markSessionDead()
		}
	}
	return res
}

export async function logout(): Promise<void>
{
	notifySessionEnd()
	try{
		await api('/auth/logout', {method: 'POST'})
	}	
	catch {
		// ignore logout network errors
	}
	setAccessToken(null)
	setCurrentUser(null)
	window.location.replace('/login')
}

export async function bootstrapAuth(): Promise<AuthUser | null>
{
	if (bootstrapping)
		return null
	bootstrapping = true
	try
	{
		const ok = await tryRefresh()
		if (!ok)
		{
			setCurrentUser(null)
			return null
		}
		try
		{
			const res = await api('/auth/me')
			if (!res.ok)
			{
				setAccessToken(null)
				setCurrentUser(null)
				return null
			}
			const user: AuthUser = await res.json()
			setCurrentUser(user)
			return user
		}
		catch
		{
			setAccessToken(null)
			setCurrentUser(null)
			return null
		}
	}
	finally
	{
		bootstrapping = false
		authReady = true
		authListeners.forEach((l) => l())
	}
}




export async function loadCurrentUser(): Promise<AuthUser | null> {
	try {
		const res = await api('/auth/me')
		if (!res.ok)
			return null
		const user: AuthUser = await res.json()
		setCurrentUser(user)
		return user
	}
	catch {
		return null
	}
}
