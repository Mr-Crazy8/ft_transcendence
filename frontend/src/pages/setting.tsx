import { useState, useEffect, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiError } from '../utils/functions'
import { api, setAccessToken, setCurrentUser } from '../utils/api'
import SettingHeader from '../components/setting/SettingHeader'
import Sidebar from '../components/Sid'
import AccountSection from '../components/setting/AccountSection'
import DangerZone from '../components/setting/DangerZone'

type User = { id: number; username: string; email: string; avatar_url: string | null; expertise: string | null }

export default function Setting() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const [newUsername, setNewUsername] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [deletePassword, setDeletePassword] = useState('')

  const [usernameMsg, setUsernameMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [deleteMsg, setDeleteMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [busy, setBusy] = useState<null | 'username' | 'password' | 'delete' | 'avatar'>(null)

  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarMsg, setAvatarMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    api('/auth/me')
      .then((res) => {
        if (res.status == 401) {
          navigate('/login')
          return null
        }
        if (!res.ok) throw new Error('server')
        return res.json()
      })
      .then((data) => {
        if (data) {
          setUser(data)
          setNewUsername(data.username)
        }
      })
      .catch(() => navigate('/login'))
      .finally(() => setLoading(false))
  }, [navigate])

  const changeUsername = async (e: FormEvent) => {
    e.preventDefault()
    setUsernameMsg(null)
    setBusy('username')
    try {
      const res = await api('/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: newUsername }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setUsernameMsg({ type: 'err', text: apiError(body, 'Update failed.') })
        return
      }
      setUser(body)
      setCurrentUser(body)
      setUsernameMsg({ type: 'ok', text: 'Username updated.' })
    } catch {
      setUsernameMsg({ type: 'err', text: 'server down try later' })
    } finally {
      setBusy(null)
    }
  }

  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    setPasswordMsg(null)
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'err', text: 'Password does not match ' })
      return
    }
    setBusy('password')
    try {
      const res = await api('/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ c_password: currentPassword, n_password: newPassword }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setPasswordMsg({ type: 'err', text: apiError(body, 'Password Update failed.') })
        return
      }
      setAccessToken(body.access_token)
      setPasswordMsg({ type: 'ok', text: 'Password has beed updated' })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch {
      setPasswordMsg({ type: 'err', text: 'server down try later' })
    } finally {
      setBusy(null)
    }
  }

  const deleteAccount = async (e: FormEvent) => {
    e.preventDefault()
    setDeleteMsg(null)
    if (!window.confirm('Permanently delete your account? This cannot be undone.')) {
      return
    }
    setBusy('delete')
    try {
      const res = await api('/auth/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deletePassword }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setDeleteMsg({ type: 'err', text: apiError(body, 'Delete failed.') })
        return
      }
      setAccessToken(null)
      setCurrentUser(null)
      navigate('/login')
    } catch {
      setDeleteMsg({ type: 'err', text: 'server down try later' })
    } finally {
      setBusy(null)
    }
  }

  const uploadAvatar = async (e: FormEvent) => {
    e.preventDefault()
    if (!avatarFile) return
    setAvatarMsg(null)
    setBusy('avatar')

    const formData = new FormData()
    formData.append('file', avatarFile)

    try {
      const res = await api('/auth/avatar', { method: 'POST', body: formData })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setAvatarMsg({ type: 'err', text: apiError(body, 'Upload Failed.') })
        return
      }
      setUser((prev) => (prev ? { ...prev, avatar_url: body.avatar_url } : prev))
      setCurrentUser({ ...user!, avatar_url: body.avatar_url, expertise: user!.expertise })
      setAvatarFile(null)
      setAvatarMsg({ type: 'ok', text: 'Avatar Updated.' })
    } catch {
      setAvatarMsg({ type: 'err', text: 'Server down.' })
    } finally {
      setBusy(null)
    }
  }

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

  if (loading)
    return (
      <div className="min-h-screen bg-[#0b0c10] flex items-center justify-center text-gray-400">
        Loading...
      </div>
    )

  if (!user) return null

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0c10] text-[#e0e4ec] selection:bg-indigo-600 selection:text-white">
      <SettingHeader user={user} />

      <div className="flex-1 flex w-full">
        <Sidebar onLogout={handleLogout}/>

        <main className="flex-1 px-8 lg:px-14 py-8 overflow-y-auto">
          <div className="max-w-2xl mx-auto space-y-6">
            <header className="space-y-1">
              <p className="text-[10px] tracking-[0.16em] uppercase font-semibold text-gray-500">
                ACCOUNT / <Link to="/profile" className="hover:text-gray-300">PUBLIC PROFILE</Link>
              </p>
              <h1 className="text-3xl sm:text-[34px] font-normal tracking-tight text-white font-serif pt-1">
                Settings
              </h1>
              <p className="text-xs sm:text-[13px] text-gray-400 pt-0.5">
                Manage your account, security, and preferences.
              </p>
            </header>

            <AccountSection
              user={user}
              newUsername={newUsername}
              currentPassword={currentPassword}
              newPassword={newPassword}
              confirmPassword={confirmPassword}
              avatarFile={avatarFile}
              usernameMsg={usernameMsg}
              passwordMsg={passwordMsg}
              avatarMsg={avatarMsg}
              busy={busy}
              setNewUsername={setNewUsername}
              setCurrentPassword={setCurrentPassword}
              setNewPassword={setNewPassword}
              setConfirmPassword={setConfirmPassword}
              setAvatarFile={setAvatarFile}
              changeUsername={changeUsername}
              changePassword={changePassword}
              uploadAvatar={uploadAvatar}
            />

            <DangerZone
              deletePassword={deletePassword}
              deleteMsg={deleteMsg}
              busy={busy}
              setDeletePassword={setDeletePassword}
              deleteAccount={deleteAccount}
            />
          </div>
        </main>
      </div>
    </div>
  )
}
