import { accessHref } from "../content";

export function Pricing() {
  return (
    <section id="access" className="offer">
      <p className="kicker">Early access</p>
      <h2>Good finds shouldn't cost a fortune.</h2>
      <p className="price">
        <span>€29</span>
        <span>a month</span>
      </p>
      <p className="offer-cap">Up to 1,000 matching app records a month.</p>
      <p className="lede">A signal when the record has one. An estimate when it has one.</p>
      <a className="cta" href={accessHref}>
        Get access <span aria-hidden="true">→</span>
      </a>
    </section>
  );
}
