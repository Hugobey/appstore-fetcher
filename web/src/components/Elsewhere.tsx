import { useEffect, useRef, useState, type CSSProperties } from "react";

function at(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

const flow = [
  {
    key: "find",
    title: "Find",
    items: [
      ["App Store", "Listing"],
      ["Google Play", "Listing"],
      ["Store lookup", "Fallback"],
    ],
  },
  {
    key: "crawl",
    title: "Crawl",
    items: [
      ["Industries", "In the run"],
      ["Homepage", "Read"],
      ["Contact", "Read"],
      ["Support", "Read"],
      ["Privacy", "Read"],
    ],
  },
  {
    key: "weigh",
    title: "Weigh",
    items: [
      ["Rating", "The store"],
      ["Range", "Estimated"],
      ["Score", "Out of 100"],
    ],
  },
] as const;

const filtered = ["Placeholder", "No-reply", "Set aside", "Nothing there"];

const gates = ["On the page", "Not a placeholder", "Not a no-reply", "Kept"] as const;

const samples = [
  {
    address: "hello@example.com",
    note: "Placeholder",
    kind: "miss",
    marks: ["miss", "miss", "hit", "miss"],
  },
  {
    address: "no-reply@studio.test",
    note: "No-reply",
    kind: "miss",
    marks: ["hit", "miss", "miss", "miss"],
  },
  {
    address: "On the contact page",
    note: "Kept",
    kind: "hit",
    marks: ["hit", "hit", "hit", "hit"],
  },
] as const;

function watchIn(node: HTMLElement | null) {
  if (!node) return () => {};
  const reveal = () => node.classList.add("is-in");
  if (document.documentElement.dataset.motion !== "on") {
    reveal();
    return () => {};
  }
  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      reveal();
      io.disconnect();
    },
    { threshold: 0.28 },
  );
  io.observe(node);
  return () => io.disconnect();
}

