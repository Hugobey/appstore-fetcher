import { accessHref, type Desk } from "../content";
import { Terminal } from "./Terminal";

type Props = {
  desk: Desk;
  leadId: string;
  onDesk: (desk: Desk) => void;
  onLead: (id: string) => void;
};

export function Hero({ desk, leadId, onDesk, onLead }: Props) {
  return (
    <section id="tap" className="scroll-mt-24">
      <div className="mx-auto grid max-w-page items-start gap-12 px-5 pb-8 pt-28 md:px-8 md:pt-36 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,0.96fr)] lg:items-center lg:gap-16 lg:pb-12">
        <div>
          <div className="mb-6 h-0.5 w-12 bg-gold" />
          <p className="eyebrow">For agencies, angels, and funds</p>
          <h1 className="display mt-5 text-[clamp(3.15rem,6.2vw,5.35rem)] text-ink">
            Find the apps
            <br />
            before they are obvious.
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-stone">
            A command for people who already know what a good app looks like. It returns
            mobile apps that just started growing, and a public way to reach the person
            behind them. The list is short on purpose. These are nuggets, not the chart.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <a className="cta" href={accessHref}>
              Request access <span className="cta-arrow">→</span>
            </a>
            <a className="quiet" href="#lead">
              Open a lead
            </a>
          </div>
        </div>
        <Terminal desk={desk} leadId={leadId} onDesk={onDesk} onLead={onLead} />
      </div>
    </section>
  );
}
