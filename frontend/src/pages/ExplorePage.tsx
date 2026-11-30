import PostCard from "../components/post/PostCard";
import { useI18n } from "../i18n";


export default function ExplorePage() {
    const { t } = useI18n()
    const posts = [
        {
            id: 101,
            title: t('Building resilient distributed systems as scale'),
            excerpt: t('Patterns for handling failure, latency, and partition tolerance.'),
            topic: t('Distributed Systems'),
            readMinutes: 12,
            createdAtLabel: t('3h ago'),
            author: {
                id: 1,
                name: 'Anas',
                initials: 'AN',
                role: t('Engineering'),
                verified: true,
                likes: 0,
                comments: 0,
            },
            body: [],
            likes: 42,
            comments: 8,
        },
        {
            id: 102,
            title: t('Type-safe API contracts with GraphQL and TypeScript'),
            excerpt: t('End-to-end type safety from schema to client.'),
            topic: t('Software Engineering'),
            readMinutes: 8,
            createdAtLabel: t('1d ago'),
            author: {
                id: 2,
                name: 'Bob',
                initials: 'BO',
                role:  t('Engineering'),
                verified: false,
                likes: 0,
                comments: 0,
            },
            body: [],
            likes: 27,
            comments: 4,

        },
        {
            id: 103,
            title: t('Observability patterns for modern backends'),
            excerpt: t('Logs, metrics, traces - and how to correlate them.'),
            topic: t('DevOps'),
            readMinutes: 10,
            createdAtLabel: t('2d ago'),
            author: {
                id: 3,
                name: 'Cara',
                initials: 'CA',
                role: t('DevOps'),
                verified: true,
                likes: 0,
                comments: 0,
            },
            body: [],
            likes: 15,
            comments: 2,
        },
    ]




    return (
        <section className="w-full mx-auto max-w-4xl py-8">
            <div className="mb-6 flex items-center justify-between">
                <h2 className="font-[Newsreader, Georgia, serif] text-2xl font-medium text-[#F4F4F7]">
                    {t('Explore')}
                </h2>
                <span className="text-sm text-[#9E9EA7]">
                    {t('{n} articles', { n: posts.length })}
                </span>
            </div>
            {posts.map((post) => (
                <PostCard 
                    key={post.id}
                    post={post}
                    variant="explore"
                    onClick={() => {}} 
                />
            ))}
        </section>
    )
}