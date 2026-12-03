import { useI18n } from '../../i18n'

export default function RegisterHero()
{
  const { t } = useI18n()

  return (
    <div className="lg:col-span-7 flex flex-col justify-center pe-0 lg:pe-8">
      <span className="text-[12.5px] uppercase tracking-[0.2em] font-medium text-[#73798a] mb-7 block">
        {t('01 / YOUR NEXT CHAPTER')}
      </span>
      <h1 className="font-serif text-5xl sm:text-6xl lg:text-[4.25rem] text-[#f7f7f8] font-normal leading-[1.08] tracking-tight mb-8">
        {t('Great minds')}<br />{t('deserve good')}<br />{t('company.')}
      </h1>
      <p className="text-[15.5px] leading-relaxed text-[#8f96a7] max-w-[480px] mb-12 font-normal">
        {t('Bring your experience. Find your peers. Join a network where what you know matters more than who you know.')}
      </p>

      <div className="flex flex-col space-y-4 text-[14.5px]">
        <div className="flex items-center gap-x-3 text-white font-medium">
          <span className="text-[#f7f7f8] font-mono text-sm tracking-wider">01</span>
          <span>{t('Create your account')}</span>
        </div>
        <div className="flex items-center gap-x-3 text-[#585c6c]">
          <span className="font-mono text-sm tracking-wider">02</span>
          <span>{t('Show your expertise in an AI interview')}</span>
        </div>
        <div className="flex items-center gap-x-3 text-[#585c6c]">
          <span className="font-mono text-sm tracking-wider">03</span>
          <span>{t('Get verified. Start contributing.')}</span>
        </div>
      </div>
    </div>
  )
}