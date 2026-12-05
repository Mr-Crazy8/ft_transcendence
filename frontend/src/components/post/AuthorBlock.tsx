import { Link } from 'react-router-dom'
import Avatar from '../Avatar'
import { useInterviewCooldown } from '../../hooks/useInterviewCooldown'
import { useI18n } from '../../i18n'

type AuthorBlockProps = {
    authorId?: number
    avatarInitials: string
    name: string
    role: string
    verified?: boolean
    onFollow?: () => void
}

export default function AuthorBlock({
    authorId,
    avatarInitials,
    name,
    role,
    verified = false,
    onFollow,
}: AuthorBlockProps) {
    const { t } = useI18n()
    const { isFailed } = useInterviewCooldown()

    const profilePath = authorId !== undefined ? `/profile/${authorId}` : undefined

    return (
        <div className="flex items-center justify-between gap-4 border-b border-[#2A2B35] pb-6 pt-2">
            <div className="flex items-center gap-3.5">
                {profilePath ? (
                    <Link to={profilePath} className="shrink-0 hover:opacity-90 transition-opacity">
                        <Avatar name={avatarInitials} size="w-10 h-10" />
                    </Link>
                ) : (
                    <Avatar name={avatarInitials} size="w-10 h-10" />
                )}
                <div>
                    <div className="flex items-center gap-2">
                        {profilePath ? (
                            <Link
                                to={profilePath}
                                className="text-sm font-semibold text-[#F4F4F7] hover:text-[#6C63FF] transition-colors"
                            >
                                {name}
                            </Link>
                        ) : (
                            <span className="text-sm font-semibold text-[#F4F4F7]">{name}</span>
                        )}
                        <span aria-hidden="true" className="text-xs text-[#5D5E6B]">.</span>
                        <span className="text-xs text-[#9E9EA7]">{role}</span>
                    </div>
                    {verified && (
                        <p className="text-[11.5px] text-[#5D5DE6B]">{t('Verified via AI')}</p>
                    )}
                </div>
            </div>
            {onFollow && !isFailed && (
                <button
                    type="button"
                    onClick={onFollow}
                    className="rounded-full border border-[#2A2B35] bg-[#14151C] px-4 py-1.5 font-medium text-[#F4F4F7] transition-colors hover:border-[#6C63FF] hover:text-white"
                >
                    {t('Follow')}
                </button>
            )}
        </div>
    )
}