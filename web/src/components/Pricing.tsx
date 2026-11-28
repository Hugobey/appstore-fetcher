import { accessHref } from "../content";

const included = [
  "Up to 1,000 matching app records a month",
  "A signal when the record has one",
  "An estimated range when the record has one",
  "An estimated download figure, inferred from ratings",
  "The store rating",
  "New rows on the sheet you already keep",
];

export function Pricing() {
  return (
    <section id="pricing" className="pricing">
      <div>
        <p className="kicker">Pricing</p>
        <h2>Good finds shouldn't cost a fortune.</h2>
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
    </section>
  );
}
