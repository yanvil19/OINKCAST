import { useEffect, useEffectEvent } from "react";

import { Notice } from "../../components/Notice";

type Props = {
  /** "This race can't be shown here, but its result is on the prediction." */
  message: string;
  onFinished: () => void;
};

/** A replay this version of the app can't play back. The result still shows on the card. */
export function UnreadableReplay({ message, onFinished }: Props) {
  const finish = useEffectEvent(onFinished);
  useEffect(() => finish(), []);
  return <Notice tone="info">{message}</Notice>;
}
