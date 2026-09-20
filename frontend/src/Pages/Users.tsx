import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api, type User } from "@/lib/api";

export default function Users() {
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    api
      .listUsers()
      .then((data) => {
        if (!cancelled) setUsers(data);
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Failed to load users");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Users</h1>
          <p className="text-sm text-muted-foreground">
            Everyone registered so far.
          </p>
        </div>
        <Button variant="outline" asChild={false}>
          <Link to="/">Home</Link>
        </Button>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Registered accounts</CardTitle>
          <CardDescription>
            {loading ? "Loading…" : `${users.length} user(s)`}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          {!loading && !error && users.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No users yet.{" "}
              <Link to="/register" className="underline">
                Create one
              </Link>
              .
            </p>
          )}

          <ul className="space-y-2">
            {users.map((u) => (
              <li
                key={u.id}
                className="flex items-center justify-between rounded-md border p-3"
              >
                <div>
                  <div className="font-medium">{u.username}</div>
                  <div className="text-sm text-muted-foreground">
                    {u.email}
                  </div>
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