export function ProBadge({ className }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border-bar border-foreground px-2.5 text-sm font-semibold ${className ?? ''}`}
    >
      Pro
    </span>
  );
}
