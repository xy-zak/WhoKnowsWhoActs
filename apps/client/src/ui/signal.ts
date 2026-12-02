import { useEffect, useRef, useState } from "react";

/**
 * Connect/disconnect classes for a screen:
 *  - "signal-lost" while disconnected (greyed out, no flicker),
 *  - "signal-back" for a moment after reconnecting (fades back in),
 *  - "" otherwise. Nothing happens before the first successful connection.
 */
export function useSignalClass(connected: boolean): string {
  const [cls, setCls] = useState("");
  const wasConnected = useRef(false);
  const lost = useRef(false);
  useEffect(() => {
    if (!connected) {
      if (wasConnected.current) {
        lost.current = true;
        setCls("signal-lost");
      }
      return;
    }
    if (wasConnected.current && lost.current) {
      lost.current = false;
      setCls("signal-back");
      const t = setTimeout(() => setCls(""), 320);
      return () => clearTimeout(t);
    }
    wasConnected.current = true;
  }, [connected]);
  return cls;
}
