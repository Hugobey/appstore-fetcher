import { useEffect, useState } from "react";
import { accessHref } from "../content";
import { Mark } from "./Mark";

const links = [
  ["#collection", "Collection"],
  ["#pricing", "Pricing"],
  ["#notes", "Notes"],
  ["#faq", "FAQ"],
] as const;

export function Header() {
  const [edge, setEdge] = useState(false);

  useEffect(() => {
    const onScroll = () => setEdge(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="site-header" data-edge={edge || undefined}>
      <a className="brand" href="#top">
        <Mark />
        <span>MobileGems</span>
      </a>
      <nav aria-label="Page">
        {links.map(([href, label]) => (
          <a key={href} href={href}>
            {label}
          </a>
        ))}
      </nav>
      <a className="header-access" href={accessHref}>
        Get access <span aria-hidden="true">→</span>
      </a>
    </header>
  );
}
