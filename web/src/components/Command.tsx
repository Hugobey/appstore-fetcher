import { useEffect, useRef, useState } from "react";
import { beats, type Beat } from "../content";

export function Command() {
  const logRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(beats.length);
      return;
    }
    let cancelled = false;
    let visible = 0;
    let timer = 0;

    const step = () => {
      if (cancelled) return;
      if (visible >= beats.length) {
        timer = window.setTimeout(() => {
          if (cancelled) return;
          visible = 0;
          setShown(0);
          timer = window.setTimeout(step, 700);
        }, 2800);
        return;
      }
      visible += 1;
      setShown(visible);
      const beat = beats[visible - 1];
      const wait = beat.kind === "find" ? 900 : beat.kind === "scan" ? 1100 : 520;
      timer = window.setTimeout(step, wait);
    };

    timer = window.setTimeout(step, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const node = logRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [shown]);

  return (
    <section id="command" className="command">
      <div className="command-copy">
        <p className="kicker">The entrance</p>
        <h2>
          One little command.
          <br />
          A few interesting finds.
        </h2>
      </div>
      <div className="term-shell">
        <div className="term-bar">
          <span>appscout</span>
          <span />
        </div>
        <div className="term" ref={logRef} aria-hidden="true">
          {beats.slice(0, shown).map((beat, index) => (
            <BeatView key={index} beat={beat} />
          ))}
          <span className="caret" />
        </div>
        <div className="sr-only">
          <p>./appscout</p>
          {beats
            .filter((beat) => beat.kind === "find")
            .map((beat) =>
              beat.kind === "find" ? (
                <p key={beat.title}>
                  {beat.title}. {beat.lines.join(". ")}.
                </p>
              ) : null,
            )}
        </div>
      </div>
    </section>
  );
}

function BeatView({ beat }: { beat: Beat }) {
  if (beat.kind === "cmd") {
    return <p className="term-cmd">$ {beat.text}</p>;
  }
  if (beat.kind === "scan") {
    return (
      <p className="term-scan">
        <i />
        <i />
        <i />
      </p>
    );
  }
  return (
    <div className="term-find">
      <p>{beat.title}</p>
      {beat.lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}
