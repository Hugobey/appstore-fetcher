import { accessHref, accessMail } from "./content";
import { Close } from "./components/Close";
import { Collection } from "./components/Collection";
import { Command } from "./components/Command";
import { Elsewhere } from "./components/Elsewhere";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Mark } from "./components/Mark";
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
        <Pricing />
        <Close />
      </main>
      <footer className="site-footer">
        <a className="brand" href="#top">
          <Mark />
          <span>MobileGems</span>
        </a>
        <p>
          Names and figures on this page are a sample collection, not live finds. In the terminal,
          the command is <code>./appscout</code>.
        </p>
        <a className="quiet" href={accessHref}>
          {accessMail}
        </a>
      </footer>
    </div>
  );
}
