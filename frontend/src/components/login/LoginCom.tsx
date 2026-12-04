import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { apiError } from '../../api/functions'
import { api, setAccessToken, setCurrentUser } from '../../api/api'
import { useI18n } from '../../i18n'
import Signin from '../../components/Signin'
import AuthInput from './AuthInput'
import AuthLinks from './AuthLink'

export default function LoginCom() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [searchParams] = useSearchParams()
  const [error, setError] = useState<string | null>(searchParams.get('error'))
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await api('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setError(apiError(body, t('Login failed. Please try again.')))
        return
      }

      const data = await res.json()
      setAccessToken(data.access_token)
      let nextPath = '/interview'
      try {
        const me = await api('/auth/me')
        if (me.ok)
        {
          const meData = await me.json()
          setCurrentUser(meData)
          nextPath = meData.interview_passed  ? '/feed' : '/interview'

        }
      } catch { /* session still works; profile will fetch it */ }
      navigate(nextPath)
    } catch {
      setError(t('Cannot reach the server. Please try again in a moment.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="lg:col-span-5 flex justify-center lg:justify-end">
      <div className="w-full max-w-[460px] bg-[#161820] border border-[#242834] rounded-2xl p-8 sm:p-10 shadow-2xl relative">
        <div className="mb-7">
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-white mb-3">
            {t('Welcome back.')}
          </h2>
          <p className="text-gray-400 text-xs sm:text-sm">
            {t('Enter your email and password to log in to your account.')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <AuthInput
            id="email"
            label="Email address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@example.com"
            autoComplete="email"
          />

          <AuthInput
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
          />

          {error && (
            <div className="text-red-400 text-xs bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="pt-1">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#6366f1] hover:bg-[#5254e0] text-white font-medium text-sm py-3 px-4 rounded-lg shadow-sm hover:shadow transition duration-150 ease-in-out cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? t('Logging in…') : t('Log In')}
            </button>
          </div>

          <Signin />

          <AuthLinks mode="login" />
        </form>
      </div>
    </section>
  )
}