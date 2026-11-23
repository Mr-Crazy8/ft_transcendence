import type { PostBlock } from "../../types/posts";
import ArticlBlocks from './ArticleBlocks'

type ArticleBodyProps = {
    body: PostBlock[]
}



export default function ArticleBody({ body }: ArticleBodyProps) {
    if (!body.length) return null

    return (
        <div className="space-y-6 text-[#c4c9d5] text-[17px] leading-[1.8] font-normal">
            {body.map((block, index) => (
                <ArticlBlocks key={index} block={block} />
            ))}
        </div>
    )
}