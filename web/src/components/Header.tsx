import { useEffect, useRef, useState } from "react";
import { onSameOriginClick, usePath } from "../route";
import { CopyCommand } from "./CopyCommand";
import { Mark } from "./Mark";

const links = [
  ["/#collection", "Collection"],
  ["/pricing", "Pricing"],
  ["/docs", "Docs"],
] as const;

export function Header() {
  const path = usePath();
  const ref = useRef<HTMLElement>(null);
  const [edge, setEdge] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const apply = () => {
      frame = 0;
      const y = window.scrollY;
      setEdge(y > 8);
      const focused = ref.current?.contains(document.activeElement) ?? false;
      if (focused || y < 32) setHidden(false);
      else if (y > last + 10 && y > 72) setHidden(true);
      else if (last - y > 10) setHidden(false);
      last = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    const show = () => setHidden(false);
    const el = ref.current;
    el?.addEventListener("focusin", show);
    return () => {
      window.removeEventListener("scroll", onScroll);
      el?.removeEventListener("focusin", show);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header className="site-header" ref={ref} data-edge={edge || undefined} data-hidden={hidden || undefined}>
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
      <CopyCommand compact />
    </header>
  );
}
