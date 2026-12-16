// REPLACES: frontend/src/pages/PostDetailPage.tsx
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ArticleHeader from "../components/post/ArticleHeader";
import ArticleBody from "../components/post/ArticleBody";
import AuthorBlock from "../components/post/AuthorBlock";
import PostActions from "../components/post/PostActions";
import PostOwnerControls from "../components/post/PostOwnerControls";
import DiscussionSection from "../components/discussion/DiscussionSection";
import {
    buildTree,
    countComments,
    insertComment,
    removeComment,
    sortComments,
    updateComment,
} from "../components/discussion/discussionUtils";
import type { Author, CommentNode, CommentSort, FlatComment } from "../components/discussion/discussionUtils";
import { apiCommentToFlat, apiPostToPost, postApi } from "../api/postApi";
import { ApiError } from "../api/client";
import { useAuth } from "../api/api";
import { expertiseLabel } from "../api/functions";
import { useInterviewCooldown } from "../hooks/useInterviewCooldown";
import { getInitials } from "../utils/initials";
import type { Post } from "../types/posts";
import { useI18n } from "../i18n";
import NotFoundPage from "./NotFoundPage";
import ReadingProgressBar from "../components/ui/ReadingProgressBar";
import { PostDetailSkeleton } from "../components/ui/Skeleton";

function flatToNode({ parent_id: _parentId, ...rest }: FlatComment): CommentNode {
    void _parentId;
    return { ...rest, replies: [] };
}

