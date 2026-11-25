import { describeApiError } from "../api/client";
import { Button } from "./Button";
import { Notice } from "./Notice";

type Props = {
  error: Error;
  onTryAgain: () => void;
};

/** Something couldn't be loaded: what went wrong, and a button to ask again. */
export function LoadError({ error, onTryAgain }: Props) {
  return (
    <div className="space-y-4">
      <Notice tone="error">{describeApiError(error)}</Notice>
      <Button onClick={onTryAgain}>Try again</Button>
    </div>
  );
}
