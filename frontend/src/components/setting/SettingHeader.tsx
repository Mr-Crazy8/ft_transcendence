import { Link } from 'react-router-dom'

type Props = {
  user: { username: string } | null
}

export default function SettingHeader({ user }: Props) {
  if (!user) return null
  const initials = user.username.substring(0, 2).toUpperCase()

  return (
    <header className="h-16 w-full border-b border-[#1b1e28] bg-[#0b0c10] px-6 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-8 w-60">
        <Link
          to="/"
          className="font-bold text-xs sm:text-sm tracking-[0.2em] uppercase text-white hover:opacity-90 transition-opacity"
        >
          FD / TRANSCENDENCE
        </Link>
      </div>

      <div className="flex-1 max-w-xl px-4">
        <div className="relative w-full">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                d="M21 21l-4.35-4.35M16.65 11a5.65 5.65 0 11-11.3 0 5.65 5.65 0 0111.3 0z"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
              />
            </svg>
          </div>
          <input
            className="w-full bg-[#12141a] text-xs text-gray-200 placeholder-gray-500 rounded-md border border-[#232733] py-2 pl-9 pr-4 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
            placeholder="Search people, topics, and ideas"
            type="text"
          />
        </div>
      </div>

      <div className="flex items-center gap-5 justify-end">
        <Link
          to="/profile"
          className="h-8 w-8 rounded-full bg-[#1e2028] border border-[#2c303f] flex items-center justify-center text-[11px] font-medium text-gray-300 hover:border-gray-500 transition-colors"
          title={user.username}
        >
          {initials}
        </Link>
      </div>
    </header>
  )
}
