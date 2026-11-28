import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiError } from '../utils/functions'
import { api } from '../utils/api'
import Header from '../components/header'
import Footer from '../components/footer'
import ResetProgress, { type ResetStep } from '../components/login/ResetProg'
import AuthStatus from '../components/login/AuthStat'

export default function ResetPass() {
  const navigate = useNavigate()

  const [step, setStep] = useState<ResetStep>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [verifyPassword, setVerifyPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const sendCode = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null); setSuccess(null); setLoading(true)
    try {
      const res = await api('/auth/send-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { setError(apiError(body, 'Could not send verification code.')); return }
      setStep('verify')
      setSuccess('If an account exists for this email, a code was sent.')
    } catch {
      setError('Server unavailable. Try again later.')
    } finally {
      setLoading(false)
    }
  }

  const verifyCode = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null); setSuccess(null); setLoading(true)
    try {
      const res = await api('/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { setError(apiError(body, 'Invalid or expired verification code.')); return }
      setStep('reset')
      setSuccess('Email verified. You can now reset your password.')
    } catch {
      setError('Server unavailable. Try again later.')
    } finally {
      setLoading(false)
    }
  }

  const resetPassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null); setSuccess(null)
    if (password !== verifyPassword) { setError('Passwords do not match.'); return }
    setLoading(true)
    try {
      const res = await api('/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code, password }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { setError(apiError(body, 'Password reset failed. Try again.')); return }
      navigate('/login')
    } catch {
      setError('Server unavailable. Try again later.')
    } finally {
      setLoading(false)
    }
  }

  const resendCode = async () => {
    setError(null); setSuccess(null); setLoading(true)
    try {
      const res = await api('/auth/send-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { setError(apiError(body, 'Could not resend code.')); return }
      setSuccess('If an account exists for this email, a new code will arrive shortly.')
    } catch {
      setError('Server unavailable. Try again later.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0c0d12] flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-[#141620] border border-[#292e3d] rounded-xl p-6">

          <h1 className="text-2xl font-bold text-white mb-2">
            {step === 'email' && 'Forgot Password'}
            {step === 'verify' && 'Verify Your Email'}
            {step === 'reset' && 'Reset Password'}
          </h1>

          <p className="text-sm text-[#9299ad] mb-6">
            {step === 'email' && 'Enter your email address and we will send you a verification code.'}
            {step === 'verify' && `We sent a verification code to ${email}. Enter it below.`}
            {step === 'reset' && 'Create a new password for your account.'}
          </p>

          <ResetProgress step={step} />

          {step === 'email' && (
            <form onSubmit={sendCode} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-[13px] font-medium text-[#c0c5d2] mb-1.5">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="w-full bg-[#1b1d28] border border-[#292e3d] rounded-lg px-3.5 py-2.5 text-[14px] text-white placeholder-[#51576b] focus:outline-none focus:ring-1 focus:ring-[#675cfb] focus:border-[#675cfb]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#675cfb] hover:bg-[#5549e8] disabled:opacity-50 text-white font-medium rounded-lg py-2.5"
              >
                {loading ? 'Sending...' : 'Send Verification Code'}
              </button>
            </form>
          )}

          {step === 'verify' && (
            <form onSubmit={verifyCode} className="space-y-4">
              <div>
                <label htmlFor="code" className="block text-[13px] font-medium text-[#c0c5d2] mb-1.5">
                  Verification Code
                </label>
                <input
                  id="code"
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter the code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  required
                  minLength={6}
                  maxLength={6}
                  className="w-full bg-[#1b1d28] border border-[#292e3d] rounded-lg px-3.5 py-2.5 text-[14px] text-white placeholder-[#51576b] focus:outline-none focus:ring-1 focus:ring-[#675cfb] focus:border-[#675cfb] tracking-widest"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#675cfb] hover:bg-[#5549e8] disabled:opacity-50 text-white font-medium rounded-lg py-2.5"
              >
                {loading ? 'Verifying...' : 'Verify Code'}
              </button>
              <button
                type="button"
                onClick={resendCode}
                disabled={loading}
                className="w-full text-sm text-[#9299ad] hover:text-white"
              >
                Resend Code
              </button>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={resetPassword} className="space-y-4">
              <div>
                <label htmlFor="password" className="block text-[13px] font-medium text-[#c0c5d2] mb-1.5">
                  New Password
                </label>
                <input
                  id="password"
                  type="password"
                  placeholder="Create a strong password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="w-full bg-[#1b1d28] border border-[#292e3d] rounded-lg px-3.5 py-2.5 text-[14px] text-white placeholder-[#51576b] focus:outline-none focus:ring-1 focus:ring-[#675cfb] focus:border-[#675cfb]"
                />
              </div>
              <div>
                <label htmlFor="verifyPassword" className="block text-[13px] font-medium text-[#c0c5d2] mb-1.5">
                  Confirm New Password
                </label>
                <input
                  id="verifyPassword"
                  type="password"
                  placeholder="Confirm your password"
                  value={verifyPassword}
                  onChange={(e) => setVerifyPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="w-full bg-[#1b1d28] border border-[#292e3d] rounded-lg px-3.5 py-2.5 text-[14px] text-white placeholder-[#51576b] focus:outline-none focus:ring-1 focus:ring-[#675cfb] focus:border-[#675cfb]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#675cfb] hover:bg-[#5549e8] disabled:opacity-50 text-white font-medium rounded-lg py-2.5"
              >
                {loading ? 'Resetting...' : 'Reset Password'}
              </button>
            </form>
          )}

          <AuthStatus error={error} success={success} />

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="text-sm text-[#9299ad] hover:text-white"
            >
              Back to Login
            </button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}