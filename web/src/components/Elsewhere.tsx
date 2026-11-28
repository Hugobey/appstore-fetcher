import type { CSSProperties } from "react";
import { gems } from "../content";
import { Diamond } from "./Diamond";
import { Rise } from "./Rise";

const notes = [
  "Quick idea for you",
  "Loved the post. Got a minute?",
  "Following up on my last note",
  "Circling back",
  "Any thoughts on this?",
  "Just bumping this up",
];

const laps = ["search", "again", "again", "again", "again", "again", "again", "again"];

const years = ["2018", "2019", "2019", "2020", "2020", "2021", "2021", "2022"];

export function Elsewhere() {
  const fresh = gems.slice(0, 4);

  return (
    <div id="elsewhere">
      <section className="else else-in">
        <h2>Still digging?</h2>
        <div className="feed-roll" aria-hidden="true">
          <div className="feed-track">
            {[0, 1].map((copy) => (
              <ul className="feed" key={copy}>
                {notes.map((note) => (
                  <li key={`${copy}-${note}`}>{note}</li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </section>

      <section className="else else-ai" aria-labelledby="circles-title">
        <h2 id="circles-title">Running in circles?</h2>
        <div className="orbit" aria-hidden="true">
          <div className="orbit-ring">
            {laps.map((word, index) => (
              <span key={index} style={{ "--i": index } as CSSProperties}>
                <b>{word}</b>
              </span>
            ))}
          </div>
          <p className="orbit-core">tokens</p>
        </div>
      </section>

      <section className="else else-db" aria-labelledby="stale-title">
        <h2 id="stale-title">Same old, same old.</h2>
        <div className="contrast">
          <div className="stale" aria-hidden="true">
            {years.map((year, index) => (
              <p key={`${year}-${index}`}>
                <span>{year}</span>
                <i />
                <i />
              </p>
            ))}
          </div>
          <div className="fresh-set">
            {fresh.map((gem) => (
              <article key={gem.id}>
                <img src={gem.icon} alt="" width={512} height={512} />
                <p>{gem.name}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bridge" aria-labelledby="fresher-title">
        <ul className="constellation" aria-hidden="true">
          {gems.map((gem) => (
            <li key={gem.id}>
              <img src={gem.icon} alt="" width={512} height={512} />
            </li>
          ))}
        </ul>
        <div className="bridge-rise">
          <Rise name="fresher" />
        </div>
        <Diamond className="bridge-diamond" />
        <h2 id="fresher-title">Something fresher?</h2>
      </section>
    </div>
  );
}
