import { useEffect, useState } from "react";

/**
 * The value, once it has stopped changing for `delayMs`. Used to ask the server (is a username
 * free? which rooms match?) only after the player stops typing, not on every key.
 */
export function useDebouncedValue<Value>(value: Value, delayMs: number): Value {
  const [settledValue, setSettledValue] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setSettledValue(value), delayMs);
    // A new key press before the delay is up starts the wait again.
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return settledValue;
}
