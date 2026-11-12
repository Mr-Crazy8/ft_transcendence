import { useState, useEffect, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Footer from "../components/footer"
import Header from "../components/header"
import {apiError} from '../utils/functions'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)         
  const [error, setError] = useState<string | null>(null)
  const [checkingAuth, setCheckingAuth] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    let isMounted = true
    // try change isMonted with AbortController

    fetch('/auth/me', { credentials: 'include' })
      .then((res) => {
        if (res.ok && isMounted) {
          navigate('/profile')
        } else if (isMounted) {
          setCheckingAuth(false) 
        }
      })
      .catch(() => {
        if (isMounted) setCheckingAuth(false)
      })

    return () => { isMounted = false }
  }, [navigate])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await fetch(`/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        // setError(body.detail ?? 'Login failed. Please try again.')
        setError(apiError(body, 'Login failed. Please try again.'))
        return 
      }

      navigate('/profile')
    } catch {
      setError('Cannot reach the server. Please try again in a moment.')
    } finally {
      setLoading(false)
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#0e1015] flex items-center justify-center text-gray-400">
        Checking session...
      </div>
    )
  }


  return (
    <div className="min-h-screen flex flex-col justify-between selection:bg-indigo-500 selection:text-white antialiased">
      {/* <header className="w-full border-b border-[#1b1e26] bg-[#0e1015]"> */}
        {/* <div className="max-w-[1240px] mx-auto px-6 lg:px-12 h-20 flex items-center justify-center"> */}
          {/* <Link to="/" className="text-white font-semibold text-lg tracking-tight hover:text-gray-500 transition-colors"> */}
            {/* @42 */}
          {/* </Link> */}
        {/* </div> */}
      {/* </header> */}

          <Header />
      

      <main className="flex-grow flex items-center py-12 lg:py-20">
        <div className="max-w-[1240px] w-full mx-auto px-6 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          <section className="lg:col-span-7 flex flex-col justify-center pr-0 lg:pr-12">
            <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-gray-400 mb-6">
              YOUR COMMUNITY IS WAITING
            </p>
            <h1 className="font-serif text-5xl md:text-6xl lg:text-[68px] leading-[1.08] font-normal text-white mb-8 tracking-[-0.015em]">
              Good<br />conversations<br />don’t end here.
            </h1>
            <p className="text-gray-400 text-[15px] sm:text-base leading-relaxed max-w-lg mb-10">
              Pick up where you left off. Fresh perspectives, familiar minds, and ideas worth your time.
            </p>
            {/* <aside className="bg-[#15171e] border border-[#20232d] rounded-xl p-6 sm:p-7 max-w-md shadow-inner">
              <h2 className="text-white font-semibold text-[15px] mb-2 leading-snug">
                Expertise over algorithms.
              </h2>
              <p className="text-[#848b99] text-sm leading-relaxed">
                A space built for what you know, not how loudly you say it.
              </p>
            </aside> */}
          </section>

          <section className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-[460px] bg-[#161820] border border-[#242834] rounded-2xl p-8 sm:p-10 shadow-2xl relative">
              <div className="mb-7">
                <h2 className="font-serif text-3xl sm:text-4xl font-normal text-white mb-3">
                  Welcome back.
                </h2>
                <p className="text-gray-400 text-xs sm:text-sm">
                  Enter your email and password to log in to your account.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-gray-300 mb-2">
                    Email address
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="email@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#1e212b] border border-[#2d313f] rounded-lg px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none transition-all duration-150"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-semibold text-gray-300 mb-2">
                    Password
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[#1e212b] border border-[#2d313f] rounded-lg px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none transition-all duration-150"
                  />
                </div>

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
                    {loading ? 'Logging in…' : 'Log In'}
                  </button>
                </div>

                <div className="pt-2 flex items-center justify-center gap-4 text-xs">
                  <div>
                    <span className="text-gray-400">New here? </span>
                    <Link
                      to="/register"
                      className="text-gray-200 hover:text-white font-medium underline underline-offset-4 decoration-gray-600 hover:decoration-white transition-colors"
                    >
                      Create an account
                    </Link>
                  </div>

                  <div>
                    <span className="text-gray-400">Reset Password? </span>
                    <Link
                      to="/reset_pass"
                      className="text-gray-200 hover:text-white font-medium underline underline-offset-4 decoration-gray-600 hover:decoration-white transition-colors"
                    >
                      Reset
                    </Link>
                  </div>
                </div>
              </form>
            </div>
          </section>
        </div>
      </main>

      {/* <footer className="w-full border-t border-[#1b1e26] bg-[#0e1015] mt-auto py-8">
        <div className="max-w-[1240px] mx-auto px-6 lg:px-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex flex-col space-y-1.5">
            <span className="text-white font-semibold text-base tracking-tight">@42</span>
            <p className="text-xs text-gray-500">
              © 2026 FD Transcendence. Knowledge deserves better.(change it later)
            </p>
          </div>
          <nav className="flex items-center space-x-8 text-xs font-medium text-gray-400">
            <a href="/Policy" className="hover:text-gray-200 transition-colors">Policy & something</a>
          </nav>
        </div>
      </footer> */}
      <Footer />
    </div>
  )
}