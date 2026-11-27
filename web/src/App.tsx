import { useState } from "react";
import { accessMail, leads, type Desk } from "./content";
import { Access } from "./components/Access";
import { Desks } from "./components/Desks";
import { Dossier } from "./components/Dossier";
import { Facts } from "./components/Facts";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Mark } from "./components/Mark";
import { Tape } from "./components/Tape";

export default function App() {
  const [desk, setDesk] = useState<Desk>("invest");
  const [leadId, setLeadId] = useState(leads[0].id);

  function chooseDesk(next: Desk) {
    setDesk(next);
    const first = leads.find((lead) => lead.desk === next);
    if (first) setLeadId(first.id);
  }

  return (
    <div id="top">
      <a className="skip" href="#tap">
        Skip to content
      </a>
      <Header />
      <main>
        <Hero desk={desk} leadId={leadId} onDesk={chooseDesk} onLead={setLeadId} />
        <Dossier leadId={leadId} />
        <Tape />
        <Desks desk={desk} onDesk={chooseDesk} />
        <Facts />
        <Access />
      </main>
      <footer className="border-t border-ink/10">
        <div className="mx-auto flex max-w-page flex-col gap-6 px-5 py-10 md:flex-row md:items-end md:justify-between md:px-8">
          <div className="flex items-center gap-2.5">
            <Mark className="h-4 w-6" />
            <p className="display text-2xl">Appscout</p>
          </div>
          <p className="max-w-sm text-sm text-stone">
            Find the next growing apps. Names on this page are a sample tape, not live leads.{" "}
            <a className="quiet" href={`mailto:${accessMail}`}>
              {accessMail}
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
