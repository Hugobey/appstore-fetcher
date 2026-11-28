import { ClaudeMark } from "./ClaudeMark";
import { Rise } from "./Rise";

const notes = [
  "Quick idea for you",
  "Loved the post. Got a minute?",
  "Following up on my last note",
  "Circling back",
  "Any thoughts on this?",
  "Just bumping this up",
];

const agents = ["Search", "Draft", "Follow up"];

export function Elsewhere() {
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

      <section className="else else-tokens" aria-labelledby="tokens-title">
        <div>
          <p className="kicker">Claude</p>
          <h2 id="tokens-title">Running out of tokens?</h2>
          <p className="lede">Claude, a handful of agents, and a budget that only climbs.</p>
        </div>
        <div className="token-board" aria-hidden="true">
          <div className="token-head">
            <ClaudeMark />
            <p>Claude</p>
          </div>
          <div className="token-rule" />
          <ol className="agents">
            {agents.map((agent) => (
              <li key={agent}>{agent}</li>
            ))}
          </ol>
          <div className="burns">
            <p>
              <small>Tokens</small>
              <Rise name="tokens" tone="burn" />
            </p>
            <p>
              <small>Budget</small>
              <Rise name="budget" tone="burn" />
            </p>
          </div>
        </div>
      </section>

      <section className="else else-reply" aria-labelledby="reply-title">
        <div>
          <p className="kicker">Still moving</p>
          <h2 id="reply-title">They write back.</h2>
          <p className="lede">A real note, asking what the month costs.</p>
        </div>
        <figure className="reply">
          <img
            src="/reply.png"
            width={1098}
            height={448}
            alt="A reply that reads: Hi Hugo, how much do you charge for this service? Thanks, Jeremy."
          />
        </figure>
      </section>
    </div>
  );
}
