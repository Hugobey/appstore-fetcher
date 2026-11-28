import { accessHref, accessMail, recorded } from "./content";
import { Close } from "./components/Close";
import { Collection } from "./components/Collection";
import { Command } from "./components/Command";
import { Elsewhere } from "./components/Elsewhere";
import { Faq } from "./components/Faq";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Mark } from "./components/Mark";
import { Notes } from "./components/Notes";
import { Pricing } from "./components/Pricing";

export default function App() {
  return (
    <div>
      <a className="skip" href="#collection">
        Skip to content
      </a>
      <Header />
      <main>
        <Hero />
        <Collection />
        <Elsewhere />
        <Command />
        <Notes />
        <Pricing />
        <Faq />
        <Close />
      </main>
      <footer className="site-footer">
        <a className="brand" href="#top">
          <Mark />
          <span>MobileGems</span>
        </a>
        <p>
          Six apps from a run on {recorded}. Monthly figures are estimates. The command is{" "}
          <code>./appscout</code>.
        </p>
        <a className="quiet" href={accessHref}>
          {accessMail}
        </a>
      </footer>
    </div>
  );
}
