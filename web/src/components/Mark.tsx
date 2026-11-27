export function Mark({ className = "h-5 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 24" className={className} aria-hidden="true">
      <path fill="#8C6A32" d="M3.2 14.4 8 5.6h16l4.8 8.8-3.6 4.8H6.8L3.2 14.4Z" />
      <path fill="#E8C97A" d="M8 5.6h16l-3.4 6H11.4L8 5.6Z" />
      <path fill="#C6A15A" d="M6.4 15.2 11.4 11.6h9.2l5 3.6-2.4 3.6H8.8L6.4 15.2Z" />
    </svg>
  );
}
