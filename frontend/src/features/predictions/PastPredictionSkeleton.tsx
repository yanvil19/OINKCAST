/** Matches a past card's status, question, answer totals, coin pool, and result. */
export function PastPredictionSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading past predictions...</span>
      <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
        {[1, 2].map((card) => (
          <div key={card} className="space-y-5 rounded-xl border border-line bg-page p-4 shadow-card sm:p-6">
            <div className="space-y-2">
              <div className="h-5 w-24 rounded-sm bg-line" />
              <div className="h-6 w-3/4 rounded-sm bg-line" />
            </div>
            {[1, 2].map((answer) => (
              <div key={answer} className="space-y-2 rounded-lg border border-line p-3">
                <div className="flex justify-between gap-4">
                  <div className="h-4 w-1/3 rounded-sm bg-line" />
                  <div className="h-4 w-1/4 rounded-sm bg-line" />
                </div>
                <div className="h-2 rounded-sm bg-line" />
                <div className="h-3 w-16 rounded-sm bg-line" />
              </div>
            ))}
            <div className="h-4 w-2/5 rounded-sm bg-line" />
            <div className="h-12 rounded-lg bg-line" />
          </div>
        ))}
      </div>
    </div>
  );
}
