import Avatar from '../Avatar'
import { useInterviewCooldown } from '../../hooks/useInterviewCooldown'
import { useI18n } from '../../i18n'


type AuthorBlockProps = {
    avatarInitials: string
    name: string
    role: string
    verified?: boolean
    onFollow?: () => void
}


export default function AuthorBlock({
    avatarInitials,
    name,
    role,
    verified = false,
    onFollow,
}: AuthorBlockProps) {
    const { t } = useI18n()
    const { isFailed } = useInterviewCooldown()

    return (
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2A2B35] pb-6 pt-2">
            <div className="flex items-center gap-3.5 min-w-0">
                <Avatar name={avatarInitials} size="w-10 h-10 shrink-0" />
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-[#F4F4F7]">{name}</span>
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