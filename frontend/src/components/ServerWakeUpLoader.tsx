import { useIsServerSlow } from "../hooks/useIsServerSlow";
import { Loader } from "./Loader";

/**
 * "Piggy is waking up..." in a small card at the bottom of the screen while the free backend
 * wakes up from its nap (FRONTEND.md section 14). It goes away by itself once the server answers.
 */
export function ServerWakeUpLoader() {
  const isServerSlow = useIsServerSlow();

  if (!isServerSlow) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <div className="rounded-xl border border-line bg-page px-5 py-4 shadow-card-hover">
        <Loader />
      </div>
    </div>
  );
}
