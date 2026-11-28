import { Link } from 'react-router-dom'

export default function HeroSection()
{
    return (
           <section className="pt-24 pb-28 text-center px-6">
          <div className="max-w-3xl mx-auto flex flex-col items-center">
            <span className="tracking-[0.16em] text-[0.6875rem] text-slate-400 font-medium uppercase mb-8 block">
              A NETWORK BUILT ON SUBSTANCE
            </span>
            <h1 className="font-serif tracking-[-0.02em] text-5xl sm:text-6xl md:text-[4.25rem] leading-[1.08] font-normal text-white mb-6">
              Share what you<br />actually know.
            </h1>
            <p className="text-base sm:text-[17px] leading-relaxed text-slate-400 font-normal max-w-xl mb-9">
              A home for verified minds to share deep knowledge, find their peers, and turn expertise into meaningful conversation.
            </p>
            <div className="flex items-center justify-center gap-4 mb-7">
              <Link to="/register" className="inline-flex items-center justify-center px-6 py-2.5 rounded-lg bg-[#6366f1] hover:bg-[#5254e2] text-white text-sm font-medium transition-all shadow-sm">
                Get Started
              </Link>
              <Link to="/login" className="inline-flex items-center justify-center px-6 py-2.5 rounded-lg bg-[#11131a] hover:bg-[#1a1d27] text-slate-200 text-sm font-medium border border-white/10 transition-all">
                Log In
              </Link>
            </div>
            <p className="text-xs text-slate-400 tracking-wide font-normal">
              Your knowledge. Verified. Not your follower count.
            </p>
          </div>
        </section> 
    )
}