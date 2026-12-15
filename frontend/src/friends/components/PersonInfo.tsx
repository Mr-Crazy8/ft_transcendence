import type { Person } from "../types/friends";
import { expertiseLabel } from "../../api/functions";
import { useI18n } from "../../i18n";
import { useIsOnline } from "../../api/presence";
import Avatar from "../../components/Avatar";

export type PersonInfoProps = {
    person: Person;
    showOnlineStatus?: boolean;
};

export function PersonInfo({ person, showOnlineStatus = false }: PersonInfoProps) {
  const { t } = useI18n();
  const isOnline = useIsOnline(showOnlineStatus ? person.id : undefined);
  const subtitle = [person.role, person.organization].filter(Boolean).join(" · ") || (person.expertise ? t(expertiseLabel(person.expertise)) : "");

  return (
    <div className="flex items-center gap-3.5 min-w-0">
      <Avatar
        name={person.username}
        src={person.avatar_url}
        size="w-12 h-12"
        online={showOnlineStatus ? isOnline : undefined}
      />

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <h2 className="text-sm font-semibold text-zinc-100 truncate">
            {person.username}
          </h2>
          {person.verified && (
            <svg
              aria-label={t("Verified")}
              className="w-4 h-4 text-[#d99738] shrink-0"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                clipRule="evenodd"
                d="M12 2.25c-.462 0-.895.23-1.15.617l-1.02 1.546a1.375 1.375 0 01-1.144.606H6.84a1.375 1.375 0 00-1.375 1.375v1.846c0 .445-.218.86-.583 1.115l-1.512 1.055a1.375 1.375 0 000 2.252l1.512 1.055c.365.255.583.67.583 1.115v1.846c0 .76.616 1.375 1.375 1.375h1.846c.445 0 .86.218 1.115.583l1.055 1.512a1.375 1.375 0 002.252 0l1.055-1.512c.255-.365.67-.583 1.115-.583h1.846c.76 0 1.375-.616 1.375-1.375v-1.846c0-.445.218-.86.583-1.115l1.512-1.055a1.375 1.375 0 000-2.252l-1.512-1.055a1.375 1.375 0 01-.583-1.115V6.44c0-.76-.616-1.375-1.375-1.375h-1.846a1.375 1.375 0 01-1.115-.583L13.15 2.867A1.375 1.375 0 0012 2.25zm3.28 7.28a.75.75 0 00-1.06-1.06l-3.97 3.97-1.47-1.47a.75.75 0 00-1.06 1.06l2 2a.75.75 0 001.06 0l4.5-4.5z"
                fillRule="evenodd"
              />
            </svg>
          )}
        </div>

        {subtitle && (
          <p className="text-xs text-zinc-400 mt-0.5 truncate">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
