import { gems } from "../content";
import { Spark } from "./Spark";

export function Stage() {
  const north = gems[0];
  const halden = gems[1];

  return (
    <div className="stage" aria-hidden="true">
      <div className="stage-glow" />
      <svg className="stage-diamond" viewBox="0 0 200 220">
        <path className="draw" pathLength={1} d="M100 14 L174 82 L100 204 L26 82 Z" />
        <path className="draw late" pathLength={1} d="M26 82 H174" />
        <path className="draw late" pathLength={1} d="M100 14 L72 82 L100 204 L128 82 Z" />
      </svg>
      <article className="float-card float-a">
        <div className="float-inner">
          <header>
            <span className="float-letter">{north.letter}</span>
            <span>Sample</span>
          </header>
          <p className="float-name">{north.name}</p>
          <p className="float-meta">
            {north.category} · {north.platform}
          </p>
          <Spark values={north.draw} />
          <footer>
            <span>{north.mrr}</span>
            <span>{north.signal}</span>
          </footer>
        </div>
      </article>
      <article className="float-card float-b">
        <div className="float-inner">
          <p className="float-kicker">Sample</p>
          <p className="float-signal">{halden.signal}</p>
          <p className="float-meta">
            {halden.name} · {halden.recent} / 30 days
          </p>
        </div>
      </article>
      <p className="float-chip">Storefront {north.storefront}</p>
    </div>
  );
}
