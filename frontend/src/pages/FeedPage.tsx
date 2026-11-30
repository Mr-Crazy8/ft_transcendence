import { useEffect ,useState } from "react";
import PostCard from "../components/post/PostCard";
import { apiPostToPost, postApi } from "../api/postApi";
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import type { Post } from "../types/posts";
import { useI18n } from "../i18n";


export default function FeedPage() {
    const { t } = useI18n()
    const nav = useNavigate()
    const [params] = useSearchParams()
    const query = params.get('q') ?? ''
    const [posts, setPosts] = useState<Post[]>([]);
    const [loading, setLoading ] = useState(true);
    const [error, setError] = useState<string | null>(null);


    useEffect(() => {
        let cancelled = false;


        postApi.feed().then((data) => {
            if (!cancelled) setPosts(data.map(apiPostToPost));
        })
        .catch((err) => {
            if (!cancelled) {
                setError(err instanceof Error ? err.message : "Failed to load posts");
            }
        })
        .finally(() => {
            if (!cancelled) setLoading(false);
        });


        return () => {
            cancelled = true;
        };

    }, []);

    const needle = query.trim().toLowerCase()
    const visible = needle
        ? posts.filter((post) => `${post.title} ${post.excerpt} ${post.author.name}`.toLowerCase().includes(needle))
        : posts

    return (
        <section className="w-full mx-auto max-w-4xl py-8">
            {loading && (
                <p className="text-sm text-[#9E9EA7]">{t('Loading posts...')}</p>
            )}
            {error && (
                <p className="text-sm text-[#EF4444]">{error}</p>
            )}

            {!loading && !error && posts.length === 0 && (
                <p className="text-sm text-[#9E9EA7]">
                    {t('No posts yet.')} <Link to="/create" className="text-[#9B8BFF] hover:underline">{t('Create the first one!')}</Link>
                </p>
            )}


            {!loading && !error && posts.length > 0 && visible.length === 0 && (
                <p className="text-sm text-[#9E9EA7]">{t('No posts match "{q}".', { q: query.trim() })}</p>
            )}

            {visible.map((post) => (
                <PostCard key={post.id} post={post} variant="feed"     onClick={() => nav(`/post/${post.id}`)} />
            ))}
        </section>
    )


}