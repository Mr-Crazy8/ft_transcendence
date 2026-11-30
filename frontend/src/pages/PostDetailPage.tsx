import { useEffect, useState } from "react";
import { useParams } from 'react-router-dom'

import ArticleHeader from "../components/post/ArticleHeader";
import ArticleBody from "../components/post/ArticleBody";
import AuthorBlock from "../components/post/AuthorBlock";
import PostActions from "../components/post/PostActions";
import DiscussionSection from "../components/discussion/DiscussionSection";
import { apiCommentToComment, apiPostToPost,postApi } from "../api/postApi";
import type { Comment, Post } from "../types/posts";
import { useI18n } from "../i18n";




type PostDetailProps = {
    postId?: number
    post?: Post
    comments?: Comment[]
}


function PostDetail({ postId, post, comments }: PostDetailProps) {
    const { t } = useI18n()
    const [loadedPost, setLoadedPost] = useState<Post | null>(null)
    const [loadedComments, setLoadedComments] = useState<Comment[]>([])
    const [loading, setLoading] = useState(postId !== undefined)
    const [error, setError] = useState<string | null>(null)


    useEffect(() => {
        if (postId === undefined) return

        let cancelled = false
        setLoading(true)
        setError(null)

        Promise.all([postApi.get(postId), postApi.comments(postId)]).then(([apiPost, apiComments]) => {
            if (cancelled) return
            setLoadedPost(apiPostToPost(apiPost))
            setLoadedComments(apiComments.map(apiCommentToComment))
        }).catch((err) => {
            if (!cancelled) {
                setError(err instanceof Error ? err.message : t('Failed to load post'))
            }
        })
        .finally(() => {
            if (!cancelled) setLoading(false)
        })

        return () => {
            cancelled = true
        }
    }, [postId])

    const p = post ?? loadedPost
    const c = comments ?? loadedComments

    if (loading) {
        return (
            <section className="w-full mx-auto max-w-3xl py-8">
                <p className="text-sm text-[#9E9EA7]">{t('Loading post...')}</p>
            </section>
        )
    }

    if (error) {
        return (
            <section className="w-full mx-auto max-w-3xl py-8">
                <p className="text-sm text-[#EF4444]">{error}</p>
            </section>
        )
    }

    if (!p) {
        return (
            <section className="w-full mx-auto max-w-3xl py-8">
                <p className="text-sm text-[#9E9EA7]">{t('Post not found.')}</p>
            </section>
        )
    }


    return (
        <section className="w-full mx-auto max-w-3xl py-8">
            <ArticleHeader
                topic={p.topic}
                createdAtLabel={p.createdAtLabel}
                readMinutes={p.readMinutes}
            />
            <h1 className="my-4 font-[Newsreader, Georgia, serif] text-3xl sm:text-4xl font-normal leading-tight tracking-tight text-[#F4F4F7]">{p.title}</h1>
            <ArticleBody body={p.body} />
            <AuthorBlock 
                avatarInitials={p.author.initials}
                name={p.author.name}
                role={p.author.role}
                verified={p.author.verified}
                onFollow={() => {}}
            />
            <PostActions likes={p.likes} comments={p.comments} />
            <DiscussionSection comments={c} postAuthorId={p.author.id} />
        </section>
    )
}
export default function PostDetailPage() {
    const { postId } = useParams()
    return <PostDetail postId={Number(postId)} />
}
