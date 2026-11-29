import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Globe } from "./Globe";

const storefronts = ["United States", "United Kingdom", "Japan", "Germany", "Brazil", "India"];

export function World() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reveal = () => node.classList.add("is-in");
    if (document.documentElement.dataset.motion !== "on") {
      reveal();
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        reveal();
        io.disconnect();
      },
      { threshold: 0.3 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  return (
    <section className="world" id="world" ref={ref} aria-labelledby="world-title">
      <header className="world-head">
        <p className="kicker">The world</p>
        <h2 id="world-title">
          <span>Every day, new apps launch.</span>
          <span>They need you.</span>
        </h2>
        <p className="lede">
          The two stores keep filling. A rating, a range, a page with an address. The figures ease in
          from published counts. They are not a live feed, and they are not a MobileGems total.
        </p>
      </header>
      <div className="world-board">
        <article className="world-cell world-apps">
          <p>Apps listed on the two stores</p>
          <p className="world-figure">
            <Count to={5433958} />
          </p>
          <p className="world-note">2 Nov 2026. 42matters. App Store and Google Play, added together.</p>
        </article>
        <article className="world-cell world-money">
          <div>
            <p>What they made in 2025</p>
            <p className="world-figure world-figure-mid">
              <Count to={167} prefix="$" suffix="B" />
            </p>
            <p className="world-note">Consumer spend on the two stores. Sensor Tower. The chart is a picture.</p>
          </div>
          <svg className="world-chart" viewBox="0 0 320 110" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="world-spend" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8fd39a" stopOpacity="0.5" />
                <stop offset="70%" stopColor="#8fd39a" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#8fd39a" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              className="world-area"
              fill="url(#world-spend)"
              d="M0 92 C 48 90, 78 78, 118 70 S 190 52, 230 40 S 280 22, 320 14 V 110 H 0 Z"
            />
            <path className="world-line" d="M0 92 C 48 90, 78 78, 118 70 S 190 52, 230 40 S 280 22, 320 14" pathLength={100} />
          </svg>
          <div className="world-axis" aria-hidden="true">
            <span>Then</span>
            <span>Now</span>
          </div>
        </article>
        <article className="world-cell world-ios">
          <p>App Store</p>
          <p className="world-figure world-figure-small">
            <Count to={2758908} />
          </p>
        </article>
        <article className="world-cell world-play">
          <p>Google Play</p>
          <p className="world-figure world-figure-small">
            <Count to={2675050} />
          </p>
        </article>
        <article className="world-cell world-day">
          <p>New listings, a day</p>
          <p className="world-figure world-figure-small">
            <Count to={5200} prefix="~" />
          </p>
          <p className="world-note">A published pace. About 3,000 on iOS, about 2,200 on Android.</p>
        </article>
        <article className="world-cell world-map">
          <div className="globe-card">
            <Globe />
          </div>
          <div>
            <p>Storefronts a run can read</p>
            <ul className="world-places">
              {storefronts.map((place, index) => (
                <li key={place} style={{ "--i": index } as CSSProperties}>
                  {place}
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>
    </section>
  );
}

function prefersStill() {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.motion !== "on"
  );
}

function Count({ to, prefix = "", suffix = "" }: { to: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(() => (prefersStill() ? to : 0));

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (prefersStill()) {
      setValue(to);
      return;
    }
    let frame = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / 1500);
          const eased = 1 - (1 - p) ** 3;
          setValue(Math.round(to * eased));
          if (p < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        io.disconnect();
      },
      { threshold: 0.45 },
    );
    io.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, [to]);

  return (
    <span ref={ref}>
      {prefix}
      {value.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}
