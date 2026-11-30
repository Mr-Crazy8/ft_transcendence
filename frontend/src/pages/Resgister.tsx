import { Navigate } from 'react-router-dom'
import Header from '../components/header'
import Footer from '../components/footer'
import RegisterCom from '../components/register/RegisterCom'
import RegisterHero from '../components/register/RegisterHero'
import { useAuth, useAuthReady } from '../utils/api'
import { useI18n } from '../i18n'

export default function Register() {
  const { t } = useI18n()
  const user = useAuth()
  const ready = useAuthReady()

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#0c0d12] flex items-center justify-center text-gray-400">
        {t('Checking session...')}
      </div>
    )
  }

  if (user)
    return <Navigate to="/profile" replace />

  return (
    <div className="min-h-screen bg-[#0c0d12] text-gray-200 flex flex-col font-sans antialiased">
      <Header />
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-8 sm:px-12 md:px-16 py-12 md:py-20 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <RegisterHero />
          <RegisterCom />
        </div>
      </main>
      <Footer />
    </div>
  )
}