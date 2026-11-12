import { useState, type FormEvent, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiError } from '../utils/functions'
export default function Register() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [verifyPassword, setVerifyPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

    useEffect(() => 
    {
      fetch('/auth/me', { credentials: 'include' }).then((res) => {
        if (res.ok)
          navigate('/profile') 
      }).catch(() => {})
    }, [navigate])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)

    if (password !== verifyPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const res = await fetch('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        // setError(body.detail ?? 'Registration failed. Please try again.')
        setError(apiError(body, 'Registration failed. Please try again.'))
        return
      }

      navigate('/login')
    } catch {
      setError('Cannot reach the server. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0c0d12] text-gray-200 flex flex-col font-sans antialiased">

      <header className="w-full border-b border-[#1c1f29] px-8 sm:px-12 md:px-16 py-5">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between">
          <Link to="/" className="text-xl font-bold tracking-tight text-white hover:opacity-90 transition-opacity">
            @42
          </Link>
          <nav className="hidden sm:flex items-center space-x-9 text-[13.5px] text-[#9ea3b2]">
            <a className="hover:text-white transition-colors" href="#difference">The difference</a>
            <a className="hover:text-white transition-colors" href="#how-it-works">How it works</a>
            <a className="hover:text-white transition-colors" href="#community">Our community</a>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-8 sm:px-12 md:px-16 py-12 md:py-20 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          <div className="lg:col-span-7 flex flex-col justify-center pr-0 lg:pr-8">
            <span className="text-[12.5px] uppercase tracking-[0.2em] font-medium text-[#73798a] mb-7 block">
              01 / YOUR NEXT CHAPTER
            </span>
            <h1 className="font-serif text-5xl sm:text-6xl lg:text-[4.25rem] text-[#f7f7f8] font-normal leading-[1.08] tracking-tight mb-8">
              Great minds<br />deserve good<br />company.
            </h1>
            <p className="text-[15.5px] leading-relaxed text-[#8f96a7] max-w-[480px] mb-12 font-normal">
              Bring your experience. Find your peers. Join a network where what you know matters more than who you know.
            </p>
            
            <div className="flex flex-col space-y-4 text-[14.5px]">
              <div className="flex items-center space-x-3 text-white font-medium">
                <span className="text-[#f7f7f8] font-mono text-sm tracking-wider">01</span>
                <span>Create your account</span>
              </div>
              <div className="flex items-center space-x-3 text-[#585c6c]">
                <span className="font-mono text-sm tracking-wider">02</span>
                <span>Show your expertise in an AI interview</span>
              </div>
              <div className="flex items-center space-x-3 text-[#585c6c]">
                <span className="font-mono text-sm tracking-wider">03</span>
                <span>Get verified. Start contributing.</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-[440px] bg-[#15171f] border border-[#232733] rounded-2xl p-7 sm:p-9 shadow-2xl">
              
              <div className="mb-6">
                <h2 className="font-serif text-3xl sm:text-[2rem] text-[#f4f5f7] font-normal tracking-tight mb-2">
                  Create your account
                </h2>
                <p className="text-[14px] text-[#787f91]">
                  Your knowledge is the starting point.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                
                <div>
                  <label htmlFor="username" className="block text-[13px] font-medium text-[#c0c5d2] mb-1.5">
                    Full name
                  </label>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    placeholder="e.g. Maya Chen"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    minLength={3}
                    maxLength={20}
                    className="w-full bg-[#1b1d28] border border-[#292e3d] rounded-lg px-3.5 py-2.5 text-[14px] text-white placeholder-[#51576b] focus:outline-none focus:ring-1 focus:ring-[#675cfb] focus:border-[#675cfb] transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="email" className="block text-[13px] font-medium text-[#c0c5d2] mb-1.5">
                    Email address
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full bg-[#1b1d28] border border-[#292e3d] rounded-lg px-3.5 py-2.5 text-[14px] text-white placeholder-[#51576b] focus:outline-none focus:ring-1 focus:ring-[#675cfb] focus:border-[#675cfb] transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-[13px] font-medium text-[#c0c5d2] mb-1.5">
                    Password
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    placeholder="Create a strong password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full bg-[#1b1d28] border border-[#292e3d] rounded-lg px-3.5 py-2.5 text-[14px] text-white placeholder-[#51576b] focus:outline-none focus:ring-1 focus:ring-[#675cfb] focus:border-[#675cfb] transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="verifyPassword" className="block text-[13px] font-medium text-[#c0c5d2] mb-1.5">
                    Verify Password
                  </label>
                  <input
                    id="verifyPassword"
                    name="verifyPassword"
                    type="password"
                    placeholder="Confirm your password"
                    value={verifyPassword}
                    onChange={(e) => setVerifyPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full bg-[#1b1d28] border border-[#292e3d] rounded-lg px-3.5 py-2.5 text-[14px] text-white placeholder-[#51576b] focus:outline-none focus:ring-1 focus:ring-[#675cfb] focus:border-[#675cfb] transition-colors"
                  />
                </div>

                {error && (
                  <div className="text-red-400 text-xs bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}

                <div className="pt-1">
                  <p className="text-[13px] text-[#71788a] leading-normal">
                    Start with your email. Your expertise interview comes next.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 bg-[#675cfb] hover:bg-[#574cf0] active:bg-[#4b40e3] text-white font-medium text-[14.5px] rounded-lg shadow-sm transition-colors duration-150 flex items-center justify-center cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {loading ? 'Creating Account...' : 'Create Account'}
                  </button>
                </div>

                <div className="pt-2 text-center">
                  <p className="text-[13px] text-[#868d9e]">
                    Already part of the community?{' '}
                    <Link to="/login" className="text-[#cfd4e2] hover:text-white font-medium transition-colors">
                      Log In
                    </Link>
                  </p>
                </div>

              </form>
            </div>
          </div>

        </div>
      </main>

      <footer className="w-full border-t border-[#1c1f29] px-8 sm:px-12 md:px-16 py-8 mt-auto">
        <div className="max-w-[1360px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="text-[15px] font-bold tracking-tight text-white mb-1">
              @42
            </div>
            <p className="text-[12.5px] text-[#696f80]">
              © 2026 FD Transcendence. Knowledge deserves better.
            </p>
          </div>
          <nav className="flex items-center space-x-9 text-[13px] text-[#9ea3b2]">
            <a className="hover:text-white transition-colors" href="#difference">The difference</a>
            <a className="hover:text-white transition-colors" href="#how-it-works">How it works</a>
            <a className="hover:text-white transition-colors" href="#community">Community</a>
          </nav>
        </div>
      </footer>
    </div>
  )
}