import { useEffect, useRef } from "react";
import { accessHref } from "../content";
import { Diamond } from "./Diamond";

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
        <Diamond className="hero-diamond" />
      </div>
      <div className="hero-copy">
        <h1>
          <span>Finding new gems</span>
          <span>shouldn't feel this hard.</span>
        </h1>
        <p>There's a better way to find what's growing.</p>
        <a className="cta" href={accessHref}>
          Get access <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}
