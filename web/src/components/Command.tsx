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
          timer = window.setTimeout(step, 640);
        }, 3200);
        return;
      }
      visible += 1;
      setShown(visible);
      const beat = beats[visible - 1];
      const wait = beat.kind === "find" ? 780 : beat.kind === "done" ? 3200 : 420;
      timer = window.setTimeout(step, wait);
    };

    timer = window.setTimeout(step, 700);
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
        <h2>One command. A fresh batch.</h2>
        <p className="lede">
          You say what you're after. The interesting ones come back in a shape you can use.
        </p>
        <p className="fine">
          The command is <code>./appscout</code>. A dry run, <code>./appscout --demo</code>, plays a
          cached sample and writes a CSV. It stays offline. Mail is a different command,{" "}
          <code>./appscout send</code>, and it asks twice.
        </p>
      </div>
      <div className="term-shell">
        <div className="term-bar">
          <span>appscout</span>
          <span>Sample run</span>
        </div>
        <div className="term" ref={logRef} aria-hidden="true">
          {beats.slice(0, shown).map((beat, index) => (
            <BeatView key={index} beat={beat} />
          ))}
          <span className="caret" />
        </div>
        <div className="sr-only">
          {beats.map((beat, index) => (
            <BeatView key={index} beat={beat} />
          ))}
        </div>
      </div>
    </section>
  );
}

function BeatView({ beat }: { beat: Beat }) {
  if (beat.kind === "cmd") {
    return <p className="term-cmd">$ {beat.text}</p>;
  }
  if (beat.kind === "ask") {
    return <p className="term-ask">{beat.text}</p>;
  }
  if (beat.kind === "pick") {
    return <p className="term-pick">› {beat.text}</p>;
  }
  if (beat.kind === "done") {
    return <p className="term-done">{beat.text}</p>;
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
