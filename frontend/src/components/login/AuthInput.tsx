import type { ChangeEvent } from 'react'
import { useI18n } from '../../i18n'

type Props = {
  id: string
  label: string
  type: string
  value: string
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
  placeholder?: string
  autoComplete?: string
}

export default function AuthInput({ id, label, type, value, onChange, placeholder, autoComplete }: Props) {
  const { t } = useI18n()

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-gray-300 mb-2">
        {t(label)}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder && t(placeholder)}
        value={value}
        onChange={onChange}
        className="w-full bg-[#1e212b] border border-[#2d313f] rounded-lg px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none transition-all duration-150"
      />
    </div>
  )
}