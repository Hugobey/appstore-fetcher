import { leads, type Desk } from "../content";

const deskLabel: Record<Desk, string> = {
  invest: "Invest",
  reach: "Reach out",
};

export function Dossier({ leadId }: { leadId: string }) {
  const lead = leads.find((item) => item.id === leadId) ?? leads[0];

  return (
    <section id="lead" className="scroll-mt-24 bg-band">
      <div key={lead.id} className="dossier-swap mx-auto max-w-page px-5 py-16 md:px-8 md:py-24">
        <p className="eyebrow">Opened lead · {deskLabel[lead.desk]} · sample</p>
        <div className="mt-6 grid items-start gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(16rem,0.8fr)] lg:gap-20">
          <div>
            <h2 className="display text-[clamp(3rem,6vw,5.25rem)] text-ink">{lead.name}</h2>
            <p className="mt-4 font-display text-xl font-medium tracking-[-0.03em] text-goldink">
              {lead.signal}
            </p>
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-ink/80">{lead.note}</p>
          </div>
          <dl className="border-t border-ink/15">
            {lead.specs.map((spec) => (
              <div
                key={spec.label}
                className="grid grid-cols-[8.5rem_1fr] gap-4 border-b border-ink/15 py-3.5"
              >
                <dt className="text-sm text-stone">{spec.label}</dt>
                <dd className="text-sm text-ink">{spec.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
