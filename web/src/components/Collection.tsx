import { Fragment, useEffect, useRef } from "react";
import { gems, recorded, type Gem } from "../content";
import { Diamond } from "./Diamond";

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
      const p = total > 0 ? Math.min(1, Math.max(0, -stage.getBoundingClientRect().top / total)) : 0;
      const travel = Math.max(0, track.scrollWidth - window.innerWidth);
      track.style.transform = `translate3d(${(-p * travel).toFixed(2)}px,0,0)`;
      stage.style.setProperty("--p", p.toFixed(4));
      track.querySelectorAll<HTMLElement>(".gem").forEach((card) => {
        const box = card.getBoundingClientRect();
        const mid = box.left + box.width / 2 - window.innerWidth / 2;
        const shift = Math.max(-10, Math.min(10, mid / 70));
        card.style.setProperty("--shift", shift.toFixed(2));
      });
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
      { threshold: 0.35 },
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
          <h2>Worth a look.</h2>
          <p>Six from a run on {recorded}.</p>
        </header>
        <div className="collection-viewport">
          <div className="collection-track" ref={trackRef}>
            {gems.map((gem, index) => (
              <Fragment key={gem.id}>
                {index === 2 || index === 4 ? <Diamond className="gem-float" /> : null}
                <GemCard gem={gem} />
              </Fragment>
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

function GemCard({ gem }: { gem: Gem }) {
  return (
    <article className={`gem gem-${gem.layout} gem-from-${gem.from}`}>
      <Icon gem={gem} />
      {gem.layout === "place" ? <p className="place-xl">{gem.storefront}</p> : null}
      {gem.layout === "signal" ? <p className="signal-xl">{gem.signal}</p> : null}
      <h3>{gem.name}</h3>
      <p className="gem-pub">{gem.publisher}</p>
      {gem.layout === "feature" || gem.layout === "quiet" ? (
        <p className="signal-lg">{gem.signal}</p>
      ) : null}
      {gem.layout === "split" ? <p className="quiet-gap">{gem.versionNote}</p> : null}
      <Facts gem={gem} />
    </article>
  );
}

function Icon({ gem }: { gem: Gem }) {
  const large = gem.layout === "feature" || gem.layout === "split";
  return (
    <img
      className={large ? "gem-icon gem-icon-lg" : "gem-icon"}
      src={gem.icon}
      alt=""
      width={512}
      height={512}
      decoding="async"
    />
  );
}

function Facts({ gem }: { gem: Gem }) {
  const items = factsFor(gem);
  return (
    <dl className="gem-facts">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function factsFor(gem: Gem): [string, string][] {
  if (gem.layout === "feature") {
    return [
      ["Category", gem.category],
      ["Storefront", gem.storefront],
      ["Estimated", gem.mrr],
      ["Ratings", gem.versionNote ?? gem.ratings],
    ];
  }
  if (gem.layout === "quiet") {
    return [
      ["Category", gem.category],
      ["Storefront", gem.storefront],
      ["Updated", gem.updated],
      ["Ratings", gem.versionNote ?? gem.ratings],
    ];
  }
  if (gem.layout === "place") {
    return [
      ["Category", gem.category],
      ["Signal", gem.signal],
      ["Estimated", gem.mrr],
      ["Ratings", gem.versionNote ?? gem.ratings],
    ];
  }
  if (gem.layout === "split") {
    return [
      ["Category", gem.category],
      ["Storefront", gem.storefront],
      ["Estimated", gem.mrr],
      ["Signal", gem.signal],
    ];
  }
  if (gem.layout === "editorial") {
    return [
      ["Category", gem.category],
      ["Signal", gem.signal],
      ["Estimated", gem.mrr],
      ["Ratings", gem.versionNote ?? gem.ratings],
    ];
  }
  return [
    ["Category", gem.category],
    ["Storefront", gem.storefront],
    ["Estimated", gem.mrr],
    ["Ratings", gem.ratings],
    ["Updated", gem.updated],
  ];
}
