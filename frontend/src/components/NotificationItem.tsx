import Avatar from "./Avatar"
import UnreadDot from "./ui/UnreadDot"

type NotificationItemProps = {
    actorName:  string
    avatarSrc?: string | null
    actionText: string
    context:    string
    time:       string
    unread:     boolean
    quote?:     string
    onClick?: () => void
}


export default function NotificationItem({actorName, avatarSrc, actionText, context, time, unread, quote, onClick} : NotificationItemProps)
{
    return (
        <div
            onClick={onClick}
            role={onClick ? "button" : undefined}
            tabIndex={onClick ? 0 : undefined}
            onKeyDown={onClick ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onClick()
                }
            } : undefined}
            className={`flex items-start gap-3 sm:gap-4 px-4 sm:px-6 py-3.5 sm:py-4 border-s-2 transition-colors ${
                onClick ? 'cursor-pointer ' : ''
            }${
                unread
                    ? 'bg-bg-surface hover:bg-bg-elevated border-s-[#38E8A0]'
                    : 'bg-bg-surface hover:bg-bg-elevated border-s-transparent'
            }`}
        >
            <Avatar name={actorName} src={avatarSrc} size="w-9 h-9 sm:w-10 sm:h-10 shrink-0" />

            <div className="flex-1 min-w-0">
                <p className={`text-sm leading-relaxed break-words ${unread ? 'text-text-primary' : 'text-text-secondary'}`}>
                    <strong className="font-semibold text-text-primary">{actorName}</strong>{' '}
                    {actionText}
                </p>

                {quote && (
                    <p className="mt-1.5 ps-3 border-s-2 border-border-subtle text-xs sm:text-sm italic text-text-secondary break-words">
                        "{quote}"
                    </p>
                )}

                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#6E7080]">
                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-bg-elevated text-text-secondary text-[11px] font-medium">
                        {context}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{time}</span>
                </div>
            </div>

            {unread && (
                <div className="flex items-center pt-1.5 shrink-0">
                    <UnreadDot />
                </div>
            )}
        </div>
    )
}