export function Elsewhere() {
  const boardRef = useRef<HTMLDivElement>(null);
  const verifyRef = useRef<HTMLDivElement>(null);
  const [flowLive, setFlowLive] = useState(false);

  useEffect(() => {
    const node = boardRef.current;
    if (!node) return;
    const arm = () => {
      node.classList.add("is-in");
      if (document.documentElement.dataset.motion === "on") setFlowLive(true);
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
      { threshold: 0.28 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);
  useEffect(() => watchIn(verifyRef.current), []);

  return (
    <div id="elsewhere">
      <section className="else else-sources" aria-labelledby="sources-title">
        <div>
          <p className="kicker">Sources</p>
          <h2 id="sources-title">Pulling from different places.</h2>
          <p className="lede">
            Find the listing. Crawl the pages. Weigh the rating and the range. Keep an address only when
            it is on the page. What should not be kept falls away.
          </p>
        </div>
        <div className="flow-board" ref={boardRef}>
          <FlowRibbon live={flowLive} />
          {flow.map((column, index) => (
            <article key={column.key} className={`flow-col flow-${column.key}`} style={at(index)}>
              <p className="kicker">{column.title}</p>
              <ul>
                {column.items.map(([name, note]) => (
                  <li key={name}>
                    <span>{name}</span>
                    <small>{note}</small>
                  </li>
                ))}
              </ul>
            </article>
          ))}
          <div className="flow-filter" style={at(flow.length)}>
            <p className="kicker">Filtered</p>
            <ul>
              {filtered.map((item, index) => (
                <li key={item} style={at(index)}>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <article className="flow-col flow-keep" style={at(flow.length + 1)}>
            <p className="kicker">Keep</p>
            <p>
              <small>Address</small>
              On the page now
            </p>
            <p>
              <small>Signal</small>
              High-Velocity Indie
            </p>
            <p>
              <small>Estimated</small>
              $10k - $50k MRR
            </p>
            <p className="source-score">
              <small>Score</small>
              85<span>/100</span>
            </p>
          </article>
        </div>
      </section>

      <section className="else else-verified" aria-labelledby="verified-title">
        <div>
          <p className="kicker">Addresses</p>
          <h2 id="verified-title">Every email. Verified.</h2>
          <p className="lede">
            Verified means it is on the page now. Each line is marked for the page, a placeholder, and a
            no-reply. Clay is a miss. Green is a keep. No inbox is opened.
          </p>
        </div>
        <div className="verify" ref={verifyRef}>
          <ul className="verify-cards">
            {samples.map((sample, row) => (
              <li key={sample.address} className={`verify-card is-${sample.kind}`} style={at(row)}>
                <div className="verify-main">
                  <p className="verify-address">{sample.address}</p>
                  <p className="verify-note">{sample.note}</p>
                </div>
                <ul className="verify-gates">
                  {gates.map((gate, index) => (
                    <li key={gate} style={{ "--i": index, "--row": row } as CSSProperties}>
                      <Mark kind={sample.marks[index]} />
                      <span>{gate}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <p className="verify-result">
            On the page now
            <small>No address is invented. A missing one stays missing.</small>
          </p>
        </div>
      </section>
    </div>
  );
}

function Mark({ kind }: { kind: "hit" | "miss" }) {
  return (
    <svg className={`mark mark-${kind}`} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" pathLength={1} />
      {kind === "hit" ? (
        <path d="M4.7 8.15 7 10.35 11.35 5.7" pathLength={1} />
      ) : (
        <path d="M5.5 5.5 10.5 10.5 M10.5 5.5 5.5 10.5" pathLength={1} />
      )}
    </svg>
  );
}

type FlowBox = { l: number; r: number; t: number; b: number };
type FlowPaths = { ice: string; rise: string; drop: string };

function wave(points: [number, number][]) {
  const [first, ...rest] = points;
  let d = `M ${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  let prev = first;
  for (const next of rest) {
    const mid = (prev[0] + next[0]) / 2;
    d += ` C ${mid.toFixed(1)} ${prev[1].toFixed(1)}, ${mid.toFixed(1)} ${next[1].toFixed(1)}, ${next[0].toFixed(1)} ${next[1].toFixed(1)}`;
    prev = next;
  }
  return d;
}

function FlowRibbon({ live }: { live: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [paths, setPaths] = useState<FlowPaths | null>(null);

  useEffect(() => {
    const svg = ref.current;
    const board = svg?.parentElement;
    if (!svg || !board) return;

    const measure = () => {
      const box = (selector: string): FlowBox | null => {
        const el = board.querySelector(selector);
        if (!(el instanceof HTMLElement)) return null;
        return {
          l: el.offsetLeft,
          r: el.offsetLeft + el.offsetWidth,
          t: el.offsetTop,
          b: el.offsetTop + el.offsetHeight,
        };
      };
      const find = box(".flow-find");
      const crawl = box(".flow-crawl");
      const weigh = box(".flow-weigh");
      const keep = box(".flow-keep");
      const filter = box(".flow-filter");
      const width = board.clientWidth;
      const height = board.clientHeight;
      svg.setAttribute("viewBox", `0 0 ${Math.max(1, width)} ${Math.max(1, height)}`);
      if (!find || !crawl || !weigh || !keep || !filter || crawl.t > find.b - 8) {
        setPaths(null);
        return;
      }
      const top = Math.min(find.t, crawl.t, weigh.t, keep.t);
      if (top < 36) {
        setPaths(null);
        return;
      }
      const yHigh = 16;
      const yTouch = top - 3;
      const mid = (a: number, b: number) => (a + b) / 2;
      const gutter = mid(crawl.r, weigh.l);
      const handoff = mid(weigh.r, keep.l);
      const ice = wave([
        [find.l + 12, yHigh],
        [mid(find.l, find.r), yTouch],
        [mid(find.r, crawl.l), yHigh],
        [mid(crawl.l, crawl.r), yTouch],
        [gutter, yHigh],
        [mid(weigh.l, weigh.r), yTouch],
        [handoff, yHigh],
      ]);
      const rise = wave([
        [handoff, yHigh],
        [mid(keep.l, keep.r), yTouch],
        [keep.r - 14, yHigh],
      ]);
      const room = (weigh.l - crawl.r) / 2;
      const bow = Math.min(4, Math.max(0, room - 8));
      const y0 = yHigh;
      const y1 = filter.t - 1;
      const drop = `M ${gutter.toFixed(1)} ${y0.toFixed(1)} C ${(gutter + bow).toFixed(1)} ${(y0 + (y1 - y0) * 0.38).toFixed(1)}, ${(gutter - bow).toFixed(1)} ${(y0 + (y1 - y0) * 0.74).toFixed(1)}, ${gutter.toFixed(1)} ${y1.toFixed(1)}`;
      setPaths((prev) => (prev && prev.ice === ice && prev.rise === rise && prev.drop === drop ? prev : { ice, rise, drop }));
    };

    const observer = new ResizeObserver(measure);
    observer.observe(board);
    measure();
    return () => observer.disconnect();
  }, []);

  return (
    <svg ref={ref} className="flow-ribbon" aria-hidden="true">
      {paths && (
        <>
          <Ribbon d={paths.ice} tone="ice" live={live} delay="0s" dur="3.6s" depart={1200} />
          <Ribbon d={paths.drop} tone="burn" live={live} delay="0.28s" dur="2.4s" depart={1350} />
          <Ribbon d={paths.rise} tone="rise" live={live} delay="0.48s" dur="1.9s" depart={1550} />
        </>
      )}
    </svg>
  );
}

function Ribbon({
  d,
  tone,
  live,
  delay,
  dur,
  depart,
}: {
  d: string;
  tone: "ice" | "rise" | "burn";
  live: boolean;
  delay: string;
  dur: string;
  depart: number;
}) {
  const ink = tone === "burn" ? "#e7a08a" : tone === "rise" ? "#8fd39a" : "#9bb8c9";
  const outer = tone === "burn" ? 11 : 15;
  const body = tone === "burn" ? 5 : 6.5;
  return (
    <g style={{ "--draw": delay } as CSSProperties}>
      <path className="ribbon-stroke" d={d} fill="none" stroke={ink} strokeOpacity={0.16} strokeWidth={outer} strokeLinecap="round" pathLength={1} />
      <path className="ribbon-stroke" d={d} fill="none" stroke={ink} strokeOpacity={0.55} strokeWidth={body} strokeLinecap="round" pathLength={1} />
      <path className="ribbon-stroke" d={d} fill="none" stroke={ink} strokeOpacity={0.95} strokeWidth={1.6} strokeLinecap="round" pathLength={1} />
      {live && (
        <>
          <Comet d={d} r={tone === "burn" ? 3.6 : 4.2} fill={ink} depart={depart} dur={dur} />
          <Comet d={d} r={2.4} fill={ink} opacity={0.45} depart={depart + Number.parseFloat(dur) * 500} dur={dur} />
        </>
      )}
    </g>
  );
}

function Comet({
  d,
  r,
  fill,
  opacity = 1,
  depart,
  dur,
}: {
  d: string;
  r: number;
  fill: string;
  opacity?: number;
  depart: number;
  dur: string;
}) {
  const ref = useRef<SVGAnimateMotionElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const id = window.setTimeout(() => node.beginElement(), depart);
    return () => window.clearTimeout(id);
  }, [depart, d, dur]);

  return (
    <circle r={r} fill={fill} opacity={opacity}>
      <animateMotion ref={ref} dur={dur} begin="indefinite" repeatCount="indefinite" path={d} />
    </circle>
  );
}
