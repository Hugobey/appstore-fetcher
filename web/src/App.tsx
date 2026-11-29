import { useEffect } from "react";
import { accessHref, accessMail, recorded } from "./content";
import { Close } from "./components/Close";
import { Collection } from "./components/Collection";
import { Command } from "./components/Command";
import { Delivery } from "./components/Delivery";
import { Elsewhere } from "./components/Elsewhere";
import { Faq } from "./components/Faq";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Mark } from "./components/Mark";
import { Notes } from "./components/Notes";
import { Pricing } from "./components/Pricing";
import { World } from "./components/World";
import { onSameOriginClick, scrollToHash, usePath } from "./route";

const titles: Record<string, string> = {
  "/": "MobileGems — Finding new gems shouldn't feel this hard",
  "/pricing": "Pricing — MobileGems",
  "/docs": "Documentation — MobileGems",
};

export default function App() {
  const path = usePath();

  useEffect(() => {
    document.title = titles[path] ?? titles["/"];
    scrollToHash(window.location.hash);
  }, [path]);

  return (
    <div id="top">
      <a className="skip" href={path === "/" ? "#collection" : "#main"}>
        Skip to content
      </a>
      <Header />
      <main id="main">
        {path === "/pricing" ? (
          <div className="sheet">
            <Pricing />
          </div>
        ) : path === "/docs" ? (
          <div className="sheet">
            <Notes />
            <Faq />
          </div>
        ) : path === "/" ? (
          <>
            <Hero />
            <World />
            <Collection />
            <Elsewhere />
            <Delivery />
            <Command />
            <Close />
          </>
        ) : (
          <section className="missing">
            <h2>That page isn't here.</h2>
            <p className="lede">The collection is on the home page.</p>
            <a className="quiet" href="/" onClick={onSameOriginClick}>
              MobileGems
            </a>
          </section>
        )}
      </main>
      <footer className="site-footer">
        <a className="brand" href="/" onClick={onSameOriginClick}>
          <Mark />
          <span>MobileGems</span>
        </a>
        <p>
          Apps from the top range of a run on {recorded}. Monthly figures and download figures are
          estimates. Ratings are the store's. The command is <code>./appscout</code>.
        </p>
        <a className="quiet" href={accessHref}>
          {accessMail}
        </a>
      </footer>
    </div>
  );
}
