import type { ReactNode } from 'react'
import Avatar from '../ui/Avatar'
import Button from '../ui/Button'

type AuthorBlockProps = {
    avatarInitials: string
    name: string
    role: string
    verified?: boolean
    onFollow?: () => void
}


export default function AuthorBlock({
    avatarInitials,
    name,
    role,
    verified = false,
    onFollow,
}: AuthorBlockProps) {
    return (
        <div className="flex items-center gap-4 text-[#6d7689] text-sm">
            <Avatar 
                name={avatarInitials}
                size="w-8 h-8"
                className="w-8 h-8 rounded-full bg-[#202534] border border-[#2a3042] ring-1 ring-[#2a3042] shadow-inner"
            />
            <div>
                <span className="text-[14px] font-semibold text-white">{name}</span>
                <span className="text-[#6d7689] text-xs">.</span>
                <span className="text-[#6d7689]">{role}</span>
                {verified && (
                    <span className="text-[#818cf8] text-xs font-medium">
                        Verified via AI interview
                    </span>
                )}
                {onFollow && (
                    <button className="mt-1 rounded-md bg-[#6C63FF] text-white px-4 py-2.5 text-sm font-medium transition-colors hover:bg-[#5254e0]"
                        type="button"
                        onClick={onFollow}
                        >
                        Follow
                    </button>
                )}
            </div>
        </div>
    )
}