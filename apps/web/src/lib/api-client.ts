// On a 401 from an expired access token, refresh the session and retry once.
import axios, { AxiosError } from "axios";
import { SOCKET_ID_HEADER, getSocketId } from "./live";
import { refreshSession } from "./session";

declare module "axios" {
  interface InternalAxiosRequestConfig {
    /** Set once a request has been retried after a refresh, so we never loop. */
    _retried?: boolean;
  }
}

// Proxied to Express by next.config.ts, so it's same origin and cookies just work.
export const api = axios.create({ baseURL: "/api" });

// A 401 from these means bad credentials or a dead session, not an expired token.
const NO_REFRESH = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"];

// Tell the API which live connection is ours, so our own changes aren't echoed back.
api.interceptors.request.use((config) => {
  const socketId = getSocketId();
  if (socketId) config.headers.set(SOCKET_ID_HEADER, socketId);
  return config;
});

api.interceptors.response.use(
  (response) => response,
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
      // Rethrow the original 401 so the page can send the user to /login.
      throw error;
    }
    return api(original);
  },
);
