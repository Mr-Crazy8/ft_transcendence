import ArticleHeader from "../components/post/ArticleHeader";
import ArticleBody from "../components/post/ArticleBody";
import AuthorBlock from "../components/post/AuthorBlock";
import PostActions from "../components/post/PostActions";
import DiscussionSection from "../components/discussion/DiscussionSection";

type PostDetailProps = {
    post: any
    comments: any[]
}

export default function PostDetail({ post, comments }: PostDetailProps) {
    return (
        <section className="mx-auto max-w-3xl py-8">
            <ArticleHeader
                topic={post.topic}
                createdAtLabel={post.createdAtLabel}
                readMinutes={post.readMinutes}
            />
            <ArticleBody body={post.body} />
            <AuthorBlock 
                avatarInitials={post.author.initials}
                name={post.author.name}
                role={post.author.role}
                verified={post.author.verified}
                onFollow={() => {}}
            />
            <PostActions likes={post.likes} comments={post.comments} />
            <DiscussionSection comments={comments} postAuthorId={post.author.id} />
        </section>
    )
}