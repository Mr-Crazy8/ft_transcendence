import { Link } from 'react-router-dom'
import Avatar from '../Avatar'
import { useInterviewCooldown } from '../../hooks/useInterviewCooldown'
import { useI18n } from '../../i18n'
import { getConnections, getIncomingrequests, getOutgoingRequests, sendFriendRequest } from '../../friends/api'
import Button from '../ui/Button'
import { useEffect, useState} from "react"
import { useAuth } from '../../api/api'
import VerifiedBadge from '../ui/VerifiedBadge'
import { toast } from '../ui/ToastProvider'

type AuthorBlockProps = {
    authorId?: number
    avatarInitials: string
    avatarUrl?: string | null
    name: string
    role: string
    verified?: boolean
    authorUsername?: string
}

export default function AuthorBlock({
    authorId,
    authorUsername,
    avatarInitials,
    avatarUrl,
    name,
    role,
    verified = false,
}: AuthorBlockProps) {
    const { t } = useI18n()
    const { isFailed } = useInterviewCooldown()
    const userId = useAuth()?.id
    const canConnect =
    userId !== undefined && authorId !== undefined && userId !== authorId && !isFailed

    const connectKey = `${userId ?? ''}:${authorId ?? ''}`
    const [statusState, setStatusState] = useState<{
        key: string
        value: "loading" | "none" | "sent" | "connected" | "incoming" | "unavailable"
    } | null>(null)
    const status = statusState?.key === connectKey ? statusState.value : "loading"
    const [sending, setSending] = useState(false)
    const [requestError, setRequestError] = useState("")
    useEffect(() => {
        if (!canConnect)
            return
        let cancelled = false

        Promise.all([getConnections(), getOutgoingRequests(), getIncomingrequests()])
        .then(([Friends, sent, incoming]) => {
            if (cancelled)
                return
            if(Friends.some((item) => item.other_user.id === authorId))
                setStatusState({ key: connectKey, value: "connected" })
            else if (sent.some((item) => item.other_user.id === authorId))
                setStatusState({ key: connectKey, value: "sent" })
            else if (incoming.some((item) => item.other_user.id === authorId))
                setStatusState({ key: connectKey, value: "incoming" })
            else
                setStatusState({ key: connectKey, value: "none" })
        }) .catch(() => {
            if(!cancelled)
                    setStatusState({ key: connectKey, value: "unavailable" })
        })
        return () => { cancelled = true }
    }, [canConnect, authorId, userId, connectKey])
    async function handleConnect() {
        if(!canConnect || authorId === undefined || sending)
            return
        setSending(true)
        setRequestError("")
        try {
            await sendFriendRequest(authorId)
            setStatusState({ key: connectKey, value: "sent" })
            toast.success(t("Friend request sent."))
        } catch(error){
            const msg = error instanceof Error ? error.message : t("Could not send request")
            setRequestError(msg)
            toast.error(msg)
        } finally {
            setSending(false)
        }
        

    }
    const profilePath = authorUsername ? `/profile/${encodeURIComponent(authorUsername)}` : undefined
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b border-border-subtle pb-6 pt-2">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
                {profilePath ? (
                    <Link to={profilePath} className="shrink-0 hover:opacity-90 transition-opacity">
                        <Avatar name={name || avatarInitials} src={avatarUrl} size="w-10 h-10" />
                    </Link>
                ) : (
                    <Avatar name={name || avatarInitials} src={avatarUrl} size="w-10 h-10" />
                )}
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                        {profilePath ? (
                            <Link
                                to={profilePath}
                                className="text-sm font-semibold text-text-primary hover:text-brand transition-colors truncate max-w-full"
                            >
                                {name}
                            </Link>
                        ) : (
                            <span className="text-sm font-semibold text-text-primary truncate max-w-full">{name}</span>
                        )}
                        {verified && (
                            <VerifiedBadge variant="author" size="w-3.5 h-3.5"/>
                        )}
                        {role && (
                            <>
                                <span aria-hidden="true" className="text-xs text-text-muted">·</span>
                                <span className="text-xs text-text-secondary truncate max-w-full">{t(role)}</span>
                            </>
                        )}
                    </div>
                </div>
            </div>
            {canConnect && (
                <div className="text-end shrink-0 text-xs">
                    {status == "none" && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={handleConnect}
                            disabled={sending}
                            >
                            {sending ? t("Sending...") : t("Connect")}
                            </Button>
                    )}
                    {status === "sent" && <span role="status">{t("Request sent")}</span>}
                    {status ==="connected" && <span>{t("Connected")}</span>}
                    {status ==="incoming" && (
                        <Link to="/connections?tab=requests">{t("Review their request")}</Link>
                    )}
                    {status ==="unavailable" && (
                        <span role="status">{t("Could not load friendship status")}</span>
                    )}
                    {requestError && (
                        <p role="alert" className="mt-1 text-xs text-red-400">{requestError}</p>
                    )}
                    </div>
            )}
        </div>
    )
}