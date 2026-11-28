import { noteLines, notes } from "../content";

export function Notes() {
  return (
    <section id="notes" className="notes">
      <div>
        <p className="kicker">Docs</p>
        <h2>Documentation.</h2>
        <p className="lede">Four commands, and what the figures mean.</p>
      </div>
      <div>
        <dl>
          {notes.map((note) => (
            <div key={note.cmd}>
              <dt>
                <code>{note.cmd}</code>
              </dt>
              <dd>{note.text}</dd>
            </div>
          ))}
        </dl>
        <ul className="note-lines">
          {noteLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
