import type {Person} from "../types/friends";
import { PersonInfo } from "./PersonInfo";
import { timeAgo } from "../../api/datetime";
import { useI18n } from "../../i18n";

type RequestCardProps = {
    person: Person;
    receivedDate: string;
    mutualConnections?: number;
    onAccept: () => void;
    onDecline: () => void;
};

export function RequestCard({ person, receivedDate, mutualConnections = 0, onAccept, onDecline}: RequestCardProps) {
    const { t } = useI18n();
    const mutualLabel = mutualConnections === 1
        ? t("{count} mutual connection", { count: mutualConnections })
        : t("{count} mutual connections", { count: mutualConnections });

    return (
        <article className="bg-bg-surface border border-border-subtle rounded-xl p-5 flex flex-col justify-between hover:border-zinc-700 transition-colors shadow-sm text-start">
            <div>
                <div className="text-[11px] text-zinc-500 mb-3.5">
                    {t("Received {time}", { time: timeAgo(receivedDate) })}
                </div>
                    <PersonInfo person={person} />
                    {person.bio?.trim() && (
                        <p className="mt-3.5 text-xs leading-relaxed text-zinc-400 line-clamp-2">
                            {person.bio}
                        </p>
                    )}
            </div>
            <div className="mt-5 pt-3 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-400">
                    {mutualLabel}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        className="text-xs font-medium text-text-light hover:text-text-primary px-3 py-1.5 rounded-md hover:bg-bg-elevated transition-colors"
                        onClick={onDecline}
                    >
                        {t("Decline")}
                    </button>
                    <button
                        type="button"
                        onClick={onAccept}
                        className="text-xs font-medium bg-brand hover:bg-brand-hover text-white px-4 py-1.5 rounded-md transition-colors shadow-sm"
                    >
                        {t("Accept")}
                    </button>
                </div>
            </div>
        </article>
    );
}
