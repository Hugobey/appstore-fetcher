export function Mark({ className = "mark" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        d="M16 2.8 28.2 13.4 16 29.2 3.8 13.4Z"
      />
      <path fill="currentColor" opacity="0.9" d="M16 2.8 20.6 13.4 16 29.2 11.4 13.4Z" />
      <path fill="#9bb8c9" opacity="0.55" d="M3.8 13.4h24.4L16 2.8 3.8 13.4Z" />
      <path fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.7" d="M3.8 13.4h24.4" />
    </svg>
  );
}
