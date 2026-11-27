import { useEffect, useState } from "react";
import { accessHref } from "../content";
import { Mark } from "./Mark";

const links = [
  ["#tap", "The tap"],
  ["#desks", "Desks"],
  ["#lead", "A lead"],
] as const;

export function Header() {
  const [edge, setEdge] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setEdge(y > 8);
      setHidden(y > last && y > 72);
      last = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className="site-header"
      data-edge={edge || undefined}
      data-hidden={hidden || undefined}
    >
      <div className="mx-auto grid max-w-page grid-cols-[1fr_auto] items-center gap-4 px-5 py-4 md:grid-cols-[1fr_auto_1fr] md:px-8">
        <a href="#top" className="flex min-w-0 items-center gap-2.5 text-ink">
          <Mark />
          <span className="display text-[1.2rem] md:text-[1.35rem]">Appscout</span>
        </a>
        <nav className="hidden items-center gap-7 text-sm text-stone md:flex" aria-label="Page">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
        <a href={accessHref} className="justify-self-end text-sm text-ink">
          <span className="sm:hidden">Access</span>
          <span className="hidden sm:inline">Request access</span>
          <span className="text-goldink"> →</span>
        </a>
      </div>
    </header>
  );
}
