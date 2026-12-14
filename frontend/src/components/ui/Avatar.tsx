type AvatarProps = {
    name: string
    size?: string
}

export function getInitials(name: string): string {
    const parts = name.trim().split(' ')
    if (parts.length >= 2)
        return (parts[0][0] + parts[1][0]).toUpperCase()
    return name.substring(0, 2).toUpperCase()
}

export default function Avatar({ name, size = 'w-10 h-10' }: AvatarProps) {
    const initials = getInitials(name)

    return (
        <div className={`${size} rounded-full bg-bg-elevated border border-border-subtle flex items-center justify-center font-medium text-xs shrink-0`}>
            {initials}
        </div>
    )
}
