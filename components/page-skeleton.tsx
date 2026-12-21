// The app's single loading state: soft placeholder cards in the page's
// shape. Every route, Suspense boundary and hydration gap uses this one, so
// moving between screens reads as one continuous load instead of several
// different messages replacing each other.
export function PageSkeleton({
  label = "Loading",
  cards = 3,
}: {
  label?: string;
  cards?: number;
}) {
  return (
    <div className="page-skeleton" role="status" aria-live="polite">
      <span className="sr-only">{label}…</span>
      <div className="skeleton-line skeleton-title" aria-hidden="true" />
      {Array.from({ length: cards }, (_, index) => (
        <div className="skeleton-card" key={index} aria-hidden="true">
          <div className="skeleton-line" />
          <div className="skeleton-line short" />
        </div>
      ))}
    </div>
  );
}
