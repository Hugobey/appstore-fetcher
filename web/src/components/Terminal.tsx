import { leads, type Desk } from "../content";

type Props = {
  desk: Desk;
  leadId: string;
  onDesk: (desk: Desk) => void;
  onLead: (id: string) => void;
};

const tabs: { id: Desk; label: string }[] = [
  { id: "invest", label: "Invest" },
  { id: "reach", label: "Reach out" },
];

export function Terminal({ desk, leadId, onDesk, onLead }: Props) {
  const visible = leads.filter((lead) => lead.desk === desk);

  return (
    <div className="instrument on-ink">
      <div className="flex items-baseline justify-between gap-4 px-1">
        <p className="font-mono text-sm text-paper">appscout</p>
        <p className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-paper/40">
          <span className="sm:hidden">Sample</span>
          <span className="hidden sm:inline">Sample tape</span>
        </p>
      </div>
      <p className="mt-1 px-1 font-mono text-xs text-bright">Find the next growing apps.</p>

      <div className="mt-5 flex gap-6 border-b border-white/10 px-1" role="tablist" aria-label="Desk">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`desk-${tab.id}`}
            className="desk-tab"
            aria-selected={desk === tab.id}
            onClick={() => onDesk(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        aria-labelledby={`desk-${desk}`}
        className="pt-3"
      >
        <div className="row-labels" aria-hidden="true">
          <span>App</span>
          <span>Category</span>
          <span>Signal</span>
          <span className="text-right">Tell</span>
        </div>
        <ul>
          {visible.map((lead) => {
            const selected = lead.id === leadId;
            return (
              <li key={lead.id}>
                <button
                  type="button"
                  className={selected ? "row is-on" : "row"}
                  aria-pressed={selected}
                  onClick={() => onLead(lead.id)}
                >
                  <span className="row-name">{lead.name}</span>
                  <span className="row-meta">
                    {lead.category.split(" ")[0]} · {lead.platform}
                  </span>
                  <span className="row-signal">{lead.signal}</span>
                  <span className="row-figure">{lead.tell}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-3 px-1 font-mono text-sm text-paper/80">
        <span className="text-paper/35">$ </span>appscout
        <span className="caret" aria-hidden="true" />
      </p>
    </div>
  );
}
