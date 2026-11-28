import { accessHref } from "../content";

const included = [
  "Up to 1,000 matching app records a month",
  "A signal, a range, and a score when the record has them",
  "An address only when it is on the page now",
  "New rows on the sheet you already keep",
];

const compare = [
  {
    group: "Where a run looks",
    rows: [
      ["App Store", "You search", "Each run"],
      ["Google Play", "You search", "Each run"],
      ["Developer site", "One tab at a time", "Read again"],
    ],
  },
  {
    group: "What a record carries",
    rows: [
      ["Signal", "—", "When one fits"],
      ["Estimated range", "—", "A range, or nothing"],
      ["Estimated downloads", "—", "Inferred from ratings"],
      ["Store rating", "The store", "The store"],
      ["Score", "—", "Out of 100"],
      ["Public address", "Whatever you saved", "On the page now, or left off"],
    ],
  },
  {
    group: "What stays off",
    rows: [
      ["Placeholders and no-reply", "Easy to keep", "Dropped"],
      ["Addresses you've set aside", "You remember", "Left off the send"],
      ["A missing number", "A guess", "Stays missing"],
    ],
  },
  {
    group: "The month",
    rows: [
      ["Records", "—", "Up to 1,000"],
      ["Sheet", "—", "New rows. Old rows stay."],
      ["Mail", "—", "Separate. It asks twice."],
    ],
  },
] as const;

export function Pricing() {
  return (
    <section id="pricing" className="pricing">
      <div className="pricing-top">
        <div>
          <p className="kicker">Pricing</p>
          <h2>Good finds shouldn't cost a fortune.</h2>
          <p className="lede">One plan. Early access is €29 a month.</p>
        </div>
        <article className="plan">
          <p className="kicker">Early access</p>
          <p className="price">
            <span>€29</span>
            <span>a month</span>
          </p>
          <ul>
            {included.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <a className="cta" href={accessHref}>
            Get access <span aria-hidden="true">→</span>
          </a>
        </article>
      </div>
      <div className="compare">
        <div className="compare-head">
          <span>Compare</span>
          <span>By hand</span>
          <span>MobileGems</span>
        </div>
        {compare.map((group) => (
          <div className="compare-group" key={group.group}>
            <h3>{group.group}</h3>
            {group.rows.map((row) => (
              <div className="compare-row" key={row[0]}>
                <span>{row[0]}</span>
                <span>{row[1]}</span>
                <span>{row[2]}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
