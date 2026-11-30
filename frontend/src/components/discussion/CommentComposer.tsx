import Avatar from '../Avatar'
import Button from '../ui/Button'
import { useAuth } from '../../utils/api'
import { useI18n } from '../../i18n'

type CommentComposerProps = {
    postAuthorId?: number
}



export default function CommentComposer({ postAuthorId }: CommentComposerProps) {
    const { t } = useI18n()
    const user = useAuth()

    return (
        <div className="flex items-center gap-3 border border-[#2A2B35] rounded-lg p-4 bg-[#14151C]">
            <Avatar name={user?.username ?? 'you'} src={user?.avatar_url} size="w-8 h-8"/>
            <div className="flex-1">
                <textarea 
                className="w-full min-h-[80px] resize-none bg-transparent border-none outline-none text-sm text-[#C4C9D5] placeholder-[#6D7689] placeholder:text-[#6D7689]"
                placeholder={t('Write a comment...')}         
                rows={2}
                />
                <div className="flex justify-end mt-2">
                    <Button type="button" size="sm">{t('Contribute')}</Button>
                </div>
            </div>
            {postAuthorId && (
                <span className="text-[11px] font-medium text-[#818CF8]">
                    {t('Posting as {name}', { name: user?.username ?? 'you' })}
                </span>
            )}
        </div>
    )
}