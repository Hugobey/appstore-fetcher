import { desks, type Desk } from "../content";

export function Desks({ desk, onDesk }: { desk: Desk; onDesk: (desk: Desk) => void }) {
  return (
    <section id="desks" className="scroll-mt-24">
      <div className="mx-auto max-w-page px-5 py-20 md:px-8 md:py-32">
        <p className="eyebrow">Two desks</p>
        <h2 className="display mt-4 max-w-[16ch] text-[clamp(2.4rem,5vw,4rem)] text-ink">
          Same tap. Two ways to read it.
        </h2>
        <div className="mt-14 grid gap-14 md:mt-20 md:grid-cols-2 md:gap-0">
          {desks.map((item, index) => {
            const on = desk === item.id;
            return (
              <article
                key={item.id}
                className={
                  index === 0
                    ? `desk md:pr-14 ${on ? "is-on" : ""}`
                    : `desk border-t border-ink/10 pt-14 md:border-l md:border-t-0 md:pl-14 md:pt-0 ${on ? "is-on" : ""}`
                }
              >
                <div className="desk-rule" />
                <p className="eyebrow">{item.kicker}</p>
                <h3 className="display mt-4 text-[clamp(1.8rem,3vw,2.6rem)] text-ink">{item.title}</h3>
                <p className="mt-5 max-w-md text-stone">{item.body}</p>
                <button type="button" className="quiet mt-6 text-sm" onClick={() => onDesk(item.id)}>
                  {on ? "Showing in the tape" : "Show in the tape"}
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
