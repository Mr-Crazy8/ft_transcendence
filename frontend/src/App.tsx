import { Routes, Route, Outlet, Navigate } from 'react-router-dom'
import { useAuth , useAuthReady } from './api/api'
import { useI18n } from './i18n'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Resgister'
import Profile from './pages/Profile'
import ResetPass from './pages/Reset'
import Setting from './pages/setting'
// import Privacy from './pages/Privacy'
// import Terms from './pages/Terms'
import FeedPage from './pages/FeedPage'
import PostDetailPage from './pages/PostDetailPage'
import CreatePostPage from './pages/CreatePostPage'
import ExplorePage from './pages/ExplorePage'
import MessagesPage from './pages/MessagesPage'
import NotificationsPage from './pages/NotificationsPage'
import Sidebar from './components/ui/Sidebar'
import TopNavbar from './components/ui/TopNavbar'
import OAuthError from './pages/oauth'
import InterviewPage from './pages/InterviewPage'
import PendingPage from './pages/PendingPage'
import SuccessPage from './pages/SuccessPage'
import { FriendsPage } from './friends/FriendsPage'

// Shared chrome for the logged-in app pages: one top bar and one sidebar,
// with the current page rendered by the nested route.

function OnboardingShell() {
  return (
    <div className="min-h-screen bg-[#0E0F13] text-[#F4F4F7] flex flex-col">
      <TopNavbar />
      <main  className="flex-1 w-full px-6">
        <Outlet />
      </main>
    </div>
  )
}


function Shell() {
  const { t } = useI18n()
  const ready = useAuthReady()


  const user = useAuth()

  if (ready) {
    if (!user) return <Navigate to="/login" replace />
    if (!user.interview_passed) return <Navigate to="/interview" replace />
  }


  return (
    <div className="min-h-screen bg-[#0E0F13] text-[#F4F4F7] flex flex-col">
      <TopNavbar />
      <div className="flex-1 flex flex-col md:flex-row">
        <Sidebar />
        <main className="flex-1 min-w-0 px-6 flex flex-col">
          {/* Pages fire their own API calls; wait for the cookie session so they
              don't all answer 401 on a fresh load. */}
          {ready ? (
            <Outlet />
          ) : (
            <p className="py-8 text-sm text-[#9E9EA7]">{t('Loading...')}</p>
          )}
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/"                   element={<Home              />}/>
      <Route path="/login"              element={<Login             />}/>
      <Route path="/register"           element={<Register          />}/>
      <Route path="/reset_pass"         element={<ResetPass         />}/>
      {/* <Route path="/privacy" element={<Privacy />} /> */}
      {/* <Route path="/terms" element={<Terms />} /> */}
      <Route path="/Profile"            element={<Profile           />}/>
      <Route path="/profile/:userId"    element={<Profile           />}/>
      <Route path="/oauth-error"        element={<OAuthError        />}/>
     <Route element={<OnboardingShell />}>
      <Route path="/interview"          element={<InterviewPage     />}/>
      <Route path="/interview/pending"  element={<PendingPage       />}/>
      <Route path="/interview/success"  element={<SuccessPage       />}/>
     </Route>
      <Route element={<Shell />}>
        <Route path="/settings"         element={<Setting           />}/>
        <Route path="/feed"             element={<FeedPage          />}/>
        <Route path="/post/:postId"     element={<PostDetailPage    />}/>
        <Route path="/create"           element={<CreatePostPage    />}/>
        <Route path="/explore"          element={<ExplorePage       />}/>
        <Route path="/messages"         element={<MessagesPage      />}/>
        <Route path="/notifications"    element={<NotificationsPage />}/>
        <Route path="/friends"          element={<FriendsPage       />}/>
      </Route>
    </Routes>
  )
}