import { useEffect, useState, type MouseEvent } from "react";

export function usePath() {
  const [path, setPath] = useState(() => window.location.pathname);

  useEffect(() => {
    const sync = () => setPath(window.location.pathname);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  return path;
}

export function go(href: string) {
  const url = new URL(href, window.location.origin);
  if (url.origin !== window.location.origin) {
    window.location.assign(href);
    return;
  }
  const samePath = url.pathname === window.location.pathname;
  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next === current) {
    scrollToHash(url.hash);
    return;
  }
  window.history.pushState(null, "", next);
  window.dispatchEvent(new PopStateEvent("popstate"));
  if (samePath) scrollToHash(url.hash);
}

export function scrollToHash(hash: string) {
  if (!hash) {
    window.scrollTo(0, 0);
    return;
  }
  document.getElementById(hash.slice(1))?.scrollIntoView();
}

export function onSameOriginClick(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const href = event.currentTarget.getAttribute("href");
  if (!href || /^(mailto:|https?:|tel:)/.test(href)) return;
  event.preventDefault();
  go(href);
}
