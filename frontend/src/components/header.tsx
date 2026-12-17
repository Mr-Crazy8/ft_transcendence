import { useState } from 'react'
import { Link } from 'react-router-dom'
import LanguageToggle from './ui/LanguageToggle'
import ThemeToggle from './ui/ThemeToggle'
import { useI18n } from '../i18n'

export default function Header()
{
    const { t } = useI18n()
    const [menuOpen, setMenuOpen] = useState(false)

    return (
      <header className="w-full border-b border-border-subtle bg-bg-surface px-4 sm:px-8 md:px-12 py-4 sm:py-5">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-text-primary hover:opacity-90 transition-opacity shrink-0">
            <svg
              className="w-7 h-7 shrink-0"
              viewBox="0 0 32 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="verity-grad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="var(--color-brand-start)" />
                  <stop offset="100%" stopColor="var(--color-brand-end)" />
                </linearGradient>
              </defs>
              <path
                d="M6.5 7.5L16 25.5L25.5 7.5H20.5L16 16.5L11.5 7.5H6.5Z"
                fill="url(#verity-grad)"
              />
              <path
                d="M16 16.5L20.5 7.5H25.5L16 25.5V16.5Z"
                fill="white"
                fillOpacity="0.18"
              />
            </svg>
            <span>Verity</span>
          </Link>
          <nav className="hidden md:flex items-center gap-x-9 text-[13.5px] text-text-secondary">
            <Link className="hover:text-text-primary transition-colors" to="/#difference">{t('The difference')}</Link>
            <Link className="hover:text-text-primary transition-colors" to="/#how-it-works">{t('How it works')}</Link>
            <Link className="hover:text-text-primary transition-colors" to="/#community">{t('Our community')}</Link>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <LanguageToggle />
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={t('Toggle navigation menu')}
              aria-expanded={menuOpen}
              className="md:hidden p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                {menuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="md:hidden mt-4 pt-3 border-t border-border-subtle flex flex-col gap-3 text-sm text-text-secondary">
            <Link className="hover:text-text-primary transition-colors py-1" to="/#difference" onClick={() => setMenuOpen(false)}>{t('The difference')}</Link>
            <Link className="hover:text-text-primary transition-colors py-1" to="/#how-it-works" onClick={() => setMenuOpen(false)}>{t('How it works')}</Link>
            <Link className="hover:text-text-primary transition-colors py-1" to="/#community" onClick={() => setMenuOpen(false)}>{t('Our community')}</Link>
          </nav>
        )}
      </header>
    )
  }
