import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { api, setAccessToken, setCurrentUser } from '../../api/api'
import { useInterviewCooldown } from '../../hooks/useInterviewCooldown'
import { useI18n } from '../../i18n'

type SidebarLinkProps = {
    to: string
    label: string
    icon: ReactNode
    end?: boolean
}

function SidebarLink({ to, label, icon, end }: SidebarLinkProps) {
    const { t } = useI18n()
    return (
        <NavLink
            to={to}
            end={end}
            className={({ isActive }) => `shrink-0 md:w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                isActive ? 'bg-[#1e2029] text-[#F4F4F7] border border-[#3F404E]': 'text-[#9E9EA7] hover:bg-[#1a1b23] hover:text-[#F4F4F7]'
            }`}
        >
            {icon}
            <span className="hidden md:block">{t(label)}</span>
        </NavLink>
    )
}

const iconClass = 'w-4.5 h-4.5 shrink-0'

async function logout() {
    try {
        await api('/auth/logout', { method: 'POST' })
    } catch (err) {
        console.error('Failed to logout', err)
    } finally {
        setAccessToken(null)
        setCurrentUser(null)
        window.location.href = '/login'
    }
}

export default function Sidebar() {
    const { t } = useI18n()
    const { isFailed, isLocked, compactCountdown } = useInterviewCooldown()
    return (
        <aside className="w-full md:w-64 flex flex-row md:flex-col bg-[#14151C] border-b md:border-b-0 md:border-e border-[#2a2b35] shrink-0 md:sticky md:top-16 md:self-start md:h-[calc(100vh-4rem)]">
            <nav className="flex-1 p-4 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto">

                <SidebarLink
                    to="/feed"
                    end
                    label="Feed"
                    icon={
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={iconClass}><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
                    }
                />

                <SidebarLink
                    to="/explore"
                    label="Explore"
                    icon={
                        <svg className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                            <path d="M12 21a9 9 0 100-18 9 9 0 000 18z" strokeLinecap="round" strokeLinejoin="round"></path>
                            <path d="M15.5 8.5l-2.5 5.5-5.5 2.5 2.5-5.5 5.5-2.5z" strokeLinecap="round" strokeLinejoin="round"></path>
                        </svg>
                    }
                />

                <SidebarLink
                    to="/friends"
                    label="Friends"
                    icon={
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" className={iconClass}>
                            <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M18 7.16a.6.6 0 0 0-.19 0a2.573 2.573 0 0 1-2.48-2.58c0-1.43 1.15-2.58 2.58-2.58a2.58 2.58 0 0 1 2.58 2.58A2.59 2.59 0 0 1 18 7.16m-1.03 7.28c1.37.23 2.88-.01 3.94-.72c1.41-.94 1.41-2.48 0-3.42c-1.07-.71-2.6-.95-3.97-.71M5.97 7.16c.06-.01.13-.01.19 0a2.573 2.573 0 0 0 2.48-2.58C8.64 3.15 7.49 2 6.06 2a2.58 2.58 0 0 0-2.58 2.58c.01 1.4 1.11 2.53 2.49 2.58M7 14.44c-1.37.23-2.88-.01-3.94-.72c-1.41-.94-1.41-2.48 0-3.42c1.07-.71 2.6-.95 3.97-.71M12 14.63a.6.6 0 0 0-.19 0a2.573 2.573 0 0 1-2.48-2.58c0-1.43 1.15-2.58 2.58-2.58a2.58 2.58 0 0 1 2.58 2.58c-.01 1.4-1.11 2.54-2.49 2.58m-2.91 3.15c-1.41.94-1.41 2.48 0 3.42c1.6 1.07 4.22 1.07 5.82 0c1.41-.94 1.41-2.48 0-3.42c-1.59-1.06-4.22-1.06-5.82 0"/>
                        </svg>
                    }
                />

                <SidebarLink
                    to="/messages"
                    label="Messages"
                    icon={
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={iconClass}><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M7 11h10"/><path d="M7 15h6"/><path d="M7 7h8"/></svg>
                    }
                />

                <SidebarLink
                    to="/notifications"
                    label="Notifications"
                    icon={
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={iconClass}><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>
                    }
                />

                <SidebarLink
                    to="/settings"
                    label="Settings"
                    icon={
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={iconClass}><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/></svg>
                    }
                />

                {isFailed && (
                    <Link
                        to={isLocked ? '/interview/failed' : '/interview'}
                        title={isLocked ? t('Retake locked ({time})', { time: compactCountdown }) : t('Retake Interview')}
                        className={`shrink-0 md:hidden px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 border ${
                            isLocked
                                ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                                : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40'
                        }`}
                    >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                            {isLocked ? (
                                <>
                                    <circle cx="12" cy="12" r="9" />
                                    <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
                                </>
                            ) : (
                                <path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5" strokeLinecap="round" strokeLinejoin="round" />
                            )}
                        </svg>
                        <span className="font-mono">{isLocked ? compactCountdown : t('Retake')}</span>
                    </Link>
                )}

            </nav>

            {isFailed && (
                <div className="hidden md:block px-4 pb-3">
                    <Link
                        to={isLocked ? '/interview/failed' : '/interview'}
                        className={`block rounded-xl p-3.5 border transition-colors ${
                            isLocked
                                ? 'bg-[#19171B] border-amber-500/25 hover:border-amber-500/45'
                                : 'bg-indigo-500/10 border-indigo-500/35 hover:bg-indigo-500/15'
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                                className={`text-[10px] font-semibold uppercase tracking-wider ${
                                    isLocked ? 'text-amber-400' : 'text-indigo-300'
                                }`}
                            >
                                {isLocked ? t('Read-Only Mode') : t('Verification Ready')}
                            </span>
                            <span
                                className={`w-2 h-2 rounded-full ${
                                    isLocked ? 'bg-amber-400' : 'bg-emerald-400'
                                }`}
                                aria-hidden="true"
                            />
                        </div>
                        <p className="text-xs font-medium text-[#F4F4F7]">
                            {t('Retake Interview')}
                        </p>
                        <p className="text-[11px] text-[#9E9EA7] mt-0.5 font-mono">
                            {isLocked
                                ? t('Unlocks in {time}', { time: compactCountdown })
                                : t('Cooldown complete — start now')}
                        </p>
                    </Link>
                </div>
            )}

            <div className="p-2 md:p-4 md:border-t border-[#2a2b35]">
                <button
                    onClick={logout}
                    type="button"
                    className="w-full text-start px-3 py-2 rounded-lg text-sm font-medium text-[#EF4444] hover:bg-[#1a1b23] hover:text-[#F87171] transition-colors flex items-center gap-2"
                >
                    <svg className={`${iconClass} rtl:-scale-x-100`} fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    <span className="hidden md:block">{t('Log out')}</span>
                </button>
            </div>
        </aside>
    )
}
