const BASE = import.meta.env.VITE_API_URL ?? "/api";

export type User = {
  id: number;
  username: string;
  email: string;
};

export type RegisterPayload = {
  username: string;
  email: string;
  password: string;
};

export type LoginPayload = {
  email: string;
  password: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const detail =
      (data && (data.detail ?? data.message)) ??
      `Request failed (${res.status})`;
    throw new Error(
      typeof detail === "string" ? detail : JSON.stringify(detail)
    );
  }

  return data as T;
}

export const api = {
  register: (body: RegisterPayload) =>
    request<User>("/users", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body: LoginPayload) =>
    request<User>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listUsers: () => request<User[]>("/users"),
};