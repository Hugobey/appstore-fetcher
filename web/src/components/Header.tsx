import { useEffect, useState } from "react";
import { accessHref } from "../content";
import { onSameOriginClick, usePath } from "../route";
import { Mark } from "./Mark";

const links = [
  ["/#collection", "Collection"],
  ["/pricing", "Pricing"],
  ["/docs", "Docs"],
] as const;

export function Header() {
  const path = usePath();
  const [edge, setEdge] = useState(false);

  useEffect(() => {
    const onScroll = () => setEdge(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="site-header" data-edge={edge || undefined}>
      <a className="brand" href="/" onClick={onSameOriginClick}>
        <Mark />
        <span>MobileGems</span>
      </a>
      <nav aria-label="Page">
        {links.map(([href, label]) => {
          const current = href === "/pricing" ? path === "/pricing" : href === "/docs" ? path === "/docs" : undefined;
          return (
            <a key={href} href={href} aria-current={current ? "page" : undefined} onClick={onSameOriginClick}>
              {label}
            </a>
          );
        })}
      </nav>
      <a className="header-access" href={accessHref}>
        Get access <span aria-hidden="true">→</span>
      </a>
    </header>
  );
}
