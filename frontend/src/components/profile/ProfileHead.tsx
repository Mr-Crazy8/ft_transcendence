import { Link } from 'react-router-dom'
import Avatar from '../Avatar'
import type { AuthUser } from '../../utils/api'

type Props = {
  user: AuthUser
}

export default function ProfileHeader({ user }: Props) {
  return (
    <header className="w-full h-14 bg-[#0D0E12] border-b border-[#1E2028] px-6 flex items-center justify-between shrink-0 z-20">
      <div className="flex items-center min-w-[200px]">
        <Link
          to="/"
          className="text-[13px] font-semibold tracking-[0.14em] text-white hover:text-gray-300 transition-colors uppercase"
        >
          FD TRANSCENDENCE
        </Link>
      </div>

      <div className="flex-1 max-w-[480px] mx-4">
        <div className="relative w-full">
          <input
            className="w-full h-9 pl-4 pr-10 text-[13px] bg-[#14161E] border border-[#232634] rounded-md text-gray-200 placeholder-[#585E72] focus:outline-none focus:border-[#3D4255] focus:ring-0 transition-colors"
            placeholder="Search expertise, people, and ideas"
            type="text"
          />
        </div>
      </div>

      <div className="flex items-center justify-end space-x-4 min-w-[200px]">
        <button
          aria-label="Notifications"
          className="text-gray-400 hover:text-gray-200 p-1.5 transition-colors focus:outline-none"
          type="button"
        >
          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
            />
          </svg>
        </button>

        <Link
          to="/profile"
          title={user.username}
          className="rounded-full ring-2 ring-transparent hover:ring-indigo-500/40 transition-all"
        >
          <Avatar name={user.username} src={user.avatar_url} size="w-8 h-8" />
        </Link>
      </div>
    </header>
  )
}