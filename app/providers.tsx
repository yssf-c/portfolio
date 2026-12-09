// app/providers.tsx
"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, Suspense } from "react";
import { MotionConfig } from "framer-motion";
import type { PostHog } from "posthog-js";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;

let posthogClient: Promise<PostHog | null> | null = null;

/** Resolves once the browser has a quiet moment, so analytics never competes with the first paint. */
function whenIdle(): Promise<void> {
  return new Promise((resolve) => {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(() => resolve(), { timeout: 2000 });
    } else {
      setTimeout(resolve, 1500);
    }
  });
}

/**
 * PostHog is fetched (as its own chunk) and initialised once, after the page is idle.
 * Every caller waits on the same promise, so nothing is captured before init.
 */
function getPostHog(): Promise<PostHog | null> {
  if (!POSTHOG_KEY) return Promise.resolve(null);
  posthogClient ??= whenIdle()
    .then(() => import("posthog-js"))
    .then(({ default: posthog }) => {
      posthog.init(POSTHOG_KEY, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
        person_profiles: "identified_only", // or 'always' to create profiles for anonymous users as well
        capture_pageview: false, // Disable automatic pageview capture, as we capture manually
      });
      return posthog;
    })
    .catch(() => {
      // Blocked or offline: let a later pageview try again.
      posthogClient = null;
      return null;
    });
  return posthogClient;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SuspendedPostHogPageView />
      {children}
    </>
  );
}

function PostHogPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  // Track pageviews. The page and time are taken now: the client may only be ready after a
  // later navigation, and would otherwise stamp the view with that page and moment.
  useEffect(() => {
    if (!pathname) return;
    const url = window.origin + pathname + (search ? `?${search}` : "");
    const viewedAt = new Date();
    void getPostHog().then((posthog) =>
      posthog?.capture("$pageview", { $current_url: url, $pathname: pathname }, { timestamp: viewedAt }),
    );
  }, [pathname, search]);

  return null;
}

// Wrap PostHogPageView in Suspense to avoid the useSearchParams usage above
// from de-opting the whole app into client-side rendering
// See: https://nextjs.org/docs/messages/deopted-into-client-rendering
function SuspendedPostHogPageView() {
  return (
    <Suspense fallback={null}>
      <PostHogPageView />
    </Suspense>
  );
}

/** Framer Motion follows the visitor's reduced-motion setting everywhere on the site. */
export function MotionPreferences({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
