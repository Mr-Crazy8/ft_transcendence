import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import TopNavbar from '../components/ui/TopNavbar'
import Footer from '../components/footer'
import ProfileInfoCard from '../components/profile/ProfileInf'
import ExpertiseCards from '../components/profile/ExpertiseCard'
import ProfilePosts from '../components/posts/ProfilePosts'
import { useAuth, useAuthReady } from '../utils/api'
import { expertiseLabel } from '../utils/functions'
import { useI18n } from '../i18n'

export default function Profile() {
  const { t } = useI18n()
  const user = useAuth()
  const ready = useAuthReady()
  const navigate = useNavigate()
  const [postCount, setPostCount] = useState(0)

  useEffect(() => {
    if (ready && !user) navigate('/login')
  }, [ready, user, navigate])

  if (!ready || !user) {
    return (
      <div className="min-h-screen bg-[#0D0E12] flex items-center justify-center text-gray-400">
        {t('Loading profile...')}
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0D0E12] text-gray-200 font-sans antialiased selection:bg-indigo-600 selection:text-white">
      <TopNavbar />

      <main className="flex-1 w-full max-w-[960px] mx-auto px-4 py-8 space-y-7">
        <div className="flex items-baseline justify-between pt-1">
          <h1 className="text-4xl font-serif tracking-tight text-white font-normal">{t('Your profile')}</h1>
          <span className="text-[11px] font-semibold tracking-[0.16em] text-gray-500 uppercase">{t('YOUR PUBLIC PRESENCE')}</span>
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
      </main>

      <Footer />
    </div>
  )
}