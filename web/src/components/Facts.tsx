import { facts } from "../content";

export function Facts() {
  return (
    <section className="border-t border-ink/10">
      <div className="mx-auto max-w-page px-5 py-20 md:px-8 md:py-32">
        <p className="eyebrow">A run</p>
        <h2 className="display mt-4 max-w-[14ch] text-[clamp(2.4rem,5vw,4rem)] text-ink">
          What the command will and will not do.
        </h2>
        <dl className="mt-14 border-t border-ink/10 md:mt-20">
          {facts.map((fact, index) => (
            <div
              key={fact.label}
              className="grid gap-3 border-b border-ink/10 py-6 md:grid-cols-[7rem_11rem_minmax(0,36rem)] md:items-baseline md:gap-8 md:py-7"
            >
              <span className="font-mono text-xs tracking-[0.14em] text-stone">
                {String(index + 1).padStart(2, "0")}
              </span>
              <dt className="display text-2xl text-ink">{fact.label}</dt>
              <dd className="max-w-xl text-stone">{fact.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
