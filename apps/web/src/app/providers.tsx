"use client";
// Everything that needs React state or browser APIs and wraps the WHOLE app.
// layout.tsx stays a server component and renders this client island inside it.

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
        staleTime: 30 * 1000, // data counts as fresh for 30 s: no refetch on every mount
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

// prefers-reduced-motion, read in a way React can subscribe to.
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
function subscribeToReducedMotion(onChange: () => void) {
  const media = window.matchMedia(reducedMotionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
const getReducedMotion = () => window.matchMedia(reducedMotionQuery).matches;
const getReducedMotionOnServer = () => false;

export function Providers({ children }: { children: ReactNode }) {
  // useState, not a module-level `new QueryClient()`: on the server, a module-level
  // client would be SHARED between different users' requests.
  const [queryClient] = useState(makeQueryClient);

  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotion,
    getReducedMotionOnServer,
  );

  return (
    <QueryClientProvider client={queryClient}>
      {/* Smooth scrolling for the whole page. With reduced motion we only turn the
          smoothing off (instead of removing Lenis), so the app isn't re-mounted. */}
      <ReactLenis root options={{ lerp: 0.12, smoothWheel: !reducedMotion }}>
        {children}
      </ReactLenis>
      <Toaster position="bottom-right" toastOptions={{ className: "font-sans" }} />
      {/* Only included in development builds. */}
      <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
    </QueryClientProvider>
  );
}
