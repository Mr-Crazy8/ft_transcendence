import { useState } from 'react'
import { useI18n } from '../i18n'

const DEFAULT_AVATAR = '/default-avatar.svg'

type AvatarProps = {
  name: string
  src?: string | null
  size?: string
  online?: boolean
}

export default function Avatar({ name, src, size = "w-10 h-10", online }: AvatarProps) {
  const { t } = useI18n()
  const [imgError, setImgError] = useState(false)
  const baseClasses = `${size} rounded-full flex items-center justify-center font-medium text-xs shrink-0 overflow-hidden`

  const avatarSrc = src && !imgError ? src : DEFAULT_AVATAR
  const avatarEl = (
    <img
      src={avatarSrc}
      alt={t('Avatar for {name}', { name })}
      onError={() => {
        if (!imgError) setImgError(true)
      }}
      className={`${baseClasses} object-cover border border-border-subtle bg-bg-elevated`}
    />
  )

  if (online === undefined) {
    return avatarEl
  }

  return (
    <span className="relative inline-flex shrink-0">
      {avatarEl}
      <span
        title={online ? t('Online') : t('Offline')}
        aria-label={online ? t('Online') : t('Offline')}
        className={`absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full ring-2 ring-bg-surface ${
          online ? 'bg-emerald-500' : 'bg-text-muted'
        }`}
      />
    </span>
  )
}