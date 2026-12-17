export type PostBlock = 
    | { type: 'paragraph'; text: string}
    | { type: 'heading'  ; text: string}
    | { type: 'quote'    ; text: string}


export interface PostAuthor {
    id: number
    name: string
    initials: string
    role: string
    verified: boolean
    avatarUrl?: string | null
}


export interface Post {
    id: number
    title: string
    excerpt: string
    topic: string
    readMinutes: number
    createdAtLabel: string
    author: PostAuthor
    body: PostBlock[]
    likes: number
    likedByMe?: boolean
    comments: number
    /** true when the author edited the post after publishing */
    edited?: boolean
}