export default function PostDetailPage() {
    const { t } = useI18n();
    const { postId: paramPostId } = useParams<{ postId: string }>();
    const { hash } = useLocation();
    const navigate = useNavigate();
    const postId = paramPostId && !Number.isNaN(Number(paramPostId)) ? Number(paramPostId) : undefined;
    const authUser = useAuth();
    const { isFailed } = useInterviewCooldown();

    const validPostId =
        postId !== undefined && Number.isSafeInteger(postId) && postId >= 1 && postId <= 2_147_483_647
            ? postId
            : null;
    const [post, setPost] = useState<Post | null>(null);
    const [comments, setComments] = useState<CommentNode[]>([]);
    const [sort, setSort] = useState<CommentSort>("insightful");
    const [fetchedId, setFetchedId] = useState<number | null>(null);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [fetchNotFound, setFetchNotFound] = useState(false);

    const loading = validPostId !== null && fetchedId !== validPostId;
    const notFound = validPostId === null || (fetchedId === validPostId && fetchNotFound);
    const error = validPostId !== null && fetchedId === validPostId ? fetchError : null;

    const currentUser: Author | null = useMemo(
        () =>
            authUser
                ? {
                      id: authUser.id,
                      username: authUser.username,
                      initials: getInitials(authUser.username),
                      title: expertiseLabel(authUser.expertise) || undefined,
                      verified: Boolean(authUser.interview_passed),
                      avatarUrl: authUser.avatar_url,
                  }
                : null,
        [authUser],
    );

    const sortedComments = useMemo(() => sortComments(comments, sort), [comments, sort]);
    const totalCount = useMemo(() => countComments(comments), [comments]);

    useEffect(() => {
        if (validPostId === null) {
            return;
        }
        let cancelled = false;

        // Comments only after the post: a missing post would otherwise fail twice.
        const load = async () => {
            const apiPost = await postApi.get(validPostId);
            if (cancelled) return;
            const apiComments = await postApi.comments(validPostId);
            if (cancelled) return;
            setPost(apiPostToPost(apiPost));
            setComments(buildTree(apiComments.map(apiCommentToFlat)));
            setFetchError(null);
            setFetchNotFound(false);
        };

        load()
            .catch((err) => {
                if (cancelled) return;
                if (err instanceof ApiError && err.status === 404) {
                    setFetchNotFound(true);
                    setFetchError(null);
                } else {
                    setFetchError(err instanceof Error ? err.message : t("Failed to load post"));
                }
            })
            .finally(() => {
                if (!cancelled) setFetchedId(validPostId);
            });

        return () => {
            cancelled = true;
        };
    }, [validPostId, t]);

    useEffect(() => {
        if (loading || !post || hash !== "#comments") return;
        const el = document.getElementById("comments");
        if (!el) return;
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        const textarea = el.querySelector("textarea");
        if (textarea instanceof HTMLTextAreaElement) {
            textarea.focus({ preventScroll: true });
        }
    }, [loading, post, hash]);

    // Each handler resolves only after local state reflects the server, and
    // re-throws on failure so the component can show its inline error / roll back.

    const handleCreate = async (content: string, parentId: number | null) => {
        if (!post) return;
        const created = await postApi.addComment(post.id, content, parentId ?? undefined);
        setComments((prev) => insertComment(prev, parentId, flatToNode(apiCommentToFlat(created))));
    };

    const handleLike = async (commentId: number) => {
        if (!post) return;
        const res = await postApi.toggleCommentLike(post.id, commentId);
        setComments((prev) =>
            updateComment(prev, commentId, (c) => ({ ...c, liked_by_me: res.liked, like_count: res.like_count })),
        );
    };

    const handleEdit = async (commentId: number, content: string) => {
        if (!post) return;
        const updated = await postApi.editComment(post.id, commentId, content);
        setComments((prev) =>
            updateComment(prev, commentId, (c) => ({
                ...c,
                content: updated.content,
                edited_at: updated.edited_at ?? new Date().toISOString(),
            })),
        );
    };

    const handleDelete = async (commentId: number) => {
        if (!post) return;
        await postApi.deleteComment(post.id, commentId);
        setComments((prev) => removeComment(prev, commentId));
    };

    if (loading) return <PostDetailSkeleton />;
    if (notFound) {
        return (
            <NotFoundPage
                title="Post not found"
                description="The post you are looking for does not exist or may have been deleted."
            />
        );
    }
    if (error) return <section className="w-full mx-auto max-w-3xl py-8"><p className="text-sm text-[#EF4444]">{error}</p></section>;
    if (!post) {
        return (
            <NotFoundPage
                title="Post not found"
                description="The post you are looking for does not exist or may have been deleted."
            />
        );
    }

    const isOwner = authUser?.id === post.author.id;

    return (
        <>
        <ReadingProgressBar />
        <section className="w-full mx-auto max-w-3xl space-y-12 py-8">
            <div>
                <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
                    <div className="min-w-0 flex-1">
                        <ArticleHeader topic={post.topic} createdAtLabel={post.createdAtLabel} readMinutes={post.readMinutes} />
                    </div>
                    {isOwner && (
                        <PostOwnerControls
                            postId={post.id}
                            size="md"
                            onDeleted={() => navigate("/feed", { replace: true })}
                        />
                    )}
                </div>
                <h1 className="my-4 font-['Newsreader',Georgia,serif] text-3xl sm:text-4xl font-normal leading-tight tracking-tight text-text-primary break-words [overflow-wrap:anywhere]">
                    {post.title}
                </h1>
                <ArticleBody body={post.body} />
                <AuthorBlock
                    authorId={post.author.id}
                    avatarInitials={post.author.initials}
                    avatarUrl={post.author.avatarUrl}
                    name={post.author.name}
                    role={post.author.role}
                    verified={post.author.verified}
                    key={post.author.id}
                    authorUsername={post.author.name}
                />
                <div className="mt-6">
                    <PostActions postId={post.id} likes={post.likes} initialLiked={post.likedByMe} comments={totalCount} />
                </div>
            </div>
            <DiscussionSection
                comments={sortedComments}
                totalCount={totalCount}
                currentUser={currentUser}
                postAuthorId={post.author.id}
                readOnly={isFailed}
                sort={sort}
                onSortChange={setSort}
                onCreate={handleCreate}
                onLike={handleLike}
                onEdit={handleEdit}
                onDelete={handleDelete}
            />
        </section>
        </>
    );
}