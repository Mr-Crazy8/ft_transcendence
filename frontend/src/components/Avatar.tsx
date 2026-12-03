import { useState } from 'react'

type AvatarProps = { name: string ;src?: string | null ;size?: string}

export function getInitials(name: string): string {
  const parts = name.trim().split(' ')
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.substring(0, 2).toUpperCase()
}

export default function Avatar({ name, src, size = "w-10 h-10" }: AvatarProps) {
  const [imgError, setImgError] = useState(false)
  const initials = getInitials(name)
  const baseClasses = `${size} rounded-full flex items-center justify-center font-medium text-xs shrink-0 overflow-hidden`

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setImgError(true)}
        className={`${baseClasses} object-cover border border-[#2A2B35]`}
      />
    )
  }

  return (
    <div
      className={`${baseClasses} bg-[#1A1B22] border border-[#2A2B35] text-[#F4F4F7]`}
      aria-label={`Avatar for ${name}`}
    >
      {initials}
    </div>
  )
}