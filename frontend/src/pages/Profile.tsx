import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import ProfileHeader from '../components/profile/ProfileHead'
import Sidebar from '../components/Sid'
import ProfileInfoCard from '../components/profile/ProfileInf'
import ExpertiseCards from '../components/profile/ExpertiseCard'
import ProfilePosts from '../components/posts/ProfilePosts'
import { useAuth, useAuthReady, setAccessToken, setCurrentUser, api } from '../utils/api'
import { expertiseLabel } from '../utils/functions'

export default function Profile() {
  const user = useAuth()
  const ready = useAuthReady()
  const navigate = useNavigate()
  const [postCount, setPostCount] = useState(0)

  useEffect(() => {
    if (ready && !user) navigate('/login')
  }, [ready, user, navigate])

  const handleLogout = async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } catch (err) {
      console.error('Failed to logout', err)
    } finally {
      setAccessToken(null)
      setCurrentUser(null)
      window.location.href = '/login'
    }
  }

  if (!ready || !user) {
    return (
      <div className="min-h-screen bg-[#0D0E12] flex items-center justify-center text-white font-sans">
        Loading profile...
      </div>
    )
  }

  return (
    <div className="h-screen bg-[#0D0E12] text-gray-200 font-sans antialiased flex flex-col selection:bg-indigo-600 selection:text-white overflow-hidden">
      <ProfileHeader user={user} />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar onLogout={handleLogout} />

        <main className="flex-1 overflow-y-auto px-8 lg:px-12 py-8 bg-[#0D0E12] custom-scrollbar">
          <div className="max-w-[960px] mx-auto space-y-7">
            <div className="flex items-baseline justify-between pt-1">
              <h1 className="text-4xl font-serif tracking-tight text-white font-normal">Your profile</h1>
              <span className="text-[11px] font-semibold tracking-[0.16em] text-gray-500 uppercase">YOUR PUBLIC PRESENCE</span>
            </div>

            <ProfileInfoCard user={user} postCount={postCount} />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-1 items-start">
              <div className="lg:col-span-2">
                <ProfilePosts
                  username={user.username}
                  currentUserId={user.id}
                  onCountChange={setPostCount}
                />
              </div>
              <ExpertiseCards label={expertiseLabel(user.expertise)} />
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}