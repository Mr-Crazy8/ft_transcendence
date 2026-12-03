import { useState, useEffect } from 'react' // Added useEffect
import { useNavigate, useParams } from 'react-router-dom'
import TopNavbar from '../components/ui/TopNavbar'
import Footer from '../components/footer'
import ProfileInfoCard from '../components/profile/ProfileInf'
import ExpertiseCards from '../components/profile/ExpertiseCard'
import ProfilePosts from '../components/posts/ProfilePosts'
import ProfileShare from '../components/profile/ProfileShare'
import PublicProfile from '../components/profile/ProfilePub'
import { useAuth, useAuthReady } from '../api/api'
// import { expertiseLabel } from '../api/functions'
import { expertiseLabel } from '../api/functions'
import { useI18n } from '../i18n'

export default function Profile() {
  const { t } = useI18n()
  const user = useAuth()
  const ready = useAuthReady()
  // const { t } = useI18n()
  // const user = useAuth()
  // const ready = useAuthReady()
  const navigate = useNavigate()
  const { userId } = useParams<{ userId?: string }>()
  const [postCount, setPostCount] = useState(0)

  const viewId = Number(userId)
  const isSelf = !userId || viewId === user?.id

  // One canonical URL: /profile is my profile, so show its shareable address.
  useEffect(() => {
    if (ready && user && !userId)
      navigate(`/profile/${user.id}`, { replace: true })
  }, [ready, user, userId, navigate])

  if (!ready || !user) {
    return (
      <div className="min-h-screen bg-[#0D0E12] flex items-center justify-center text-gray-400">
        {t('Loading profile...')}
      </div>
    )
  }

  if (!isSelf) {
    return (
      <div className="min-h-screen flex flex-col bg-[#0D0E12] text-gray-200 font-sans antialiased selection:bg-indigo-600 selection:text-white">
        <TopNavbar />
        <main className="flex-1 w-full max-w-[960px] mx-auto px-4 py-8">
          <PublicProfile userId={viewId} />
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0D0E12] text-gray-200 font-sans antialiased selection:bg-indigo-600 selection:text-white">
      <TopNavbar />
      <main className="flex-1 w-full max-w-[960px] mx-auto px-4 py-8 space-y-7">
        <div className="flex items-baseline justify-between pt-1 gap-4">
          <h1 className="text-4xl font-serif tracking-tight text-white font-normal">{t('Your profile')}</h1>
          <ProfileShare userId={user.id} />
        </div>

        <ProfileInfoCard user={user} postCount={postCount} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-1 items-start">
          <div className="lg:col-span-2">
            <ProfilePosts
              username={user.username}
              currentUserId={user.id}
              onCountChange={setPostCount}

        // <ProfileInfoCard user={user} postCount={postCount} />

        // <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-1 items-start">
        //   <div className="lg:col-span-2">
        //     <ProfilePosts
        //       username={user.username}
        //       currentUserId={user.id}
        //       onCountChange={setPostCount}
            />
          </div>
          <ExpertiseCards label={expertiseLabel(user.expertise)} />
        </div>
      </main>
      <Footer />
    </div>
  )
}