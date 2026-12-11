/** The logo: a stretch of tuning scale with the needle on a station. */
export default function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 48" aria-hidden className={className}>
      {[0, 12, 24, 48].map((x) => (
        <rect key={x} x={x + 3} y="14" width="4" height="20" className="fill-zinc-50" />
      ))}
      <rect x="38" y="0" width="6" height="48" className="fill-signal" />
    </svg>
  );
}
