import { useState } from "react";
import { accessHref, accessMail } from "../content";

export function Access() {
  const [copied, setCopied] = useState(false);

  function copyCommand() {
    void navigator.clipboard.writeText("appscout").then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      },
      () => setCopied(false),
    );
  }

  return (
    <section id="access" className="scroll-mt-24 border-t border-ink/10">
      <div className="mx-auto max-w-page px-5 py-20 md:px-8 md:py-36">
        <p className="eyebrow">Access</p>
        <h2 className="display mt-4 max-w-[14ch] text-[clamp(2.7rem,6vw,5rem)] text-ink">
          Request the command.
        </h2>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-stone">
          It runs on your machine. One license binds to that machine. You choose the rows
          that enter the sheet, and a scrape never sends mail.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
          <a className="cta" href={accessHref}>
            Request access <span className="cta-arrow">→</span>
          </a>
          <button type="button" className="quiet font-mono text-sm" onClick={copyCommand}>
            {copied ? "Copied" : "appscout"}
          </button>
        </div>
        <p className="mt-10 text-sm text-stone">
          <a className="quiet" href={accessHref}>
            {accessMail}
          </a>
        </p>
      </div>
    </section>
  );
}
