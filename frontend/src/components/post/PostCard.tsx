import type { Post } from '../../types/posts'
import CategoryLabel from '../ui/CategoryLabel'
import PostActions from './PostActions'
import PostOwnerControls from './PostOwnerControls'
import { renderInlineMarkdown } from './renderInlineMarkdown'
import { useI18n } from '../../i18n'
import VerifiedBadge from '../ui/VerifiedBadge'

// The ONE post card. Used by the feed, explore, search and profile pages.
// (components/posts/PostCard.tsx is gone.)
//
//  - variant 'feed'    : header + title + excerpt + like/comment bar
//  - variant 'explore' : compact editorial row
//  - variant 'profile' : like 'feed' but shows the full body instead of the excerpt
//
// Pass isOwner when the signed-in user wrote the post: Edit / Delete then show
// on every variant. onDeleted lets the page drop the card from its list.
type PostCardProps = {
    post: Post
    variant: 'feed' | 'explore' | 'profile'
    isOwner?: boolean
    onClick?: () => void
    onCommentClick?: () => void
    onDeleted?: (postId: number) => void
}


function PostBody({ post }: { post: Post }) {
    const blocks = post.body.filter((block) => block.text.trim().length > 0)
    return (
        <div className="mb-5 max-w-2xl space-y-2.5 text-sm leading-relaxed text-[#9E9EA7] break-words">
            {blocks.map((block, index) => {
                if (block.type === 'heading') {
                    return (
                        <h4 key={index} dir="auto" className="font-[Newsreader,Georgia,serif] pt-1 text-[17px] font-normal text-[#F4F4F7]">
                            {renderInlineMarkdown(block.text)}
                        </h4>
                    )
                }
                if (block.type === 'quote') {
                    return (
                        <blockquote key={index} dir="auto" className="border-s-2 border-[#2A2B35] ps-4 italic whitespace-pre-line">
                            {renderInlineMarkdown(block.text)}
                        </blockquote>
                    )
                }
                return (
                    <p key={index} dir="auto" className="whitespace-pre-line">
                        {renderInlineMarkdown(block.text)}
                    </p>
                )
            })}
        </div>
    )
}


export default function PostCard({ post, variant, isOwner = false, onClick, onCommentClick, onDeleted }: PostCardProps) {
    const { t } = useI18n()

    if (variant === 'explore') {
        return (
            <article
                onClick={onClick}
                className={`group border-b border-[#2A2B35] py-8 transition-colors ${
                    onClick ? 'cursor-pointer' : ''}`}
            >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <CategoryLabel>{post.topic}</CategoryLabel>
                        <span aria-hidden="true" className="text-xs text-[#5D5E6B]">·</span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9E9EA7]">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#2A2E3D] bg-[#181A24] text-[10px] font-semibold tracking-wider text-gray-200">
                                {post.author.initials}
                            </span>
                            {post.author.name}
                            {post.author.verified && (
                                <VerifiedBadge variant="author" size="w-3.5 h-3.5" />
                            )}
                        </span>
                        <span aria-hidden="true" className="text-xs text-[#5D5E6B]">·</span>
                        <span className="text-xs text-[#9E9EA7]">{post.readMinutes} {t('min read')}</span>
                    </div>
                    {isOwner && <PostOwnerControls postId={post.id} onDeleted={onDeleted} />}
                </div>
                <h3 dir="auto" className="mb-2.5 font-[Newsreader,Georgia,serif] text-2xl md:text-3xl font-normal leading-snug tracking-tight text-[#F4F4F7] transition-colors group-hover:text-[#9B8BFF]">
                    {post.title}
                </h3>
                <p dir="auto" className="max-w-2xl text-sm leading-relaxed text-[#9E9EA7]">{post.excerpt}</p>
            </article>
        )
    }

    return (
        <article
            onClick={onClick}
            className={`group border-b border-[#2A2B35] py-8 ${onClick ? 'cursor-pointer' : ''}`}
        >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#F4F4F7]">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#2A2E3D] bg-[#181A24] text-[10.5px] font-semibold tracking-wider text-gray-200">
                            {post.author.initials}
                        </span>
                        {post.author.name}
                        {post.author.verified && (
                            <VerifiedBadge variant="author" size="w-3.5 h-3.5" />
                        )}
                    </span>
                    <span aria-hidden="true" className="text-[#5D5E6B]">·</span>
                    <span className="text-[#9E9EA7]">{post.topic}</span>
                    <span aria-hidden="true" className="text-[#5D5E6B]">·</span>
                    <span className="text-[#9E9EA7]">{post.readMinutes} {t('min read')}</span>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-xs text-[#9E9EA7]">
                        {post.createdAtLabel}
                        {post.edited && <span className="ms-1.5 italic">· {t('edited')}</span>}
                    </span>
                    {isOwner && <PostOwnerControls postId={post.id} onDeleted={onDeleted} />}
                </div>
            </div>

            <h2 dir="auto" className="mb-2.5 font-[Newsreader,Georgia,serif] text-2xl sm:text-[26px] font-normal leading-snug tracking-tight text-[#F4F4F7] transition-colors group-hover:text-[#9B8BFF]">
                {post.title}
            </h2>
            {variant === 'profile' ? (
                <PostBody post={post} />
            ) : (
                <p dir="auto" className="mb-5 max-w-2xl text-sm leading-relaxed text-[#9E9EA7]">
                    {post.excerpt}
                </p>
            )}
            <div onClick={(event) => event.stopPropagation()}>
                <PostActions postId={post.id} likes={post.likes} comments={post.comments} onCommentClick={onCommentClick} />
            </div>
        </article>
    )
}