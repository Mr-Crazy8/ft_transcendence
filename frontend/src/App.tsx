import {Routes, Route} from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Resgister'
import Profile from './pages/Profile'
import ResetPass from './pages/Reset'
import Setting from './pages/setting'
import Privacy from './pages/Privacy'
import Terms from './pages/Terms'

export default function App() {

  return (
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/Profile" element={<Profile />} />
        <Route path="/reset_pass" element={<ResetPass />} />
        <Route path="/settings" element={<Setting />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
      </Routes>
  )
}
