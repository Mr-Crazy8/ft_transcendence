import { useState } from 'react'
import CommentItem from './CommentItem'
import type { Author, CommentNode } from './discussionUtils'

type CommentListProps = {
    comments: CommentNode[]
    currentUser: Author | null
    postAuthorId: number
    readOnly?: boolean
    maxDepth?: number
    onCreate: (content: string, parentId: number | null) => Promise<void>
    onLike: (commentId: number) => Promise<void>
    onEdit: (commentId: number, content: string) => Promise<void>
    onDelete: (commentId: number) => Promise<void>
}

export default function CommentList({
    comments,
    currentUser,
    postAuthorId,
    readOnly,
    maxDepth,
    onCreate,
    onLike,
    onEdit,
    onDelete,
}: CommentListProps) {
    const [openReplyId, setOpenReplyId] = useState<number | null>(null)

    if (comments.length === 0) {
        return (
            <div className="rounded-lg border border-dashed border-[#2A2B35] p-6 text-center text-sm text-[#9E9EA7]">
                No comments yet. Be the first to share your thoughts!
            </div>
        )
    }

    return (
        <div className="space-y-4">
            {comments.map((comment) => (
                <CommentItem
                    key={comment.id}
                    comment={comment}
                    depth={0}
                    maxDepth={maxDepth}
                    currentUser={currentUser}
                    postAuthorId={postAuthorId}
                    readOnly={readOnly}
                    openReplyId={openReplyId}
                    onOpenReply={setOpenReplyId}
                    onCreate={onCreate}
                    onLike={onLike}
                    onEdit={onEdit}
                    onDelete={onDelete}
                />
            ))}
        </div>
    )
}
