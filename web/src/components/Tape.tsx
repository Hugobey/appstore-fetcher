import { leads } from "../content";

export function Tape() {
  const items = leads.map((lead) => ({
    id: lead.id,
    name: lead.name,
    signal: lead.signal,
  }));
  const loop = [...items, ...items];

  return (
    <div className="tape-window" aria-hidden="true">
      <div className="tape-track">
        {loop.map((item, index) => (
          <span
            className={index >= items.length ? "tape-item tape-clone text-ink" : "tape-item text-ink"}
            key={`${item.id}-${index}`}
          >
            {item.name}
            <span className="font-sans text-sm font-normal tracking-normal text-stone">
              {item.signal}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
