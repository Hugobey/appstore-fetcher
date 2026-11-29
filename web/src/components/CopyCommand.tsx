import { useEffect, useState } from "react";
import { startCommand } from "../content";
import { onSameOriginClick } from "../route";

export function CopyCommand({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  const onClick = async () => {
    const ok = await writeCommand(startCommand);
    if (!ok) return;
    setCopied(true);
  };

  return (
    <button
      type="button"
      className={`copy-cmd${compact ? " copy-cmd-compact" : ""}${copied ? " is-copied" : ""}`}
      aria-label={copied ? `Copied ${startCommand}` : `Copy ${startCommand}`}
      onClick={() => void onClick()}
    >
      <span className="copy-main">
        <span className="copy-prompt" aria-hidden="true">
          $
        </span>
        <span className="copy-text">{startCommand}</span>
      </span>
      {!compact ? (
        <span className="copy-pop" aria-hidden="true">
          <span>Copied</span>
        </span>
      ) : null}
      <span className="copy-well">
        <span className="copy-glyph is-copy">
          <CopyMark />
        </span>
        <span className="copy-glyph is-check">
          <CheckMark />
        </span>
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : ""}
      </span>
    </button>
  );
}

export function CommandActions() {
  return (
    <div className="cmd-actions">
      <CopyCommand />
      <a className="cta" href="/docs" onClick={onSameOriginClick}>
        Open documentation <span aria-hidden="true">→</span>
      </a>
    </div>
  );
}

async function writeCommand(command: string) {
  try {
    await navigator.clipboard.writeText(command);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = command;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-999px";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

function CopyMark() {
  return (
    <svg className="copy-mark" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="5.2" y="5.2" width="7.3" height="7.3" rx="1.3" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M10.7 5.1V3.7A1.2 1.2 0 0 0 9.5 2.5H3.7A1.2 1.2 0 0 0 2.5 3.7v5.8A1.2 1.2 0 0 0 3.7 10.7H5.1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function CheckMark() {
  return (
    <svg className="copy-mark" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3.2 8.2 6.4 11.4 12.8 4.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
