import NotificationItem from "./NotificationItem"
import { useState, useEffect } from "react"
import { chatApi } from "../api/chatApi"
import type { NotificationResponse } from "../types/api"
import { parseServerDate, timeAgo } from "../utils/datetime"


type SectionLabelProps = {
    label: string
}

function SectionLabel({label} :SectionLabelProps) {
    return (
        <div className="px-5 py-3 border-b-[#2A2B35]  border-surface-border/50  text-[11px] font-semibold text-gray-400 tracking-wider" >
            {label}
        </div>
    )
}

function parseNotification(content: string) {

    const match = content.match(/^New message from ([^:]+): ([\s\S]*)$/)

    if (match) {
        return {
            actorName: match[1],
            actionText: "sent you a message",
            context: "message",
            quote: match[2],
        }
    }

    return {
        actorName: "System",
        actionText: content,
        context: "notification",
        quote: undefined,
    }
}


function isToday(value: string) {
    const date = parseServerDate(value)
    const now = new Date()

    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()
}


export default function NotificationSection() {



    const [notifications, setNotifications] = useState<NotificationResponse[]>([])

    const [filter, setFilter] = useState<'all' | 'unread'>('all')

    const [loading, setLoading] = useState(true)

    const [error, setError] = useState<string | null>(null)

    const [reloadKey, setReloadKey] = useState(0)


    useEffect(() => {
        let cancelled = false
        setLoading(true)

        chatApi.fetchNotifications().then((data) => {
            if (cancelled) return
            setNotifications(data)
            setError(null)
        }).catch((err) => {
            console.error('Could not load notifications:', err)
            if (!cancelled) setError('Could not load notifications.')
        }).finally(() => {
            if (!cancelled) setLoading(false)    
        })
        return () => { cancelled = true}
    }, [reloadKey])


    const unreadCount = notifications.filter((n) => !n.is_read).length

    const handleMarkAllAsRead = async () => {
        const unread = notifications.filter((n) => !n.is_read)

        if (unread.length === 0) return


        try {

            await Promise.all(unread.map((n) => chatApi.markNotificationAsRead(n.id)))
            setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true})))
        } catch (err) {
            console.error('Could not mark all notifications as read:', err)
        }
    }

    const handleMarkAsRead = async (id: number) => {
        const target = notifications.find((n) => n.id === id)
        if (!target || target.is_read) return


        try {
            await chatApi.markNotificationAsRead(id)
            setNotifications((prev) => prev.map((n) => (n.id === id ? {...n, is_read: true} : n)))
        } catch (err) {
            console.error('Could not mark notification as read:', err)
        }
    }

    const displayedNotifications = filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications
    
    const todayNotifications = displayedNotifications.filter((n) => isToday(n.created_at))
    const earlierNotifications = displayedNotifications.filter((n) => !isToday(n.created_at))

    const renderNo

    return (
        <section className="bg-surface-card border  border-[#2A2B35] border-surface-border rounded-xl shadow-lg overflow-hidden w-full">



            <div className="p-4 border-b border-[#2A2B35] border-surface-border/80 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                    <button onClick={() => setFilter('all')} className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition ${filter === 'all' ? 'bg-[#252733] text-white border border-[#353744]/40' : 'text-gray-400 hover:text-gray-200'}`}>
                    All
                    </button>
                    <button  onClick={() => setFilter('unread')}  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition ${filter === 'unread' ? 'bg-[#252733] text-white border border-[#353744]/40': 'text-gray-400 hover:text-gray-200'}`}>
                        Unread . {unreadCount}
                    </button>
                </div>
                <button onClick={handleMarkAllAsRead}  className="text-xs text-indigo-400 hover:text-indigo-400 font-medium transition cursor-pointer">
                Mark all as read
                </button>
            </div>

            <div>
                <SectionLabel label="TODAY" />
                <div>
                    {displayedNotifications.map(
                    (n) => (
                        <NotificationItem 
                        key={n.id}
                        actorName={n.actorName}
                        actionText={n.type === "post_comment" ? `commented on your post` : n.type === "friend_request" ? "sent you a friend request" : "mentioned you in a discussion"}
                        context={n.type}
                        time={`${Math.round((Date.now() - new Date(n.created_at).getTime()) / 60000)} min ago`}
                        unread={!n.read}
                        quote={n.type === "post_comment" ? "This distinction between transparency and interpretability is essential." : undefined}
                    />)
                    )}
                </div>
            </div>

            <div>
                <SectionLabel label="EARLIER THIS WEEK" />
                <div>
                    {displayedNotifications.map(
                        (n) => {
                            const created = new Date(n.created_at)
                            const diffHours = (Date.now() - created.getTime())/ (1000 * 60 * 60)
                            if (diffHours < 24 || diffHours >= 168) return null
                            const timeago = diffHours < 1 ? `${Math.round((Date.now() - created.getTime()) / 60000 )} min ago` : diffHours === 1 ? '1h ago' : `${Math.round(diffHours)}h ago`

                            return (
                                <NotificationItem
                                key={n.id}
                                actorName={n.actorName}
                                actionText={n.type === "post_comment" ? `commented on your post` : n.type === "friend_request" ? "sent you a friend request" : "mentioned you in a discussion"}
                                context={n.type}
                                time={timeago}
                                unread={!n.read}
                                quote={n.type === "post_comment" ? "This distinction between transparency and interpretability is essential." : undefined}
                                />
                            )
                        }
                    )}
                </div>
            </div>

        </section>
    )
}