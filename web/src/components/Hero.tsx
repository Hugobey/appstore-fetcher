import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { CommandActions } from "./CopyCommand";
import { Diamond } from "./Diamond";

const farGems = [
  { t: "13%", l: "10%", s: "1.45rem", d: "2.6s", delay: "0s", turn: "9s" },
  { t: "8%", l: "23%", s: "0.78rem", d: "3.2s", delay: "0.4s", turn: "12s" },
  { t: "11%", l: "34%", s: "1.05rem", d: "2.8s", delay: "0.8s", turn: "8.5s" },
  { t: "9%", l: "74%", s: "1.85rem", d: "3s", delay: "0.2s", turn: "10s" },
  { t: "18%", l: "88%", s: "1.1rem", d: "2.5s", delay: "1s", turn: "7.6s" },
  { t: "27%", l: "5%", s: "0.72rem", d: "3.3s", delay: "0.55s", turn: "13s" },
  { t: "24%", l: "94%", s: "0.64rem", d: "2.9s", delay: "1.2s", turn: "9.4s" },
];

export function Hero() {
  const mediaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(pointer: fine)");
    if (reduce.matches || !fine.matches) return;

    const onMove = (event: PointerEvent) => {
      const box = media.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      media.style.setProperty("--mx", x.toFixed(3));
      media.style.setProperty("--my", y.toFixed(3));
    };

    media.addEventListener("pointermove", onMove);
    return () => media.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <section className="hero" id="top">
      <div className="hero-media" ref={mediaRef} aria-hidden="true">
        <img
          src="/desert.jpg"
          alt=""
          width={2200}
          height={1237}
          fetchPriority="high"
          decoding="async"
        />
        <div className="hero-shade" />
        <div className="far-field">
          {farGems.map((gem) => (
            <span
              key={gem.l + gem.t}
              className="far-gem"
              style={
                {
                  top: gem.t,
                  left: gem.l,
                  "--s": gem.s,
                  "--d": gem.d,
                  "--delay": gem.delay,
                  "--turn": gem.turn,
                } as CSSProperties
              }
            >
              <Diamond />
            </span>
          ))}
        </div>
      </div>
      <div className="hero-copy">
        <h1>
          <span>Finding new gems</span>
          <span>shouldn't feel this hard.</span>
        </h1>
        <p>There's a better way to find what's growing.</p>
        <CommandActions />
      </div>
    </section>
  );
}
