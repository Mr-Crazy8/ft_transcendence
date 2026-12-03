import { LANGUAGES, useI18n, type Lang } from '../../i18n'

export default function LanguageToggle() {
  const { lang, t, setLang } = useI18n()

  return (
    <div
      title={t('Language')}
      className="inline-flex items-center gap-1.5 shrink-0 rounded-md border border-[#2A2B35] bg-[#14151C] px-2.5 py-1.5 text-xs font-medium text-gray-300 hover:bg-[#1A1B22] transition-colors"
    >
      <svg aria-hidden="true" className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.4 3.8 5.6 3.8 9s-1.3 6.6-3.8 9c-2.5-2.4-3.8-5.6-3.8-9S9.5 5.4 12 3z" />
      </svg>
      <label className="sr-only" htmlFor="language-switcher">{t('Language')}</label>
      <select
        id="language-switcher"
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className="bg-transparent text-inherit cursor-pointer focus:outline-none"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} className="bg-[#14151C] text-gray-200">
            {l.label}
          </option>
        ))}
      </select>
    </div>
  )
}
