import { Fragment, useEffect, useRef, useState } from "react";
import { gems, recorded, type Gem } from "../content";
import { listing } from "../listing";
import { Diamond } from "./Diamond";
import { Chevron, curveFor, Rise, SignalMark } from "./Rise";

type View = "cards" | "list";

export function Collection() {
  const stageRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>("cards");

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = window.matchMedia("(max-width: 860px)");
    const stacked = () => reduce.matches || narrow.matches;
    const syncMotion = () => {
      document.documentElement.dataset.motion = stacked() ? "off" : "on";
    };

    if (view === "list") {
      stage.style.height = "";
      syncMotion();
      reduce.addEventListener("change", syncMotion);
      narrow.addEventListener("change", syncMotion);
      return () => {
        reduce.removeEventListener("change", syncMotion);
        narrow.removeEventListener("change", syncMotion);
      };
    }

    const track = trackRef.current;
    if (!track) return;
    let frame = 0;

    const reveal = () => {
      stage.querySelectorAll(".gem").forEach((el) => el.classList.add("is-in"));
    };

    const measure = () => {
      syncMotion();
      if (stacked()) {
        stage.style.height = "";
        track.style.transform = "";
        reveal();
        return;
      }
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
  }, [view]);

  const choose = (next: View) => {
    if (next === view) return;
    const stage = stageRef.current;
    if (stage) {
      const top = stage.getBoundingClientRect().top;
      if (next === "list") stage.style.height = "";
      if (top < 80) window.scrollTo({ top: Math.max(0, window.scrollY + top), behavior: "auto" });
    }
    setView(next);
  };

  return (
    <section id="collection" className="collection" data-view={view} ref={stageRef}>
      <div className="collection-pin">
        <header className="collection-head">
          <p className="kicker">The collection</p>
          <h2>Worth a look.</h2>
          <p>
            {view === "cards"
              ? `Six from the top range of a run on ${recorded}.`
              : `Every app in the top range of a run on ${recorded}.`}
          </p>
          <div className="view-switch" role="group" aria-label="How to show the collection">
            <button type="button" aria-pressed={view === "cards"} onClick={() => choose("cards")}>
              Cards
            </button>
            <button type="button" aria-pressed={view === "list"} onClick={() => choose("list")}>
              List
            </button>
          </div>
        </header>
        {view === "cards" ? (
          <>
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
          </>
        ) : (
          <AppList />
        )}
      </div>
    </section>
  );
}

function AppList() {
  return (
    <div className="listing">
      <div className="listing-head" aria-hidden="true">
        <span>App</span>
        <span>Score</span>
        <span>Signal</span>
        <span>Estimated</span>
        <span>Rating</span>
        <span>Downloads</span>
      </div>
      <ul>
        {listing.map((app) => (
          <li key={app.id} className="listing-row">
            <div className="listing-app">
              <img src={app.icon} alt="" width={512} height={512} decoding="async" />
              <div>
                <strong>{app.name}</strong>
                <small>
                  {app.publisher} · {app.category}
                </small>
              </div>
            </div>
            <p className="listing-score">
              <span>{app.score}</span>
              <small>/100</small>
            </p>
            <div className="listing-meta">
              <p>
                <small>Signal</small>
                {app.signal || "—"}
              </p>
              <p>
                <small>Estimated</small>
                {app.mrr}
              </p>
              <p>
                <small>Rating</small>
                {app.rating}
              </p>
              <p>
                <small>Downloads</small>
                {app.downloads}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GemCard({ gem }: { gem: Gem }) {
  const rise = curveFor(gem.id);
  return (
    <article className={`gem gem-${gem.layout} gem-from-${gem.from}`}>
      <Icon gem={gem} />
      {gem.layout === "place" ? <p className="place-xl">{gem.storefront}</p> : null}
      {gem.layout === "signal" && gem.signal ? (
        <p className="signal-xl">
          <SignalMark />
          {gem.signal}
        </p>
      ) : null}
      {gem.layout === "score" ? <p className="score-xl">{gem.rating}</p> : null}
      <h3>{gem.name}</h3>
      <p className="gem-pub">{gem.publisher}</p>
      {(gem.layout === "feature" || gem.layout === "quiet") && gem.signal ? (
        <p className="signal-lg">
          <SignalMark />
          {gem.signal}
        </p>
      ) : null}
      {gem.layout === "split" ? <p className="quiet-gap">{gem.versionNote}</p> : null}
      <div className="rise-block">
        <div className="rise-figures">
          <p className="rise-figure">
            <Chevron />
            <span>
              <small>Estimated</small>
              {gem.mrr}
            </span>
          </p>
          <p className="rise-figure">
            <span>
              <small>Rating</small>
              {gem.rating}
            </span>
          </p>
          <p className="rise-figure rise-figure-wide">
            <span>
              <small>Estimated downloads</small>
              {gem.downloads}
            </span>
          </p>
        </div>
        {rise ? <Rise name={rise} /> : null}
      </div>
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
  return (
    <dl className="gem-facts">
      {factsFor(gem).map((fact) => (
        <div key={fact.label} className={fact.tone ? `fact-${fact.tone}` : undefined}>
          <dt>{fact.label}</dt>
          <dd>
            {fact.tone === "signal" ? <SignalMark /> : null}
            {fact.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

type Fact = { label: string; value: string; tone?: "signal" };

function factsFor(gem: Gem): Fact[] {
  const ratings = gem.versionNote ?? gem.ratings;
  const signal: Fact = { label: "Signal", value: gem.signal, tone: "signal" };
  if (gem.layout === "feature") {
    return [
      { label: "Category", value: gem.category },
      { label: "Storefront", value: gem.storefront },
      { label: "Updated", value: gem.updated },
      { label: "Ratings", value: ratings },
    ];
  }
  if (gem.layout === "quiet") {
    return [
      { label: "Category", value: gem.category },
      { label: "Storefront", value: gem.storefront },
      { label: "Updated", value: gem.updated },
      { label: "Ratings", value: ratings },
    ];
  }
  if (gem.layout === "place") {
    return [
      { label: "Category", value: gem.category },
      signal,
      { label: "Updated", value: gem.updated },
      { label: "Ratings", value: ratings },
    ];
  }
  if (gem.layout === "split") {
    return [
      { label: "Category", value: gem.category },
      { label: "Storefront", value: gem.storefront },
      signal,
      { label: "Updated", value: gem.updated },
    ];
  }
  const rows =
    gem.layout === "editorial"
      ? [
          { label: "Category", value: gem.category },
          signal,
          { label: "Storefront", value: gem.storefront },
          { label: "Ratings", value: ratings },
        ]
      : [
          { label: "Category", value: gem.category },
          { label: "Storefront", value: gem.storefront },
          { label: "Ratings", value: ratings },
          { label: "Updated", value: gem.updated },
        ];
  return rows.filter((fact) => fact.value);
}
