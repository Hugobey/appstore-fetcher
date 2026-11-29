import type { CSSProperties } from "react";

function at(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

const steps = [
  { name: "App Store", note: "Read", kind: "pass" },
  { name: "Google Play", note: "Read", kind: "pass" },
  { name: "Store lookup", note: "Fallback", kind: "pass" },
  { name: "Match", note: "Fits", kind: "pass" },
  { name: "Developer site", note: "Homepage", kind: "pass" },
  { name: "Contact page", note: "Read", kind: "pass" },
  { name: "Support page", note: "Read", kind: "pass" },
  { name: "Privacy page", note: "Read", kind: "pass" },
  { name: "Imprint", note: "Nothing there", kind: "miss" },
  { name: "Domain check", note: "Dropped", kind: "drop" },
  { name: "Placeholder", note: "Dropped", kind: "drop" },
  { name: "No-reply", note: "Dropped", kind: "drop" },
  { name: "Set aside", note: "Left off", kind: "drop" },
  { name: "Score", note: "Out of 100", kind: "pass" },
] as const;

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
  return (
    <div id="elsewhere">
      <section className="else else-sources" aria-labelledby="sources-title">
        <div>
          <p className="kicker">Sources</p>
          <h2 id="sources-title">Pulling from different places.</h2>
          <p className="lede">
            The stores, a lookup, then the developer's own site. Contact, support, privacy, imprint. A
            match, a score, and a few things that fall away. Each run walks them again.
          </p>
        </div>
        <div className="cascade-wrap">
          <ol className="cascade">
            {steps.map((step, index) => (
              <li key={step.name} className={`is-${step.kind}`} style={at(index)}>
                <span className="cascade-idx">{String(index + 1).padStart(2, "0")}</span>
                <span className="cascade-name">{step.name}</span>
                <span className="cascade-note">{step.note}</span>
              </li>
            ))}
          </ol>
          <article className="cascade-kept" style={at(steps.length)}>
            <p className="kicker">Kept</p>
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
