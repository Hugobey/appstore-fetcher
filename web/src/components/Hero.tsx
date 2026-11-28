import { accessHref } from "../content";
import { Stage } from "./Stage";

export function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero-copy">
        <h1>
          <span>You know what</span>
          <span>you're looking for.</span>
        </h1>
        <p className="hero-line">We know where to find it.</p>
        <p className="lede">
          A fresh collection of growing mobile apps and opportunities worth a closer look.
        </p>
        <div className="hero-actions">
          <a className="cta" href={accessHref}>
            Get access <span aria-hidden="true">→</span>
          </a>
          <a className="quiet" href="#collection">
            Take a look around
          </a>
        </div>
      </div>
      <Stage />
    </section>
  );
}
