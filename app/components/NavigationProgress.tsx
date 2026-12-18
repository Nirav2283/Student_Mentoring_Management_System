"use client";

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { endRequest, startRequest } from "@/app/store/Loadingstore";

function RouteChangeListener({ onRouteChange }: { onRouteChange: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() ?? "";

  useEffect(() => {
    onRouteChange();
  }, [pathname, searchKey, onRouteChange]);

  return null;
}

const NavProgressCtx = createContext<{
  navigate: (href: string) => void;
  startNavigation: () => void;
}>({
  navigate: () => { },
  startNavigation: () => { },
});

export function useNavProgress() {
  return useContext(NavProgressCtx);
}

export function NavigationProgressProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pendingRef = useRef(false);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopNavigation = useCallback(() => {
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (!pendingRef.current) return;
    pendingRef.current = false;
    endRequest();
  }, []);

  const startNavigation = useCallback(() => {
    if (pendingRef.current) return;

    pendingRef.current = true;
    startRequest();

    // Prevent stuck overlay if a navigation is cancelled or redirects to the same URL
    safetyTimerRef.current = setTimeout(() => {
      stopNavigation();
    }, 10_000);
  }, [stopNavigation]);

  const navigate = useCallback(
    (href: string) => {
      const target = new URL(href, window.location.origin);
      const current = new URL(window.location.href);
      if (target.pathname === current.pathname && target.search === current.search) {
        return;
      }
      if (current.pathname === "/" || target.pathname === "/") {
        router.push(href);
        return;
      }
      startNavigation();
      router.push(href);
    },
    [router, startNavigation]
  );

  useEffect(() => {
    const handleLinkClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      ) {
        return;
      }

      const link = event.target.closest("a[href]");
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.hasAttribute("download") ||
        (link.target && link.target !== "_self")
      ) {
        return;
      }

      const destination = new URL(link.href, window.location.href);
      if (window.location.pathname === "/" || destination.pathname === "/") {
        return;
      }
      const isSameOrigin = destination.origin === window.location.origin;
      const isDifferentRoute =
        destination.pathname !== window.location.pathname ||
        destination.search !== window.location.search;

      if (isSameOrigin && isDifferentRoute) {
        startNavigation();
      }
    };

    const handlePopState = () => {
      if (window.location.pathname === "/") {
        stopNavigation();
        return;
      }
      startNavigation();
    };

    document.addEventListener("click", handleLinkClick, { capture: true });
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleLinkClick, { capture: true });
      window.removeEventListener("popstate", handlePopState);
    };
  }, [startNavigation]);

  return (
    <NavProgressCtx.Provider value={{ navigate, startNavigation }}>
      <Suspense fallback={null}>
        <RouteChangeListener onRouteChange={stopNavigation} />
      </Suspense>
      {children}
    </NavProgressCtx.Provider>
  );
}
