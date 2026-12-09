import axios from "axios";

// Refresh rotates the token, so two refreshes with the same cookie look like reuse and
// log the user out. Share one promise per tab and use navigator.locks across tabs.
let refreshInFlight: Promise<void> | null = null;

export function refreshSession(): Promise<void> {
  refreshInFlight ??= (async () => {
    // Plain axios, not `api`: the refresh call must not go through api's 401 retry.
    const doRefresh = () => axios.post("/api/auth/refresh");
    if (typeof navigator !== "undefined" && "locks" in navigator) {
      await navigator.locks.request("syncspace-refresh", doRefresh);
    } else {
      await doRefresh();
    }
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}
