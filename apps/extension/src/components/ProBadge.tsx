export function ProBadge({ className }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center border-bar border-foreground px-2 text-sm font-semibold ${className ?? ''}`}
    >
      Pro
    </span>
  );
}
