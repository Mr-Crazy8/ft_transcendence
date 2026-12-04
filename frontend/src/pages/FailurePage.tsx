import { useLocation, useNavigate } from 'react-router-dom'
import LanguageToggle from '../components/ui/LanguageToggle'
import { useInterviewCooldown } from '../hooks/useInterviewCooldown'
import { useI18n } from '../i18n'

type FailureState = {
    reason?: string
    feedback?: string[]
    retryAfter?: string
    score?: number
    failCount?: number
}

export default function FailurePage() {
    const { t } = useI18n()
    const navigate = useNavigate()
    const location = useLocation()
    const state = (location.state ?? {}) as FailureState

    const {
        user,
        isLocked,
        hasActiveTimer,
        parts,
        compactCountdown,
        failCount,
        currentCooldownHours,
        nextCooldownHours,
    } = useInterviewCooldown({
        overrideRetryAfter: state.retryAfter,
        overrideFailCount: state.failCount,
    })

    const rawFeedback = Array.isArray(state.feedback) && state.feedback.length > 0
        ? state.feedback
        : user?.interview_last_feedback

    const feedbackList = Array.isArray(rawFeedback)
        ? rawFeedback.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        : []

    const defaultTips = [
        t('Walk through your reasoning step by step instead of jumping straight to the final answer.'),
        t('Back up your points with concrete examples from projects or systems you have worked on.'),
        t('Address trade-offs, edge cases, and failure modes when explaining your approach.'),
    ]

    const rawScore = typeof state.score === 'number' ? state.score : user?.interview_last_score
    const clampedScore =
        typeof rawScore === 'number' ? Math.max(0, Math.min(100, Math.round(rawScore))) : null

    const reasonText =
        state.reason ||
        user?.interview_last_reason ||
        t(
            'Your AI interview did not meet the verification threshold this time. While unverified, your account is in read-only mode—you can still browse posts, search, and manage your settings.'
        )

    const timeUnits = [
        ...(parts.days > 0 ? [{ value: parts.daysPadded, label: t('Days') }] : []),
        { value: parts.hoursPadded, label: t('Hours') },
        { value: parts.minutesPadded, label: t('Minutes') },
        { value: parts.secondsPadded, label: t('Seconds') },
    ]

    return (
        <div className="min-h-screen bg-[#0E0F13] text-[#F4F4F7]">
            <section className="w-full max-w-2xl mx-auto py-10 px-4 space-y-6">
                <header className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                        <p className="text-[10px] tracking-[0.16em] uppercase font-semibold text-gray-500">
                            {t('VERIFICATION / INTERVIEW')}
                        </p>
                        <h1 className="text-3xl sm:text-[34px] font-normal tracking-tight text-white font-serif pt-1">
                            {t('Interview Not Passed')}
                        </h1>
                    </div>
                    <LanguageToggle />
                </header>

                {/* Hero Status Card */}
                <div className="relative overflow-hidden bg-[#161820] border border-[#242834] rounded-2xl p-8 text-center">
                    <div
                        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-500/50 to-transparent"
                        aria-hidden="true"
                    />
                    <div
                        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-48 rounded-full bg-red-500/10 blur-3xl"
                        aria-hidden="true"
                    />

                    <div className="relative flex flex-col items-center space-y-5">
                        <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center justify-center shadow-[0_0_30px_rgba(239,68,68,0.12)]">
                            <svg
                                className="w-7 h-7 text-red-400"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                aria-hidden="true"
                            >
                                <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-red-500/10 text-red-400 border border-red-500/25">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-400" aria-hidden="true" />
                                {t('Verification Unsuccessful')}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/25">
                                {t('Read-Only Access')}
                            </span>
                        </div>

                        <p className="text-sm text-[#A5AAB8] max-w-lg mx-auto leading-relaxed">
                            {reasonText}
                        </p>

                        {clampedScore !== null && (
                            <div className="w-full max-w-xs pt-1 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-[#8E93A2]">{t('Assessment Score')}</span>
                                    <span className="font-mono font-medium text-amber-400">
                                        {t('Score: {score}%', { score: clampedScore })}
                                    </span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-[#0E0F13] border border-[#242834] overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-gradient-to-r from-red-500 to-amber-400 transition-all"
                                        style={{ width: `${clampedScore}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Live Retake Countdown */}
                        <div className="w-full max-w-md rounded-xl bg-[#0E0F13] border border-[#242834] p-4 space-y-3">
                            {hasActiveTimer ? (
                                <>
                                    <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#9E9EA7]">
                                        <svg
                                            className="w-3.5 h-3.5 text-amber-400 shrink-0"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            aria-hidden="true"
                                        >
                                            <circle cx="12" cy="12" r="9" />
                                            <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                        <span>{t('Next retake unlocks in')}</span>
                                    </div>

                                    <div
                                        dir="ltr"
                                        role="timer"
                                        aria-live="off"
                                        className="flex items-center justify-center gap-2 sm:gap-3"
                                    >
                                        {timeUnits.map((unit, idx) => (
                                            <div key={unit.label} className="flex items-center gap-2 sm:gap-3">
                                                <div className="min-w-[60px] rounded-lg bg-[#161820] border border-[#2A2E3D] px-2.5 py-2 text-center">
                                                    <div className="font-mono text-xl sm:text-2xl font-semibold text-white tracking-wider">
                                                        {unit.value}
                                                    </div>
                                                    <div className="text-[10px] uppercase tracking-wider text-[#8E93A2] mt-0.5">
                                                        {unit.label}
                                                    </div>
                                                </div>
                                                {idx < timeUnits.length - 1 && (
                                                    <span className="font-mono text-lg text-[#5D5E6B] font-bold">:</span>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <div className="flex items-center justify-center gap-2 py-1 text-xs font-medium text-emerald-400">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
                                    <span>{t('Cooldown complete — you can retake the interview now.')}</span>
                                </div>
                            )}

                            <p className="text-[11px] text-[#7D8394] leading-relaxed border-t border-[#1E2230] pt-2.5">
                                {t(
                                    'Attempt #{count} · Current wait: {current}h (doubles to {next}h if failed again).',
                                    {
                                        count: failCount,
                                        current: currentCooldownHours,
                                        next: nextCooldownHours,
                                    }
                                )}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Feedback or Preparation Tips */}
                <div className="bg-[#13151C] border border-[#242834] rounded-2xl p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8E93A2]">
                            {feedbackList.length > 0
                                ? t('Feedback Summary')
                                : t('How to Prepare for Your Next Attempt')}
                        </h2>
                    </div>

                    <ul className="space-y-3">
                        {(feedbackList.length > 0 ? feedbackList : defaultTips).map((point, idx) => (
                            <li
                                key={idx}
                                className="flex items-start gap-3 p-3 rounded-xl bg-[#161820]/70 border border-[#242834]/70 text-sm text-[#C9CEDB] leading-relaxed"
                            >
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-indigo-500/15 border border-indigo-500/30 text-[11px] font-mono font-medium text-indigo-300">
                                    {idx + 1}
                                </span>
                                <span>{point}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <button
                        type="button"
                        disabled={isLocked}
                        className={`inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl font-medium text-sm transition-colors ${
                            isLocked
                                ? 'bg-[#1D202B] border border-[#2A2E3D] text-[#7D8394] cursor-not-allowed'
                                : 'bg-[#6366f1] hover:bg-[#5254e0] text-white cursor-pointer shadow-[0_8px_24px_rgba(99,102,241,0.25)]'
                        }`}
                        onClick={() => {
                            if (!isLocked) navigate('/interview')
                        }}
                    >
                        {isLocked ? (
                            <>
                                <svg
                                    className="w-4 h-4 shrink-0"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    aria-hidden="true"
                                >
                                    <rect x="5" y="11" width="14" height="10" rx="2" />
                                    <path d="M8 11V7a4 4 0 0 1 8 0v4" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                                <span>{t('Locked ({time})', { time: compactCountdown })}</span>
                            </>
                        ) : (
                            <>
                                <svg
                                    className="w-4 h-4 shrink-0"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                                <span>{t('Retake Interview')}</span>
                            </>
                        )}
                    </button>

                    <button
                        type="button"
                        className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 bg-[#161820] hover:bg-[#1E212C] border border-[#242834] rounded-xl font-medium text-sm text-[#E5E7EB] transition-colors cursor-pointer"
                        onClick={() => navigate('/feed')}
                    >
                        {t('Browse Feed (Read-Only)')}
                    </button>
                </div>
            </section>
        </div>
    )
}
