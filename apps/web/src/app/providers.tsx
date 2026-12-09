"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ReactLenis } from "lenis/react";
import { type ReactNode, useState, useSyncExternalStore } from "react";
import { Toaster } from "sonner";
import { getStatus } from "@/lib/errors";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30 * 1000,
        // Retry network hiccups and 5xx, but never 4xx: a 403 won't become a 200 by asking again.
        retry: (failureCount, error) => {
          const status = getStatus(error);
          if (status !== undefined && status >= 400 && status < 500) return false;
          return failureCount < 2;
        },
      },
    },
  });
}

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
function subscribeToReducedMotion(onChange: () => void) {
  const media = window.matchMedia(reducedMotionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
const getReducedMotion = () => window.matchMedia(reducedMotionQuery).matches;
const getReducedMotionOnServer = () => false;

export function Providers({ children }: { children: ReactNode }) {
  // Not module-level: on the server that client would be shared between users' requests.
  const [queryClient] = useState(makeQueryClient);

  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotion,
    getReducedMotionOnServer,
  );

  return (
    <QueryClientProvider client={queryClient}>
      {/* Reduced motion turns smoothing off instead of removing Lenis, so the app doesn't remount. */}
      <ReactLenis root options={{ lerp: 0.12, smoothWheel: !reducedMotion }}>
        {children}
      </ReactLenis>
      <Toaster position="bottom-right" toastOptions={{ className: "font-sans" }} />
      {/* Only included in development builds. */}
      <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
    </QueryClientProvider>
  );
}
