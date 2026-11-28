import { useEffect, useRef } from "react";
import { gems, type Gem } from "../content";
import { Spark } from "./Spark";

export function Collection() {
  const stageRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = window.matchMedia("(max-width: 860px)");
    let frame = 0;

    const stacked = () => reduce.matches || narrow.matches;

    const reveal = () => {
      stage.querySelectorAll(".gem").forEach((el) => el.classList.add("is-in"));
    };

    const measure = () => {
      if (stacked()) {
        document.documentElement.dataset.motion = "off";
        stage.style.height = "";
        track.style.transform = "";
        reveal();
        return;
      }
      document.documentElement.dataset.motion = "on";
      const travel = Math.max(0, track.scrollWidth - window.innerWidth);
      stage.style.height = `${window.innerHeight + travel}px`;
    };

    const paint = () => {
      frame = 0;
      if (stacked()) return;
      const total = stage.offsetHeight - window.innerHeight;
      const p =
        total > 0 ? Math.min(1, Math.max(0, -stage.getBoundingClientRect().top / total)) : 0;
      const travel = Math.max(0, track.scrollWidth - window.innerWidth);
      track.style.transform = `translate3d(${(-p * travel).toFixed(2)}px,0,0)`;
      stage.style.setProperty("--p", p.toFixed(4));
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    const io = new IntersectionObserver(
      (entries) => {
        if (stacked()) return;
        for (const entry of entries) {
          if (entry.isIntersecting) entry.target.classList.add("is-in");
        }
      },
      { threshold: 0.4 },
    );
    stage.querySelectorAll(".gem").forEach((el) => io.observe(el));

    const onChange = () => {
      measure();
      paint();
    };
    onChange();
    const ro = new ResizeObserver(onChange);
    ro.observe(track);
    window.addEventListener("scroll", onScroll, { passive: true });
    reduce.addEventListener("change", onChange);
    narrow.addEventListener("change", onChange);
    void document.fonts?.ready.then(onChange);

    return () => {
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      reduce.removeEventListener("change", onChange);
      narrow.removeEventListener("change", onChange);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section id="collection" className="collection" ref={stageRef}>
      <div className="collection-pin">
        <header className="collection-head">
          <p className="kicker">The collection</p>
          <h2>Worth a closer look.</h2>
          <p>
            Five shapes a find can take. Every name, figure, and drawing here is a sample, not a
            live drop. Storefront is the country a search uses. A missing number stays missing.
          </p>
        </header>
        <div className="collection-viewport">
          <div className="collection-track" ref={trackRef}>
            {gems.map((gem, index) => (
              <GemCard key={gem.id} gem={gem} index={index} />
            ))}
          </div>
        </div>
        <div className="collection-progress" aria-hidden="true">
          <span />
        </div>
      </div>
    </section>
  );
}

function GemCard({ gem, index }: { gem: Gem; index: number }) {
  const number = String(index + 1).padStart(2, "0");
  return (
    <article className={`gem gem-${gem.layout}`}>
      <header className="gem-top">
        <span className="gem-index">{number}</span>
        <span className="gem-sample">Sample</span>
      </header>
      {gem.layout === "paywall" ? <Paywall gem={gem} /> : null}
      {gem.layout === "giant" ? <Giant gem={gem} /> : null}
      {gem.layout === "quiet" ? <Quiet gem={gem} /> : null}
      {gem.layout === "portrait" || gem.layout === "wide" ? <Dossier gem={gem} /> : null}
    </article>
  );
}

function Dossier({ gem }: { gem: Gem }) {
  return (
    <>
      <p className="gem-letter" aria-hidden="true">
        {gem.letter}
      </p>
      <h3>{gem.name}</h3>
      <p className="gem-cat">
        {gem.category} · {gem.platform}
      </p>
      <Spark values={gem.draw} />
      <p className="gem-note">A drawing of the sample. Not a measured curve.</p>
      <dl className="gem-facts">
        <Fact label="Estimated MRR" value={gem.mrr} />
        <Fact label="Ratings, 30 days" value={gem.recent} />
        <Fact label="Storefront" value={gem.storefront} />
        <Fact label="Signal" value={gem.signal} />
      </dl>
    </>
  );
}

function Paywall({ gem }: { gem: Gem }) {
  return (
    <>
      <h3 className="signal-xl">{gem.signal}</h3>
      <p className="gem-cat">
        {gem.name} · {gem.category}
      </p>
      <Spark values={gem.draw} />
      <p className="gem-note">A drawing of the sample. Not a measured curve.</p>
      <dl className="gem-facts">
        <Fact label="Estimated MRR" value={gem.mrr} />
        <Fact label="Storefront" value={gem.storefront} />
        <Fact label="Updated" value={gem.updated} />
        <Fact label="Reach" value={gem.reach} />
      </dl>
    </>
  );
}

function Giant({ gem }: { gem: Gem }) {
  return (
    <>
      <h3>{gem.name}</h3>
      <p className="signal-lg">{gem.signal}</p>
      <div className="timeline">
        <span>{gem.age}</span>
        <i />
        <span>{gem.updated}</span>
      </div>
      <p className="gem-note">
        An older {gem.platform} app in the sample, quiet for a long time, then touched again. No
        paywall in the record.
      </p>
      <dl className="gem-facts">
        <Fact label="Estimated MRR" value={gem.mrr} />
        <Fact label="Ratings" value={gem.ratings} />
        <Fact label="Storefront" value={gem.storefront} />
        <Fact label="Reach" value={gem.reach} />
      </dl>
    </>
  );
}

function Quiet({ gem }: { gem: Gem }) {
  return (
    <>
      <h3>{gem.name}</h3>
      <p className="gem-cat">
        {gem.category} · {gem.platform} · {gem.signal}
      </p>
      <p className="quiet-gap">{gem.reach}</p>
      <p className="gem-note">The sample leaves the gap empty. A real run does not invent an address.</p>
      <dl className="gem-facts">
        <Fact label="Estimated MRR" value={gem.mrr} />
        <Fact label="Age" value={gem.age} />
        <Fact label="Storefront" value={gem.storefront} />
        <Fact label="Updated" value={gem.updated} />
      </dl>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
