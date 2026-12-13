import type { AuthUser } from "../../api/api";
import VerifiedBadge from "../ui/VerifiedBadge";
import Avatar from "../Avatar";
interface CreatePostAuthorStripProps {
  user: AuthUser | null;
  topic: string;
}

export default function CreatePostAuthorStrip({ user, topic }: CreatePostAuthorStripProps) {
  const displayName = user?.username ?? "Anonymous";

  return (
    <div className="flex items-center gap-3 mb-6">
      <Avatar name={displayName} src={user?.avatar_url} size="w-8 h-8" />
      <div className="flex items-center gap-1.5 text-xs">
        <span className="font-medium text-text-primary">{displayName}</span>
        {user?.interview_passed && (
          <span className="inline-flex items-center" title="Verified Expert">
            <VerifiedBadge variant="expert" size="w-3.5 h-3.5" />
          </span>
        )}
        <span className="text-text-muted">·</span>
        <span className="text-text-secondary">{topic}</span>
      </div>
    </div>
  );
}