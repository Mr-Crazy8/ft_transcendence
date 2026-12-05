import DiscussionHeader from './DiscussionHeader'
import CommentComposer from './CommentComposer'
import CommentList from './CommentList'
import type { Comment } from '../../types/posts'
import { useInterviewCooldown } from '../../hooks/useInterviewCooldown'
import { useI18n } from '../../i18n'

type DiscussionSectionProps = {
    comments: Comment[]
    postAuthorId?: number
}


export default function DiscussionSection({ comments, postAuthorId} : DiscussionSectionProps) {
    const { t } = useI18n()
    const { isFailed } = useInterviewCooldown()

    return (
        <section className="space-y-6">
            <DiscussionHeader count={comments.length} />
            {isFailed ? (
                <div className="border border-[#2A2B35] rounded-lg p-4 bg-[#14151C] text-xs text-[#9E9EA7]">
                    {t('Read-only mode: pass the verification interview to join the discussion.')}
                </div>
            ) : (
                <CommentComposer postAuthorId={postAuthorId} />
            )}
            <CommentList comments={comments} postAuthorId={postAuthorId} />
        </section>
    )
}

