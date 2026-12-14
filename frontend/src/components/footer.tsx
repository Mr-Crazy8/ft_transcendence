import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'

type FooterProps = {
  compact?: boolean
  className?: string
}

export default function Footer({ compact = false, className }: FooterProps) {
  const { t } = useI18n()
  const year = new Date().getFullYear()

  if (compact) {
    return (
      <footer
        className={
          className ??
          'mt-8 border-t border-border-subtle py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-text-muted'
        }
      >
        <span>© {year} Verity</span>
        <nav aria-label={t('Legal')} className="flex items-center gap-4">
          <Link to="/privacy" className="hover:text-text-primary transition-colors">
            {t('Privacy Policy')}
          </Link>
          <Link to="/terms" className="hover:text-text-primary transition-colors">
            {t('Terms of Service')}
          </Link>
        </nav>
      </footer>
    )
  }

  return (
    <footer className={className ?? 'w-full border-t border-border-subtle bg-bg-surface mt-auto py-8'}>
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex flex-col space-y-1.5">
          <span className="text-text-primary font-semibold text-base tracking-tight">Verity</span>
          <p className="text-xs text-text-muted">
            © {year} Verity. {t('Knowledge deserves better.')}
          </p>
        </div>
        <nav aria-label={t('Legal')} className="flex flex-wrap items-center gap-x-8 gap-y-2 text-xs font-medium text-text-secondary">
          <Link to="/privacy" className="hover:text-text-primary transition-colors">
            {t('Privacy Policy')}
          </Link>
          <Link to="/terms" className="hover:text-text-primary transition-colors">
            {t('Terms of Service')}
          </Link>
        </nav>
      </div>
    </footer>
  )
}
