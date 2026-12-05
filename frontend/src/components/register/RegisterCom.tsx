import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiError } from '../../api/functions'
import { api } from '../../api/api'
import { useI18n } from '../../i18n'
import AuthInput from '../login/AuthInput'
import AuthLinks from '../login/AuthLink'
import Signin from '../Signin'

export default function RegisterCom() {
  const { t } = useI18n()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [verifyPassword, setVerifyPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [expertise, setExpertise] = useState('engineering')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)

    if (password !== verifyPassword) {
      setError(t('Passwords do not match.'))
      return
    }

    setLoading(true)

    try {
      const res = await api('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password, expertise }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setError(apiError(body, t('Registration failed. Please try again.')))
        return
      }

      navigate('/login')
    } catch {
      setError(t('Cannot reach the server. Is the backend running?'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="lg:col-span-6 flex justify-center lg:justify-end">
      <div className="w-full max-w-[440px] bg-[#15171f] border border-[#232733] rounded-2xl p-7 sm:p-9 shadow-2xl">
        <div className="mb-6">
          <h2
            id="register-heading"
            className="font-serif text-3xl sm:text-[2rem] text-[#f4f5f7] font-normal tracking-tight mb-2"
          >
            {t('Create your account')}
          </h2>
          <p className="text-[14px] text-[#787f91]">
            {t('Your knowledge is the starting point.')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthInput
            id="username"
            label="Username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. maya_chen"
            autoComplete="username"
          />

          <AuthInput
            id="email"
            label="Email address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />

          <div className="">
            <label
              className="block text-[13px] font-medium text-[#c0c5d2] mb-1.5"
              htmlFor="expertise"
            >
              {t('Area of expertise')}
            </label>
            <select
              id="expertise"
              name="expertise"
              value={expertise}
              onChange={(e) => setExpertise(e.target.value)}
              className="custom-select w-full bg-[#1b1d28] border border-[#292e3d] rounded-lg px-3.5 py-2.5 text-[14px] text-[#e0e3eb] focus:outline-none focus:ring-1 focus:ring-\[33\.53\.159\] focus:border-\[33\.53\.159\] cursor-pointer transition-colors"
            >
              <option value="engineering">{t('Engineering & Technology')}</option>
              <option value="product">{t('Product & Design')}</option>
              <option value="datascience">{t('Data Science & AI')}</option>
              <option value="business">{t('Business & Strategy')}</option>
            </select>
          </div>

          <AuthInput
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a strong password"
            autoComplete="new-password"
            visible={showPassword}
            onToggleVisibility={() => setShowPassword((prev) => !prev)}
          />

          <AuthInput
            id="verifyPassword"
            label="Verify Password"
            type="password"
            value={verifyPassword}
            onChange={(e) => setVerifyPassword(e.target.value)}
            placeholder="Confirm your password"
            autoComplete="new-password"
            visible={showPassword}
            onToggleVisibility={() => setShowPassword((prev) => !prev)}
          />

          {error && (
            <div className="text-red-400 text-xs bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="pt-1">
            <p className="text-[13px] text-[#71788a] leading-normal">
              {t('Start with your email. Your expertise interview comes next.')}
            </p>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-[#675cfb] hover:bg-[#574cf0] active:bg-[#4b40e3] text-white font-medium text-[14.5px] rounded-lg shadow-sm transition-colors duration-150 flex items-center justify-center cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? t('Creating Account...') : t('Create Account')}
            </button>
          </div>

          <Signin />

          <AuthLinks mode="register" />
        </form>
      </div>
    </div>
  )
}