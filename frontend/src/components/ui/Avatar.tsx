import { getInitials } from '../../utils/initials'

type AvatarProps = {
    name: string
    size?: string
}

export default function Avatar({ name, size = 'w-10 h-10' }: AvatarProps) {
    const initials = getInitials(name)

    return (
        <div className={`${size} rounded-full bg-bg-elevated border border-border-subtle flex items-center justify-center font-medium text-xs shrink-0`}>
            {initials}
        </div>
    )
}
