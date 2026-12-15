import { Link } from 'react-router-dom'
import type { Post } from '../../types/posts'
import Avatar from '../Avatar'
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
        <div className="mb-5 max-w-2xl space-y-2.5 text-sm leading-relaxed text-text-secondary break-words">
            {blocks.map((block, index) => {
                if (block.type === 'heading') {
                    return (
                        <h4 key={index} dir="auto" className="font-[Newsreader,Georgia,serif] pt-1 text-[17px] font-normal text-text-primary">
                            {renderInlineMarkdown(block.text)}
                        </h4>
                    )
                }
                if (block.type === 'quote') {
                    return (
                        <blockquote key={index} dir="auto" className="border-s-2 border-border-subtle ps-4 italic whitespace-pre-line">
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

    const profilePath = `/profile/${encodeURIComponent(post.author.name)}`
    const postPath = `/post/${post.id}`

    if (variant === 'explore') {
        return (
            <article
                onClick={onClick}
                className={`group border-b border-border-subtle py-8 transition-colors ${
                    onClick ? 'cursor-pointer' : ''}`}
            >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <CategoryLabel>{t(post.topic)}</CategoryLabel>
                        <span aria-hidden="true" className="text-xs text-text-muted">·</span>
                        <Link
                            to={profilePath}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1.5 min-w-0 max-w-full text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
                        >
                            <Avatar name={post.author.name} src={post.author.avatarUrl} size="w-6 h-6" />
                            <span className="truncate">{post.author.name}</span>
                            {post.author.verified && (
                                <VerifiedBadge variant="author" size="w-3.5 h-3.5" />
                            )}
                        </Link>
                        <span aria-hidden="true" className="text-xs text-text-muted">·</span>
                        <span className="text-xs text-text-secondary">{post.readMinutes} {t('min read')}</span>
                    </div>
                    {isOwner && <PostOwnerControls postId={post.id} onDeleted={onDeleted} />}
                </div>
                <h3 dir="auto" className="mb-2.5 font-[Newsreader,Georgia,serif] text-2xl md:text-3xl font-normal leading-snug tracking-tight text-text-primary transition-colors group-hover:text-brand break-words [overflow-wrap:anywhere]">
                    {onClick ? (
                        <Link
                            to={postPath}
                            onClick={(e) => e.stopPropagation()}
                            className="block rounded-sm focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2"
                        >
                            {post.title}
                        </Link>
                    ) : (
                        post.title
                    )}
                </h3>
                <p dir="auto" className="max-w-2xl text-sm leading-relaxed text-text-secondary break-words [overflow-wrap:anywhere]">{post.excerpt}</p>
            </article>
        )
    }

    return (
        <article
            onClick={onClick}
            className={`group border-b border-border-subtle py-8 ${onClick ? 'cursor-pointer' : ''}`}
        >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Link
                        to={profilePath}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 min-w-0 max-w-full font-medium text-text-primary hover:text-brand transition-colors"
                    >
                        <Avatar name={post.author.name} src={post.author.avatarUrl} size="w-7 h-7" />
                        <span className="truncate">{post.author.name}</span>
                        {post.author.verified && (
                            <VerifiedBadge variant="author" size="w-3.5 h-3.5" />
                        )}
                    </Link>
                    <span aria-hidden="true" className="text-text-muted">·</span>
                    <span className="text-text-secondary">{t(post.topic)}</span>
                    <span aria-hidden="true" className="text-text-muted">·</span>
                    <span className="text-text-secondary">{post.readMinutes} {t('min read')}</span>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-xs text-text-secondary">
                        {post.createdAtLabel}
                        {post.edited && <span className="ms-1.5 italic">· {t('edited')}</span>}
                    </span>
                    {isOwner && <PostOwnerControls postId={post.id} onDeleted={onDeleted} />}
                </div>
            </div>

            <h2 dir="auto" className="mb-2.5 font-[Newsreader,Georgia,serif] text-2xl sm:text-[26px] font-normal leading-snug tracking-tight text-text-primary transition-colors group-hover:text-brand break-words [overflow-wrap:anywhere]">
                {onClick ? (
                    <Link
                        to={postPath}
                        onClick={(e) => e.stopPropagation()}
                        className="block rounded-sm focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2"
                    >
                        {post.title}
                    </Link>
                ) : (
                    post.title
                )}
            </h2>
            {variant === 'profile' ? (
                <PostBody post={post} />
            ) : (
                <p dir="auto" className="mb-5 max-w-2xl text-sm leading-relaxed text-text-secondary break-words [overflow-wrap:anywhere]">
                    {post.excerpt}
                </p>
            )}
            <div onClick={(event) => event.stopPropagation()}>
                <PostActions postId={post.id} likes={post.likes} initialLiked={post.likedByMe} comments={post.comments} onCommentClick={onCommentClick} />
            </div>
        </article>
    )
}