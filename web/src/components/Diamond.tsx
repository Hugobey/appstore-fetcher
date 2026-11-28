import { useId } from "react";

export function Diamond({ className = "diamond" }: { className?: string }) {
  const raw = useId().replace(/:/g, "");

  return (
    <div className={className} aria-hidden="true">
      <div className="diamond-spin">
        <svg className="diamond-gem" viewBox="0 0 120 150">
          <defs>
            <linearGradient id={`${raw}-metal`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f7f4ee" />
              <stop offset="0.46" stopColor="#b7c9d4" />
              <stop offset="1" stopColor="#1c2126" />
            </linearGradient>
            <linearGradient id={`${raw}-face`} x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.8" />
              <stop offset="1" stopColor="#9bb8c9" stopOpacity="0.05" />
            </linearGradient>
          </defs>
          <polygon points="60,4 114,54 60,146 6,54" fill={`url(#${raw}-metal)`} />
          <polygon points="60,4 88,54 60,146 32,54" fill={`url(#${raw}-face)`} />
          <polygon points="6,54 114,54 60,4" fill="#eceae6" opacity="0.28" />
          <line x1="6" y1="54" x2="114" y2="54" stroke="#eceae6" strokeOpacity="0.5" />
        </svg>
      </div>
    </div>
  );
}
