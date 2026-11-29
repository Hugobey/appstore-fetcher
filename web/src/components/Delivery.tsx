import { useEffect, useRef } from "react";

const sheetRows = [
  ["Buffro", "$10k - $50k", "85"],
  ["Spendback", "$10k - $50k", "85"],
  ["Verbi", "$10k - $50k", "85"],
];

export function Delivery() {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const cards = [...root.querySelectorAll(".hand")];
    const reveal = () => cards.forEach((card) => card.classList.add("is-in"));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches || document.documentElement.dataset.motion !== "on") {
      reveal();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) entry.target.classList.add("is-in");
        }
      },
      { threshold: 0.28 },
    );
    cards.forEach((card) => io.observe(card));
    return () => io.disconnect();
  }, []);

  return (
    <section className="delivery" id="delivery" ref={rootRef} aria-labelledby="delivery-title">
      <header className="delivery-head">
        <p className="kicker">The handoff</p>
        <h2 id="delivery-title">Three ways it shows up.</h2>
        <p className="lede">
          A run is stored as JSON. The same run writes a CSV. When a sheet is connected, new rows join
          it. Old rows stay.
        </p>
      </header>
      <div className="delivery-grid">
        <article className="hand hand-json">
          <p className="kicker">JSON</p>
          <div className="hand-app">
            <img src="/icons/buffro.jpg" alt="" width={512} height={512} />
            <div>
              <h3>Buffro</h3>
              <p>Stored with the run.</p>
            </div>
          </div>
          <pre className="hand-code">{`{
  "name": "Buffro: Ranked Workout Tracker",
  "signal": "High-Velocity Indie",
  "range": "$10k - $50k MRR",
  "rating": "4.9",
  "score": 85
}`}</pre>
        </article>

        <article className="hand hand-csv">
          <p className="kicker">CSV</p>
          <div className="hand-app">
            <img src="/icons/spendback.jpg" alt="" width={512} height={512} />
            <div>
              <h3>A table</h3>
              <p>Written beside the run. A demo writes one too.</p>
            </div>
          </div>
          <div className="hand-table" role="table" aria-label="CSV preview">
            <div className="hand-tr hand-th" role="row">
              <span role="columnheader">Name</span>
              <span role="columnheader">Signal</span>
              <span role="columnheader">Rating</span>
            </div>
            <div className="hand-tr" role="row">
              <span role="cell">Buffro</span>
              <span role="cell">High-Velocity Indie</span>
              <span role="cell">4.9</span>
            </div>
            <div className="hand-tr" role="row">
              <span role="cell">Spendback</span>
              <span role="cell">High-Velocity Indie</span>
              <span role="cell">4.8</span>
            </div>
          </div>
        </article>

        <article className="hand hand-sheet">
          <p className="kicker">Sheet</p>
          <div className="hand-app">
            <img src="/icons/verbi.jpg" alt="" width={512} height={512} />
            <div>
              <h3>New rows</h3>
              <p>They join the sheet you already keep.</p>
            </div>
          </div>
          <div className="hand-grid" role="table" aria-label="Sheet preview">
            <div className="hand-tr hand-th" role="row">
              <span role="columnheader">Name</span>
              <span role="columnheader">Range</span>
              <span role="columnheader">Score</span>
            </div>
            {sheetRows.map((row, index) => (
              <div className={index === sheetRows.length - 1 ? "hand-tr hand-new" : "hand-tr"} role="row" key={row[0]}>
                <span role="cell">{row[0]}</span>
                <span role="cell">{row[1]}</span>
                <span role="cell">{row[2]}</span>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
