import { useEffect, useState, useRef } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { loadCurrentUser, useAuth, useAuthReady } from '../api/api'
import { useInterviewCooldown } from '../hooks/useInterviewCooldown'
import { EXPERTISE_LABELS, expertiseLabel } from '../api/functions'
import { InterviewApiError, interviewApi, readInterviewEvents } from '../api/interviewApi'
import Button from '../components/ui/Button'
import SectionHeader from '../components/ui/SectionHeader'
import { useI18n } from '../i18n'

export default function InterviewPage() {
    const { t } = useI18n()
    const user = useAuth()
    const ready = useAuthReady()
    const navigate = useNavigate()
    const { isLocked } = useInterviewCooldown()

    const [field, setField] = useState<string>(user?.expertise || 'engineering')
    const [prevExpertise, setPrevExpertise] = useState<string | undefined>(user?.expertise ?? undefined)
    if (user?.expertise && user.expertise !== prevExpertise) {
        setPrevExpertise(user.expertise)
        setField(user.expertise)
    }
    const [starting, setStarting] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const [preview, setPreview] = useState('')
    const activeRequest = useRef<AbortController | null>(null)

    const [grade, setGrade] = useState<boolean | null>(null)
    const [gradeMessage, setGradeMessage] = useState<string | null>(null)

    const [readyQuestion, setReadyQuestion] = useState('')
    const [draftAnswer, setDraftAnswer] = useState('')
    const [history, setHistory] = useState<{ question: string; answer: string }[]>([])
    const savedQuestionIds = useRef<{ sessionId: number; questionId: number } | null>(null)

    useEffect(() => {
        return () => activeRequest.current?.abort()
    }, [])

    useEffect(() => {
        if (!ready) return
        if (!user) {
            navigate('/login')
            return
        }
        if (user.interview_passed) {
            navigate('/feed')
        }
    }, [ready, user, navigate])

    const handleStart = async (questionNumber = 1) => {
        if (activeRequest.current)
            return
        const controller = new AbortController()
        activeRequest.current = controller
        setStarting(true)
        setPreview('')
        setError(null)
        try {
            const topic = expertiseLabel(field)
            const sessionId = questionNumber > 1
                ? savedQuestionIds.current?.sessionId
                : undefined
            if (questionNumber > 1 && sessionId === undefined) {
                throw new Error(t('Missing the interview ID for the next question.'))
            }
            const res = await interviewApi.startSessionStream(
                topic,
                controller.signal,
                questionNumber,
                sessionId,
            )
            if (!res.body)
                throw new Error(t('The question stream is missing.'))
            for await (const event of readInterviewEvents(res.body)) {
                if (controller.signal.aborted)
                    return
                const [eventLine, dataLine] = event.split(/\r?\n/)
                if (!dataLine?.startsWith('data: ')) {
                    throw new Error(t('Invalid question stream event.'))
                }
                const data = JSON.parse(dataLine.slice(6))
                if (eventLine === 'event: started')
                    continue
                if (eventLine === 'event: delta' && typeof data?.text === 'string') {
                    const fragment = data.text
                    setPreview(previous => previous + fragment)
                    continue
                }
                if (eventLine === 'event: error') {
                    throw new Error(data?.message ? t(data.message) : t('Could not prepare the interview.'))
                }
                if (eventLine === 'event: completed') {
                    if (
                        data?.question_number !== questionNumber ||
                        typeof data.question_text !== 'string' ||
                        !data.question_text.trim()
                    )
                        throw new Error(t('The question is incomplete.'))
                    const question = data.question_text.trim()
                    setPreview(question)
                    const { session_id, question_id } = data

                    if (
                        !Number.isSafeInteger(session_id) ||
                        session_id < 1 ||
                        !Number.isSafeInteger(question_id) ||
                        question_id < 1
                    ) {
                        throw new Error(t('Missing saved IDs for this question.'))
                    }

                    const currentIds = savedQuestionIds.current
                    if (data.question_number === 1) {
                        savedQuestionIds.current = {
                            sessionId: session_id,
                            questionId: question_id,
                        }
                    } else {
                        if (!currentIds || currentIds.sessionId !== session_id) {
                            throw new Error(t('The question belongs to a different interview.'))
                        }

                        savedQuestionIds.current = {
                            sessionId: currentIds.sessionId,
                            questionId: question_id,
                        }
                    }
                    setReadyQuestion(question)
                    return
                }
                throw new Error(t('Unexpected question stream event.'))
            }
            throw new Error(t('The stream closed before the interview was ready.'))
        } catch (err) {
            if (controller.signal.aborted)
                return
            if (err instanceof InterviewApiError && err.status === 429) {
                const detail = err.detail as { retry_after?: string } | null
                if (detail?.retry_after) {
                    await loadCurrentUser()
                    if (!controller.signal.aborted) {
                        navigate('/interview/failed', {
                            replace: true,
                            state: { retryAfter: detail.retry_after },
                        })
                    }
                    return
                }
                setError(t('Too many requests. Please try again shortly.'))
                return
            }
            setError(err instanceof Error ? t(err.message) : t('Failed to start interview'))
        } finally {
            activeRequest.current = null
            if (!controller.signal.aborted)
                setStarting(false)
        }
    }

    const submitCurrentAnswer = async () => {
        const answer = draftAnswer.trim()
        if (activeRequest.current || submitting || !readyQuestion || !answer) return

        const ids = savedQuestionIds.current
        if (!ids) {
            setError(t('Missing saved IDs for this question.'))
            return
        }

        const nextHistory = [...history, { question: readyQuestion, answer }]
        setSubmitting(true)
        setError(null)

        try {
            const result = await interviewApi.submitAnswer(
                ids.sessionId,
                ids.questionId,
                answer,
            )

            if (result.session_status === 'passed' || result.session_status === 'failed') {
                await loadCurrentUser()
                navigate(
                    result.session_status === 'passed'
                        ? '/interview/success'
                        : '/interview/failed',
                    { replace: true },
                )
                return
            }

            if (result.session_status === 'completed') {
                setHistory(nextHistory)
                setReadyQuestion('')
                setDraftAnswer('')
                setPreview('')
                setGrade(result.passed)
                setGradeMessage(result.message)
                return
            }

            if (result.session_status !== 'in_progress') {
                throw new Error(t('Unexpected interview status.'))
            }

            setHistory(nextHistory)
            setReadyQuestion('')
            setDraftAnswer('')
            setPreview('')

            if (nextHistory.length < 3) {
                void handleStart(nextHistory.length + 1)
            }
        } catch (err) {
            setError(err instanceof Error ? t(err.message) : t('Could not save your answer.'))
        } finally {
            setSubmitting(false)
        }
    }

    if (ready && isLocked && history.length < 3) {
        return <Navigate to="/interview/failed" replace />
    }

    if (!ready) {
        return (
            <section className="mx-auto max-w-3xl py-8">
                <p className="text-sm text-text-secondary">{t('Loading interview...')}</p>
            </section>
        )
    }

    return (
        <section className="mx-auto max-w-3xl py-8 space-y-6">
            <SectionHeader title={t('AI Expertise Interview')} />

            <div className="bg-bg-elevated border border-border-subtle rounded-lg p-6 space-y-5">
                <p className="text-sm text-text-light leading-relaxed">
                    {t('You will be asked 3 tailored questions based on your area of expertise. Answer each question to continue.')}
                </p>
                <div>
                    <label htmlFor="interview-field" className="block text-sm font-medium text-text-primary mb-2">
                        {t('Area of expertise')}
                    </label>
                    <select
                        id="interview-field"
                        value={field}
                        onChange={(e) => setField(e.target.value)}
                        disabled={starting || Boolean(readyQuestion) || history.length > 0}
                        className="w-full bg-bg-surface border border-border-subtle rounded-lg px-4 py-3 text-text-primary focus:border-brand focus:outline-none transition-colors"
                    >
                        {Object.entries(EXPERTISE_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>
                                {t(label)}
                            </option>
                        ))}
                    </select>
                </div>
                {preview && !error && (
                    <p className="whitespace-pre-wrap text-sm text-text-primary">
                        {preview}
                    </p>
                )}
                {error && (
                    <div className="text-sm text-red-700 dark:text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3">
                        {error}
                    </div>
                )}
                {readyQuestion ? (
                    <div>
                        <label htmlFor="stream-answer">{t('Your answer')}</label>
                        <textarea
                            id="stream-answer"
                            className="mt-2 w-full rounded-lg bg-bg-surface border border-border-subtle text-text-primary p-3 focus:border-brand focus:outline-none"
                            value={draftAnswer}
                            onChange={e => setDraftAnswer(e.target.value)}
                            disabled={submitting}
                            maxLength={4000}
                            rows={4}
                        />
                        <Button type="button" disabled={starting || submitting || !draftAnswer.trim()} onClick={submitCurrentAnswer}>
                            {history.length === 2 ? t('Finish Interview') : t('Submit Answer')}
                        </Button>
                    </div>
                ) : history.length === 3 ? (
                    <div className="space-y-4">
                        <p className="text-sm text-text-primary">
                            {grade === true
                                ? t('AI evaluation: passed.')
                                : grade === false
                                  ? t('AI evaluation: not passed.')
                                  : gradeMessage
                                    ? t(gradeMessage)
                                    : t('Interview complete.')}
                        </p>
                        <Button
                            type="button"
                            disabled={submitting}
                            onClick={async () => {
                                setSubmitting(true)
                                setError(null)
                                const refreshed = await loadCurrentUser()
                                if (!refreshed) {
                                    setError(t('Could not refresh your account. Please try again.'))
                                    setSubmitting(false)
                                    return
                                }
                                navigate('/feed', { replace: true })
                            }}
                        >
                            {submitting ? t('Opening feed...') : t('Continue to feed')}
                        </Button>
                    </div>
                ) : (
                    <Button type="button" onClick={() => void handleStart(history.length + 1)} disabled={starting}>
                        {starting ? t('Generating question...') : error ? t('Retry question') : t('Start Interview')}
                    </Button>
                )}
            </div>
        </section>
    )
}
