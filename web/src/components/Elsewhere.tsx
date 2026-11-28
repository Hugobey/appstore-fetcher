import { useEffect, useRef, useState } from "react";
import { Mark } from "./Mark";

const tired = ["Aperture", "Northwind", "Parcel", "Halcyon"];

export function Elsewhere() {
  return (
    <div id="elsewhere">
      <section className="else else-in">
        <div>
          <p className="kicker">01</p>
          <h2>Your prospects aren't on LinkedIn to hear from you.</h2>
          <p className="lede">
            They're mid-scroll. Your note is one more interruption, written like every other note.
          </p>
        </div>
        <ul className="feed" aria-hidden="true">
          <li>Quick idea for you</li>
          <li>Loved the post. Got a minute?</li>
          <li>Following up on my last note</li>
        </ul>
      </section>

      <section className="else else-ai">
        <TokenMeter />
        <div>
          <p className="kicker">02</p>
          <h2>How many tokens did that research cost you?</h2>
          <p className="lede">
            You wait. You check. Half of it doesn't hold. The bill still does.
          </p>
        </div>
      </section>

      <section className="else else-db">
        <div className="name-field" aria-hidden="true">
          {Array.from({ length: 10 }, (_, index) => (
            <p key={index}>{tired.join("  ·  ")}</p>
          ))}
        </div>
        <div className="else-db-copy">
          <p className="kicker">03</p>
          <h2>Same database. Same old names.</h2>
          <p className="lede">Static rows. Recycled opportunities. Everyone in the room already has the list.</p>
          <p className="gem-note">A picture of a tired list. Not our collection.</p>
        </div>
      </section>

      <section className="bridge">
        <Mark />
        <h2>Maybe it's time to dig somewhere else.</h2>
      </section>
    </div>
  );
}

function TokenMeter() {
  const ref = useRef<HTMLElement>(null);
  const [count, setCount] = useState(0);
  const target = 184392;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    const run = () => {
      if (reduce.matches) {
        setCount(target);
        return;
      }
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / 1700);
        const eased = 1 - (1 - t) ** 3;
        setCount(Math.round(target * eased));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        run();
        io.disconnect();
      },
      { threshold: 0.45 },
    );
    io.observe(node);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <figure className="meter" ref={ref}>
      <p className="meter-count">{count.toLocaleString("en-US")}</p>
      <figcaption>Fictional token count. Not a bill.</figcaption>
    </figure>
  );
}
