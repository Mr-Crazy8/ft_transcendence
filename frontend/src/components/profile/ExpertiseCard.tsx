type Props = { label?: string }

export default function ExpertiseCards({ label = 'Expertise' }: Props)
{
  return (
    <div className="lg:col-span-1 space-y-5">
      <section className="bg-[#13141B] border border-[#202330] rounded-xl p-6">
        <h4 className="text-[10.5px] font-semibold tracking-[0.14em] text-gray-400 uppercase">VERIFIED EXPERTISE</h4>
        <p className="mt-3 text-[14px] font-semibold text-white">{label}</p>
        <div className="mt-2.5 flex items-center gap-1.5 text-amber-500 text-[12px] font-medium">
          <svg className="w-4 h-4 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
            <path clipRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" fillRule="evenodd"></path>
          </svg>
          <span>AI interview passed</span>
        </div>
        <p className="mt-3 text-[12px] text-gray-400 leading-relaxed">
          Your badge appears beside your name across posts, conversations, and connections.
        </p>
      </section>

      <section className="bg-[#13141B] border border-[#202330] rounded-xl p-6">
        <h4 className="text-[14px] font-semibold text-white">More than a résumé.</h4>
        <p className="mt-2 text-[12px] text-gray-400 leading-relaxed">
          Let your work and your writing tell the story. Your profile grows with every useful contribution.
        </p>
      </section>
    </div>
  )
}