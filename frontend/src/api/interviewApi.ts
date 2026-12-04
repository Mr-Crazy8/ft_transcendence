import { api } from './api'

export type AnswerOut = {
    id: number
    question_id: number
    answer_text: string
    submitted_at: string
}

export type QuestionOut = {
    id: number
    question_text: string
    order: number
    answer: AnswerOut | null
}

export type SessionOut = {
    id: number
    user_id: number
    field: string
    // EDIT: added 'failed'
    status: 'in_progress' | 'passed' | 'failed'
    started_at: string
    finished_at: string | null
    questions: QuestionOut[]
}

export type SessionResultOut = {
    message: string
    // EDIT: added 'failed'
    session_status: 'in_progress' | 'passed' | 'failed'
    answer: AnswerOut
}

async function jsonOrThrow<T>(res: Response): Promise<T> {
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(data?.detail || res.statusText || 'Request failed')
    return data as T
}

export const interviewApi = {
    startSession: async (field: string) =>
        jsonOrThrow<SessionOut>(
            await api('/interview/sessions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ field }),
            }),
        ),

    getSession: async (sessionId: number) =>
        jsonOrThrow<SessionOut>(await api(`/interview/sessions/${sessionId}`)),

    submitAnswer: async (sessionId: number, question_id: number, answer_text: string) =>
        jsonOrThrow<SessionResultOut>(
            await api(`/interview/sessions/${sessionId}/answers`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question_id, answer_text }),
            }),
        ),
}