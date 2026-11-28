import { ClaudeMark } from "./ClaudeMark";
import { Rise } from "./Rise";

const sources = ["App Store", "Google Play", "Developer site"];
const dropped = ["no-reply", "example.com", "set aside"];
const agents = ["Search", "Draft", "Follow up"];

export function Elsewhere() {
  return (
    <div id="elsewhere">
      <section className="else else-sources" aria-labelledby="sources-title">
        <div>
          <p className="kicker">Sources</p>
          <h2 id="sources-title">Pulling from different places.</h2>
          <p className="lede">
            App Store, Google Play, and the developer's own site. Each run reads them again. An address
            has to be on the page now.
          </p>
          {/* <ul className="source-notes">
            <li>Placeholder addresses are dropped.</li>
            <li>No-reply addresses are dropped.</li>
            <li>An address you've set aside stays off the send.</li>
          </ul> */}
        </div>
        <div className="source-board">
          <ul className="source-nodes">
            {sources.map((source) => (
              <li key={source}>{source}</li>
            ))}
          </ul>
          <svg className="source-flow" viewBox="0 0 120 168" preserveAspectRatio="none" aria-hidden="true">
            <path d="M2 28 C 46 28, 74 84, 116 84" pathLength={100} />
            <path d="M2 84 H 116" pathLength={100} />
            <path d="M2 140 C 46 140, 74 84, 116 84" pathLength={100} />
            <circle cx="116" cy="84" r="3.2" />
          </svg>
          <article className="source-kept">
            <p className="kicker">Kept</p>
            <p>
              <small>Signal</small>
              High-Velocity Indie
            </p>
            <p>
              <small>Estimated</small>
              $10k - $50k MRR
            </p>
            <p className="source-score">
              <small>Score</small>
              85<span>/100</span>
            </p>
          </article>
          <ul className="source-drop" aria-hidden="true">
            {dropped.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* <section className="else else-tokens" aria-labelledby="tokens-title">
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
      </section> */}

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
