import { Link } from 'react-router-dom'

type Props = {
  mode: 'login' | 'register'
}

export default function AuthLinks({ mode }: Props) {
  const linkClass = "text-gray-200 hover:text-white font-medium underline underline-offset-4 decoration-gray-600 hover:decoration-white transition-colors"

  return (
    <div className="pt-2 flex items-center justify-center gap-4 text-xs">
      {mode === 'login' ? (
        <>
          <div>
            <span className="text-gray-400">New here? </span>
            <Link to="/register" className={linkClass}>
              Create an account
            </Link>
          </div>
          <div>
            <span className="text-gray-400">Reset Password? </span>
            <Link to="/reset_pass" className={linkClass}>
              Reset
            </Link>
          </div>
        </>
      ) : (
        <div>
          <span className="text-gray-400">Already have an account? </span>
          <Link to="/login" className={linkClass}>
            Log in
          </Link>
        </div>
      )}
    </div>
  )
}