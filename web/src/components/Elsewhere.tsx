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

const pageSteps = ["Listing", "Homepage", "Contact", "Support"];

const samples = [
  { address: "hello@example.com", note: "Placeholder", kind: "miss" },
  { address: "no-reply@studio.test", note: "No-reply", kind: "miss" },
  { address: "On the contact page", note: "Kept", kind: "hit" },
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

  useEffect(() => watchIn(boardRef.current), []);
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
          <div className="flow-lane" aria-hidden="true">
            <span className="flow-packet" />
            <span className="flow-arrow" />
            <span className="flow-arrow" />
            <span className="flow-arrow" />
          </div>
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
        <div className="verify" ref={verifyRef}>
          <ol className="verify-steps">
            {pageSteps.map((step, index) => (
              <li key={step} style={at(index)}>
                {step}
              </li>
            ))}
          </ol>
          <div className="verify-lane" aria-hidden="true">
            <span className="verify-packet" />
          </div>
          <ul className="verify-cards">
            {samples.map((sample, index) => (
              <li key={sample.address} className={`verify-card is-${sample.kind}`} style={at(index)}>
                <div>
                  <p className="verify-address">{sample.address}</p>
                  <p className="verify-note">{sample.note}</p>
                </div>
                <span className="verify-pips" aria-hidden="true">
                  {pageSteps.map((step, pip) => (
                    <i key={step} style={at(pip)} />
                  ))}
                </span>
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
