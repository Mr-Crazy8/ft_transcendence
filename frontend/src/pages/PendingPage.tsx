import SectionHeader from "../components/ui/SectionHeader";
import { useNavigate } from 'react-router-dom'

export default function PendingPage() {
    const navigate = useNavigate()


    return (
        <section className="mx-auto max-w-3xl py-8">
            <SectionHeader
                title="Interview Submitted"
            />
            <div className="mt-8 space-y-4 text-text-light">
                <p className="text-lg">
                    Thank you for completing the interview. We'll review your answers and get back to you within 3-5 bussinsess days.
                </p>
                <button
                    className="w-full py-3 bg-brand text-white rounded-lg font-medium text-sm hover:bg-brand-hover transition-colors"
                    onClick={() => navigate('/')}
                    >
                    Go back to homepage
                </button>
            </div>
        </section>
    )
}