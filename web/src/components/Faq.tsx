import { faqs } from "../content";

export function Faq() {
  return (
    <section id="faq" className="faq">
      <p className="kicker">FAQ</p>
      <h2>A few answers.</h2>
      {faqs.map((item) => (
        <details key={item.q}>
          <summary>{item.q}</summary>
          <p>{item.a}</p>
        </details>
      ))}
    </section>
  );
}
