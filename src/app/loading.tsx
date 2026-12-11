export default function Loading() {
  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-24 pt-[150px] sm:px-8" role="status" aria-live="polite" aria-busy="true">
      <span className="mono text-[11px] tracked text-steel">LOADING…</span>
    </div>
  );
}
