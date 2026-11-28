export default function RegisterHero()
{
  return (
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
  )
}