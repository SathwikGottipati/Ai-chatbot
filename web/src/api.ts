export type Article = {
  id: string;
  title: string;
  category: string;
  body: string;
  url: string;
  synthetic: boolean;
};
export type Draft = {
  summary: string;
  description: string;
  category: string;
  priority: string;
};
export type Answer = {
  kind: "answer" | "handoff" | "status" | "smalltalk";
  text: string;
  articles: Article[];
  answer_id?: string;
  draft?: Draft;
  answer_source?: string;
  notice?: string;
  ticket?: { key: string; status: string };
};
export type Ticket = {
  id: number;
  issue_key: string | null;
  state: string;
  request_id: string;
  payload: Draft;
  created: number;
};
export type Health = {
  jira_mode: string;
  jira_project_key: string | null;
  voice_configured: boolean;
  ai_provider?: string;
  data: string;
};

let memoryToken = "";
let sessionPromise: Promise<string> | null = null;

function savedToken() {
  try {
    return sessionStorage.getItem("august-session") || memoryToken;
  } catch {
    return memoryToken;
  }
}

async function sessionToken(): Promise<string> {
  const existing = savedToken();
  if (existing) return existing;
  if (!sessionPromise) {
    sessionPromise = fetch("/api/sessions", { method: "POST" })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Support is unavailable. Please try again shortly.");
        const session: { token: string } = await response.json();
        memoryToken = session.token;
        try {
          sessionStorage.setItem("august-session", session.token);
        } catch {
          /* Memory fallback. */
        }
        return session.token;
      })
      .finally(() => {
        sessionPromise = null;
      });
  }
  return sessionPromise;
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await sessionToken();
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...options, headers });
  } catch {
    throw new Error(
      "We couldn’t reach support. Check your connection and try again.",
    );
  }
  if (response.status === 401) {
    memoryToken = "";
    try {
      sessionStorage.removeItem("august-session");
    } catch {
      /* Storage can be restricted in an iframe. */
    }
    throw new Error(
      "Your session expired. Please try again to start a new one.",
    );
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(
      typeof body.detail === "string"
        ? body.detail
        : "We couldn’t complete that request. Please check the details.",
    );
  }
  return response.json() as Promise<T>;
}

export const post = <T>(path: string, body?: unknown) =>
  api<T>(path, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
