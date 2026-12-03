import { useSearchParams } from 'react-router-dom'
import { useI18n } from '../../i18n'

export { SearchBar }

function SearchBar() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''

  return (
    <div className="w-full px-8 py-6">
      <div className="flex justify-center">
        <div className="relative">
          <input
            type="text"
            placeholder={t('Search knowledge, people, topic...')}
            value={query}
            onChange={(e) => {
              const next = new URLSearchParams(params)
              if (e.target.value) next.set('q', e.target.value)
              else next.delete('q')
              setParams(next, { replace: true })
            }}
            className="w-full max-w-lg bg-[#15161c] border border-[#2A2B35] text-xs rounded-md py-2 px-3 text-gray-300 placeholder-gray-500 focus:outline-none focus:border-gray-500 focus:ring-0 transition"
          />
        </div>
      </div>
    </div>
  )
}
