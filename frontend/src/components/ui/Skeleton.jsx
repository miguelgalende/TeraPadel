export function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-control bg-slate-200 motion-safe:animate-pulse ${className}`}
    />
  );
}
