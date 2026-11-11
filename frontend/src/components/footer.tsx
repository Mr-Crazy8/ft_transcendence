export default function Footer()
{
    return (
        <footer className="w-full border-t border-[#1b1e26] bg-[#0e1015] mt-auto py-8">
        <div className="max-w-[1240px] mx-auto px-6 lg:px-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex flex-col space-y-1.5">
            <span className="text-white font-semibold text-base tracking-tight">@42</span>
            <p className="text-xs text-gray-500">
              © {new Date().getFullYear()} FD Transcendence. Knowledge deserves better.(change it later)
            </p>
          </div>
          <nav className="flex items-center space-x-8 text-xs font-medium text-gray-400">
            <a href="/Policy" className="hover:text-gray-200 transition-colors">Policy & something</a>
          </nav>
        </div>
      </footer>
    )
}