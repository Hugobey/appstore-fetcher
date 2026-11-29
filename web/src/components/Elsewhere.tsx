import { useEffect, useRef, type CSSProperties } from "react";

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

const checks = [
  { name: "Listing", note: "On the page", kind: "hit" },
  { name: "Homepage", note: "On the page", kind: "hit" },
  { name: "Contact", note: "On the page", kind: "hit" },
  { name: "Support", note: "On the page", kind: "hit" },
  { name: "example.com", note: "Dropped", kind: "miss" },
  { name: "no-reply", note: "Dropped", kind: "miss" },
  { name: "Set aside", note: "Left off", kind: "miss" },
] as const;

export function Elsewhere() {
  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const reveal = () => board.classList.add("is-in");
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
      { threshold: 0.28 },
    );
    io.observe(board);
    return () => io.disconnect();
  }, []);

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
            Verified means it is on the page now. The listing, the homepage, contact, and support are
            read again. A placeholder, a no-reply, and an address you've set aside fall away.
          </p>
        </div>
        <div className="fall-wrap">
          <ol className="fall">
            {checks.map((check, index) => (
              <li key={check.name} className={`is-${check.kind}`} style={at(index)}>
                <span className="fall-name">{check.name}</span>
                <span className="fall-note">{check.note}</span>
              </li>
            ))}
          </ol>
          <article className="fall-kept" style={at(checks.length)}>
            <p className="kicker">Kept</p>
            <p className="fall-result">On the page now.</p>
            <p className="fall-quiet">No address is invented. A missing one stays missing.</p>
          </article>
        </div>
      </section>
    </div>
  );
}
