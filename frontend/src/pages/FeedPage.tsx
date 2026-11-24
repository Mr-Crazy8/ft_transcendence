import PostCard from "../components/post/PostCard";

export default function FeedPage() {
    const posts = [
        {
            id: 1,
            title: 'The hardest part of distributed systems isnt the distribution.',
            excerpt: 'The Hardest part of distributed systems isnt the distribution.',
            topic: 'Distributed Systemd',
            readMinutes: 10,
            createdAtLabel: '2h ago',
            author: {
                id: 1,
                name: 'Anas',
                initials: 'AN',
                role: 'Engineering',
                verified: true,
                likes: 5,
                comments: 2,
            },
            body: [],
            likes: 5,
            comments: 2,
        },
        {
            id: 2,
            title: 'Welcome back! Check out our latest article.',
            execerpt: 'Check out our latest article.',
            topic: 'Technology',
            readMinutes: 0,
            createdAtLabel: 'Just now',
            author: {
                id: 2,
                name: 'Bob',
                initials: 'BO',
                role: 'Engineering',
                verified: false,
                likes: 0,
                comments: 0,
            },
            body: [],
            likes: 0,
            comments: 0,
        },
    ]


    return (
        <section className="mx-auto max-w-4xl py-8">
            {posts.map((post) => (
                <PostCard key={post.id} post={post} variant="feed" onClick={() => {}} />
            ))}
        </section>
    )


}