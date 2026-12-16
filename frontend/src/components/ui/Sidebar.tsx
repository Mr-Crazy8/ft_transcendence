
import { logout, useAuth, useAuthReady } from '../../api/api'
import { useEffect, useState, useCallback, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'

import { chatApi } from '../../api/chatApi'
import { socketManager } from '../../api/socket'
import { useInterviewCooldown } from '../../hooks/useInterviewCooldown'
import { useI18n } from '../../i18n'

type SidebarLinkProps = {
    to: string
    label: string
    icon: ReactNode
    badge?: number
    end?: boolean
    onNavigate?: () => void
}

function SidebarLink({ to, label, icon, badge, end, onNavigate }: SidebarLinkProps) {
    const { t } = useI18n()
    return (
        <NavLink
            to={to}
            end={end}
            onClick={onNavigate}
            aria-label={t(label)}
            title={t(label)}
            className={({ isActive }) => `shrink-0 md:w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                isActive ? 'bg-bg-elevated text-text-primary border border-border-strong': 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary'
            }`}
        >
            {icon}
            <span>{t(label)}</span>
            {badge !== undefined && badge > 0 && (
                <span className="ms-auto rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white tabular-nums">
                    {badge > 99 ? '99+' : badge}
                </span>
            )}
        </NavLink>
    )
}

const iconClass = 'w-4.5 h-4.5 shrink-0'

export default function Sidebar() {
    const { t } = useI18n()
    const { isFailed, isLocked, compactCountdown } = useInterviewCooldown()
    const [unreadMessages, setUnreadMessages] = useState(0)
    const [unreadNotifications, setUnreadNotifications] = useState(0)
    // The sidebar renders before the session is restored. Firing the chat calls
    // (or opening the socket) before then produced two 401s and an empty
    // "Socket error:" in the console on every load, so wait for auth.
    const authReady = useAuthReady()
    const user = useAuth()
    const signedIn = authReady && user !== null
    const userId = user?.id ?? null

    const refreshUnreadMessages = useCallback(() => {
        chatApi.fetchUnreadCount()
            .then((res) => setUnreadMessages(res.unread_count ?? 0))
            .catch(() => {})
    }, [])

    const refreshUnreadNotifications = useCallback(() => {
        chatApi.fetchNotifications(1, 1)
            .then((res) => {
                setUnreadNotifications(res.unread_count ?? 0)
            })
            .catch(() => {})
    }, [])

    useEffect(() => {
        if (!signedIn) return
        refreshUnreadMessages()
        refreshUnreadNotifications()
    }, [signedIn, refreshUnreadMessages, refreshUnreadNotifications])

    useEffect(() => {
        if (!signedIn) return

        socketManager.connect()

        const handleMessageUpdate = () => refreshUnreadMessages()
        // Our own sends also arrive as message:new; they never change our unread count.
        const handleNewMessage = (payload: { sender_id?: number }) => {
            if (payload?.sender_id !== userId) refreshUnreadMessages()
        }
        const handleNotificationUpdate = () => refreshUnreadNotifications()
        const handleSocketNotification = () => {
            refreshUnreadNotifications()
            refreshUnreadMessages()
        }

        // Catch up on events missed while the connection was down.
        socketManager.on('connect', handleSocketNotification)
        socketManager.on('message:new', handleNewMessage)
        socketManager.on('unread:update', handleMessageUpdate)
        socketManager.on('notification:new', handleSocketNotification)
        window.addEventListener('notifications:updated', handleNotificationUpdate)
        window.addEventListener('messages:updated', handleMessageUpdate)

        return () => {
            socketManager.off('connect', handleSocketNotification)
            socketManager.off('message:new', handleNewMessage)
            socketManager.off('unread:update', handleMessageUpdate)
            socketManager.off('notification:new', handleSocketNotification)
            window.removeEventListener('notifications:updated', handleNotificationUpdate)
            window.removeEventListener('messages:updated', handleMessageUpdate)
        }
    }, [signedIn, userId, refreshUnreadMessages, refreshUnreadNotifications])
    const feedIcon = (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={iconClass}><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
    )
    const exploreIcon = (
        <svg className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
            <path d="M12 21a9 9 0 100-18 9 9 0 000 18z" strokeLinecap="round" strokeLinejoin="round"></path>
            <path d="M15.5 8.5l-2.5 5.5-5.5 2.5 2.5-5.5 5.5-2.5z" strokeLinecap="round" strokeLinejoin="round"></path>
        </svg>
    )
    const friendsIcon = (
        <svg className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
            <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    )
    const messagesIcon = (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={iconClass}><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M7 11h10"/><path d="M7 15h6"/><path d="M7 7h8"/></svg>
    )
    const notificationsIcon = (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={iconClass}><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>
    )
    const settingsIcon = (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={iconClass}><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/></svg>
    )

    const mobileTabs = [
        { to: '/feed', end: true, label: 'Feed', icon: feedIcon },
        { to: '/explore', label: 'Explore', icon: exploreIcon },
        { to: '/connections', label: 'Friends', icon: friendsIcon },
        { to: '/messages', label: 'Messages', icon: messagesIcon, badge: unreadMessages },
        { to: '/notifications', label: 'Notifications', icon: notificationsIcon, badge: unreadNotifications },
    ]

    return (
        <>
        {/* Desktop left rail */}
        <aside className="hidden md:flex md:w-52 lg:w-64 flex-col bg-bg-surface border-e border-border-subtle shrink-0 sticky top-16 self-start h-[calc(100dvh-4rem)]">
            <nav id="primary-navigation" className="flex flex-1 p-4 flex-col gap-1 overflow-y-auto">
                <SidebarLink to="/feed" end label="Feed" icon={feedIcon} />
                <SidebarLink to="/explore" label="Explore" icon={exploreIcon} />
                <SidebarLink to="/connections" label="Friends" icon={friendsIcon} />
                <SidebarLink to="/messages" label="Messages" badge={unreadMessages} icon={messagesIcon} />
                <SidebarLink to="/notifications" label="Notifications" badge={unreadNotifications} icon={notificationsIcon} />
                <SidebarLink to="/settings" label="Settings" icon={settingsIcon} />
            </nav>

            {isFailed && (
                <div className="px-4 pb-3">
                    <Link
                        to={isLocked ? '/interview/failed' : '/interview'}
                        className={`block rounded-xl p-3.5 border transition-colors ${
                            isLocked
                                ? 'bg-amber-500/10 border-amber-500/30 hover:border-amber-500/50'
                                : 'bg-brand/10 border-brand/30 hover:bg-brand/15'
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                                className={`text-[10px] font-semibold uppercase tracking-wider ${
                                    isLocked ? 'text-amber-700 dark:text-amber-300' : 'text-brand'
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
                        <p className="text-xs font-medium text-text-primary">
                            {t('Retake Interview')}
                        </p>
                        <p className="text-[11px] text-text-secondary mt-0.5 font-mono">
                            {isLocked
                                ? t('Unlocks in {time}', { time: compactCountdown })
                                : t('Cooldown complete — start now')}
                        </p>
                    </Link>
                </div>
            )}

            <div className="p-4 border-t border-border-subtle shrink-0 space-y-2">
                <div className="flex items-center gap-3 px-3 text-[11px] text-text-muted">
                    <Link to="/privacy" className="hover:text-text-primary transition-colors">
                        {t('Privacy Policy')}
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link to="/terms" className="hover:text-text-primary transition-colors">
                        {t('Terms of Service')}
                    </Link>
                </div>
                <button
                    onClick={logout}
                    type="button"
                    aria-label={t('Log out')}
                    title={t('Log out')}
                    className="w-full text-start px-3 py-2 rounded-lg text-sm font-medium text-danger hover:bg-bg-elevated transition-colors flex items-center gap-2 cursor-pointer"
                >
                    <svg className={`${iconClass} rtl:-scale-x-100`} fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24"><path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    <span>{t('Log out')}</span>
                </button>
            </div>
        </aside>

        {/* Mobile bottom tab bar */}
        <nav
            aria-label={t('Primary navigation')}
            className="md:hidden fixed bottom-0 inset-x-0 z-40 min-h-16 pb-[env(safe-area-inset-bottom)] bg-bg-surface/95 backdrop-blur-sm border-t border-border-subtle flex items-center justify-around px-1"
        >
            {mobileTabs.map((tab) => (
                <NavLink
                    key={tab.to}
                    to={tab.to}
                    end={tab.end}
                    aria-label={t(tab.label)}
                    className={({ isActive }) =>
                        `relative flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 py-1.5 rounded-lg text-[10px] font-medium transition-colors ${
                            isActive ? 'text-brand' : 'text-text-secondary hover:text-text-primary'
                        }`
                    }
                >
                    <span className="relative">
                        {tab.icon}
                        {tab.badge !== undefined && tab.badge > 0 && (
                            <span className="absolute -top-1.5 -end-2 min-w-[16px] h-4 px-1 rounded-full bg-brand text-[9px] font-semibold text-white flex items-center justify-center tabular-nums leading-none">
                                {tab.badge > 99 ? '99+' : tab.badge}
                            </span>
                        )}
                    </span>
                    <span className="truncate max-w-full px-0.5">{t(tab.label)}</span>
                </NavLink>
            ))}
        </nav>
        </>
    )
}