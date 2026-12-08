// The ONE way the frontend talks to the API.
//
// The access token lives 15 minutes (DAY2.md). When it expires, a request fails
// with 401. Instead of logging the user out, this client quietly calls
// POST /api/auth/refresh (the refresh cookie gets a new pair of tokens) and
// retries the original request. The user never notices.
import axios, { AxiosError } from "axios";

declare module "axios" {
  interface InternalAxiosRequestConfig {
    /** Set once a request has been retried after a refresh, so we never loop. */
    _retried?: boolean;
  }
}

// Relative URL: requests go to this Next.js app, which forwards /api/* to Express
// (see next.config.ts). Same origin, so cookies are sent automatically.
export const api = axios.create({ baseURL: "/api" });

// A 401 from these means "wrong password" or "session is over", not "access
// token expired". Refreshing would be pointless (or loop forever).
const NO_REFRESH = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"];

// ─── One refresh at a time ───────────────────────────────────────────
// Each refresh ROTATES the refresh token and revokes the old one. If two requests
// both got a 401 and both called /refresh with the same old cookie, the second
// would look like a stolen token being reused, and the server would log the user
// out everywhere (DAY2.md 6.5). So:
//   - within this tab: every 401 waits for the SAME refresh promise;
//   - across tabs: navigator.locks makes other tabs wait their turn. When a waiting
//     tab finally refreshes, the browser sends the NEW cookie the first tab got.
let refreshInFlight: Promise<void> | null = null;

function refreshSession(): Promise<void> {
  refreshInFlight ??= (async () => {
    // Plain axios, not `api`: the refresh call must not go through the interceptor below.
    const doRefresh = () => axios.post("/api/auth/refresh");
    if (typeof navigator !== "undefined" && "locks" in navigator) {
      await navigator.locks.request("syncspace-refresh", doRefresh);
    } else {
      await doRefresh();
    }
  })().finally(() => {
    refreshInFlight = null; // the next expiry (15 min later) starts a fresh refresh
  });
  return refreshInFlight;
}

api.interceptors.response.use(
  (response) => response, // success: pass through untouched
  async (error: AxiosError) => {
    const original = error.config;
    const shouldRefresh =
      error.response?.status === 401 &&
      original !== undefined &&
      !original._retried &&
      !NO_REFRESH.some((path) => original.url?.startsWith(path));

    if (!shouldRefresh) {
      throw error;
    }

    original._retried = true;
    try {
      await refreshSession();
    } catch {
      // The refresh token is gone or expired: the session is really over.
      // Throw the ORIGINAL 401 so the page can send the user to /login.
      throw error;
    }
    return api(original); // same request again, now with a fresh access cookie
  },
);
