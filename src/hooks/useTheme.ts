"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { applyTheme, readPreferredTheme, type Theme } from "@/lib/theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function getTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

/** Theme state shared by every toggle; all instances stay in sync through the <html> attribute. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light" as Theme);

  // React's dev-only Strict Mode remount resets <html> attributes; re-apply before paint. No-op in production.
  useLayoutEffect(() => {
    applyTheme(readPreferredTheme(), false);
  }, []);

  return {
    theme,
    toggleTheme: () => applyTheme(theme === "dark" ? "light" : "dark", true),
  };
}
