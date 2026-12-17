import { api } from './api'
import { translate } from '../i18n'

export type AnswerOut = {
    id: number
    question_id: number
    answer_text: string
    submitted_at: string
}

export type SessionStatus = 'in_progress' | 'passed' | 'failed' | 'completed' | 'abandoned'

export type SessionResultOut = {
    message: string
    session_status: SessionStatus
    answer: AnswerOut
    passed: boolean | null
}

export class InterviewApiError extends Error {
    status: number
    detail: unknown

    constructor(message: string, status: number, detail: unknown) {
        super(message)
        this.name = 'InterviewApiError'
        this.status = status
        this.detail = detail
    }
}

async function jsonOrThrow<T>(res: Response): Promise<T> {
    const data = await res.json().catch(() => null)
    if (!res.ok) {
        const rawDetail = data?.detail
        const message =
            typeof rawDetail === 'string'
                ? rawDetail
                : Array.isArray(rawDetail) && typeof rawDetail[0]?.msg === 'string'
                  ? rawDetail[0].msg
                  : typeof rawDetail?.message === 'string'
                    ? rawDetail.message
                    : res.statusText || translate('Request failed')
        throw new InterviewApiError(message, res.status, rawDetail)
    }
    return data as T
}


export async function* readInterviewEvents(body: ReadableStream<Uint8Array>) {
    const reader = body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    try {
        while(true)
        {
            const { value, done } = await reader.read()
            if(done)
                break
            buffer += decoder.decode(value, { stream: true })
            let boundary = /\r?\n\r?\n/.exec(buffer)
            while(boundary)
            {
                const event = buffer.slice(0, boundary.index)
                buffer = buffer.slice(boundary.index + boundary[0].length)
                if(event)
                    yield event
                boundary = /\r?\n\r?\n/.exec(buffer)
            }
        }
        buffer += decoder.decode()
        if(buffer.trim())
            throw new Error(translate('The question stream ended in the middle of an event.'))
    } finally {
        try {
            await reader.cancel()
        } finally {
            reader.releaseLock()
        }
    }
}
export const interviewApi = {    
    startSessionStream: async (
        field: string,
        signal: AbortSignal,
        questionNumber = 1,
        sessionId?: number,
    ) : Promise<Response> => {
        const res = await api('/interview/sessions/stream', {
            method: 'POST' ,
            headers: {
                'Content-type': 'application/json',
                'Accept': 'text/event-stream',
            },
            body: JSON.stringify({
                field,
                question_number: questionNumber,
                session_id: sessionId,
            }),
            signal,
        })
        if (!res.ok)
            await jsonOrThrow(res)
        if(!res.headers.get('content-type')?.startsWith('text/event-stream') || !res.body)
            throw new Error(translate('Expected a question stream from the server'))
        return res
    },

    submitAnswer: async (sessionId: number, question_id: number, answer_text: string) =>
        jsonOrThrow<SessionResultOut>(
            await api(`/interview/sessions/${sessionId}/answers`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question_id, answer_text }),
            }),
        ),
}