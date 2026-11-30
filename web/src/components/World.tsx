import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Globe } from "./Globe";

const storefronts = ["United States", "United Kingdom", "Japan", "Germany", "Brazil", "India"];
const iosBase = 2758908;
const playBase = 2675050;
const listedBase = iosBase + playBase;
const iosPace = 3000;
const playPace = 2200;

export function World() {
  const ref = useRef<HTMLElement>(null);
  const [paceOn, setPaceOn] = useState(false);
  const seconds = usePaceClock(paceOn);
  const iosExtra = Math.floor((seconds * iosPace) / 86400);
  const playExtra = Math.floor((seconds * playPace) / 86400);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const arm = () => {
      node.classList.add("is-in");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPaceOn(true);
    };
    if (document.documentElement.dataset.motion !== "on") {
      arm();
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        arm();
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
          The two stores keep filling. A rating, a range, a page with an address. The figures start from
          published counts and step forward at that pace. They are not a live feed, and they are not a
          MobileGems total.
        </p>
      </header>
      <div className="world-board">
        <article className="world-cell world-apps">
          <p>Apps listed on the two stores</p>
          <p className="world-figure">
            <Count base={listedBase} extra={iosExtra + playExtra} />
          </p>
          <PaceBar pace={iosPace + playPace} active={paceOn} wide />
          <p className="world-note">
            Started at 5,433,958 on 2 Nov 2026, 42matters. The three listing counts step at the published
            pace, about 5,200 a day. A picture, not a live feed.
          </p>
        </article>
        <article className="world-cell world-money">
          <div>
            <p>What they made in 2025</p>
            <p className="world-figure world-figure-mid">
              <Count base={167} prefix="$" suffix="B" />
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
            <Count base={iosBase} extra={iosExtra} />
          </p>
          <PaceBar pace={iosPace} active={paceOn} />
        </article>
        <article className="world-cell world-play">
          <p>Google Play</p>
          <p className="world-figure world-figure-small">
            <Count base={playBase} extra={playExtra} />
          </p>
          <PaceBar pace={playPace} active={paceOn} />
        </article>
        <article className="world-cell world-day">
          <p>New listings, a day</p>
          <p className="world-figure world-figure-small">
            <Count base={5200} prefix="~" />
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

function PaceBar({ pace, active, wide = false }: { pace: number; active: boolean; wide?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!active) return;
    const fill = ref.current;
    const track = fill?.parentElement;
    if (!fill || !track) return;
    let frame = 0;
    let running = false;
    const origin = performance.now();
    const tick = (now: number) => {
      frame = 0;
      if (!running) return;
      const frac = (((now - origin) / 1000) * pace) / 86400 % 1;
      fill.style.transform = `scaleX(${frac.toFixed(4)})`;
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (running) return;
      running = true;
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) start();
      else stop();
    });
    io.observe(track);
    return () => {
      stop();
      io.disconnect();
    };
  }, [active, pace]);

  if (!active) return null;
  return (
    <span className={wide ? "pace-bar is-wide" : "pace-bar"} aria-hidden="true">
      <span ref={ref} />
    </span>
  );
}

function prefersStill() {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.motion !== "on"
  );
}

function usePaceClock(active: boolean) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!active) return;
    const origin = performance.now();
    const id = window.setInterval(() => {
      setSeconds((performance.now() - origin) / 1000);
    }, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  return seconds;
}

function Count({
  base,
  extra = 0,
  prefix = "",
  suffix = "",
}: {
  base: number;
  extra?: number;
  prefix?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(() => (prefersStill() ? base : 0));
  const [settled, setSettled] = useState(() => prefersStill());
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (prefersStill()) {
      setSettled(true);
      setValue(base);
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
          setValue(Math.round(base * eased));
          if (p < 1) frame = requestAnimationFrame(tick);
          else setSettled(true);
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
  }, [base]);

  useEffect(() => {
    if (!settled || prefersStill()) return;
    setPulse(true);
    const id = window.setTimeout(() => setPulse(false), 420);
    return () => window.clearTimeout(id);
  }, [extra, settled]);

  const shown = settled ? base + extra : value;

  return (
    <span ref={ref} className={pulse ? "is-tick" : undefined}>
      {prefix}
      {shown.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}
