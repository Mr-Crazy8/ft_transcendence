import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api, ApiError, type User } from "@/lib/api";

export default function Users() {
  const [users, setUsers] = useState<User[]>([]);
  const [me, setMe] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const current = await api.me();
        if (cancelled) return;
        setMe(current);
        const list = await api.listUsers();
        if (!cancelled) setUsers(list);
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 401) {
          navigate("/login", { replace: true });
          return;
        }
        setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [navigate]);

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      navigate("/login", { replace: true });
    }
  }

  if (loading) return <main className="p-6">Loading…</main>;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Users</h1>
          <p className="text-sm text-muted-foreground">
            {me ? `Signed in as ${me.username}` : "Everyone registered so far."}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/"
            className="inline-flex h-8 items-center rounded-lg border border-border px-2.5 text-sm hover:bg-muted"
          >
            Home
          </Link>
          <Button variant="outline" onClick={handleLogout}>
            Logout
          </Button>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Registered accounts</CardTitle>
          <CardDescription>{users.length} user(s)</CardDescription>
        </CardHeader>
        <CardContent>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <ul className="space-y-2">
            {users.map((u) => (
              <li key={u.id} className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <div className="font-medium">{u.username}</div>
                  <div className="text-sm text-muted-foreground">{u.email}</div>
                </div>
                <span className="text-xs text-muted-foreground">#{u.id}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </main>
  );
}