import { useId } from "react";

/** An original clay crystal. Not a vendor logo. */
export function ClaudeMark({ className = "claude-mark" }: { className?: string }) {
  const raw = useId().replace(/:/g, "");

  return (
    <div className={className} aria-hidden="true">
      <div className="diamond-spin">
        <svg className="diamond-gem" viewBox="0 0 120 120">
          <defs>
            <linearGradient id={`${raw}-metal`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f6ddd4" />
              <stop offset="0.48" stopColor="#e7a08a" />
              <stop offset="1" stopColor="#6a332c" />
            </linearGradient>
            <linearGradient id={`${raw}-face`} x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff6f2" stopOpacity="0.85" />
              <stop offset="1" stopColor="#e7a08a" stopOpacity="0.08" />
            </linearGradient>
          </defs>
          <polygon points="60,6 112,38 96,108 24,108 8,38" fill={`url(#${raw}-metal)`} />
          <polygon points="60,6 86,46 60,102 34,46" fill={`url(#${raw}-face)`} />
          <polygon points="8,38 112,38 60,6" fill="#f6ddd4" opacity="0.35" />
          <line x1="8" y1="38" x2="112" y2="38" stroke="#f6ddd4" strokeOpacity="0.55" />
          <line x1="60" y1="6" x2="60" y2="102" stroke="#fff6f2" strokeOpacity="0.35" />
        </svg>
      </div>
    </div>
  );
}
