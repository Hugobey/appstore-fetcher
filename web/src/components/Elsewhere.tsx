import { gems } from "../content";
import { Diamond } from "./Diamond";

const notes = [
  "Quick idea for you",
  "Loved the post. Got a minute?",
  "Following up on my last note",
  "Circling back",
  "Any thoughts on this?",
  "Just bumping this up",
];

export function Elsewhere() {
  const fresh = gems.find((gem) => gem.id === "stitch") ?? gems[0];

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

      <section className="else else-ai">
        <div className="burn" aria-hidden="true">
          {Array.from({ length: 28 }, (_, index) => (
            <i key={index} style={{ animationDelay: `${(index % 7) * 0.18}s` }} />
          ))}
        </div>
        <h2>Running in circles?</h2>
      </section>

      <section className="else else-db">
        <div className="stale" aria-hidden="true">
          {Array.from({ length: 9 }, (_, index) => (
            <span key={index} />
          ))}
        </div>
        <article className="fresh-find">
          <img src={fresh.icon} alt="" width={512} height={512} />
          <div>
            <p>{fresh.name}</p>
            <p>
              {fresh.category} · {fresh.storefront}
            </p>
          </div>
        </article>
        <h2>Same old, same old.</h2>
      </section>

      <section className="bridge">
        <Diamond className="bridge-diamond" />
        <h2>Something fresher?</h2>
      </section>
    </div>
  );
}
