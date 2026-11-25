import ArticleHeader from "../components/post/ArticleHeader";
import ArticleBody from "../components/post/ArticleBody";
import AuthorBlock from "../components/post/AuthorBlock";
import PostActions from "../components/post/PostActions";
import DiscussionSection from "../components/discussion/DiscussionSection";

type PostDetailProps = {
    post?: any
    comments?: any[]
}

const mockPost = {
    id: 1,
    title: "The hardest part of distributed systems isn't the distribution.",
    topic: "Distributed Systems",
    createdAtLabel: "2h ago",
    readMinutes: 8,
    likes: 42,
    comments: 5,
    body: [
        { type: "paragraph", text: "Distributed systems are hard because the network is not reliable." },
        { type: "heading", text: "Why it matters" },
    ],
    author: {
        id: 1,
        name: "Anas",
        initials: "AN",
        role: "Engineering",
        verified: true,
    },
}

export default function PostDetail({ post, comments }: PostDetailProps) {
    const p = post ?? mockPost
    const c = comments ?? []
    return (
        <section className="mx-auto max-w-3xl py-8">
            <ArticleHeader
                topic={p.topic}
                createdAtLabel={p.createdAtLabel}
                readMinutes={p.readMinutes}
            />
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