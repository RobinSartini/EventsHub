import { useEffect, useState } from "react";

import type { Position } from "./home-search";

const PERMISSION_DENIED = 1;
const OPTIONS: PositionOptions = { timeout: 10_000, maximumAge: 10 * 60_000 };

const round = (degrees: number) => Math.round(degrees * 1000) / 1000;

type Failure = "refused" | "failed";

export function usePosition(enabled: boolean) {
  const [position, setPosition] = useState<Position>();
  const [failure, setFailure] = useState<Failure>();
  const supported = "geolocation" in navigator;

  useEffect(() => {
    if (!enabled) {
      setFailure((current) => (current === "refused" ? current : undefined));
      return;
    }
    if (!supported || position || failure) return;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setPosition({ lat: round(coords.latitude), lng: round(coords.longitude) }),
      ({ code }) => setFailure(code === PERMISSION_DENIED ? "refused" : "failed"),
      OPTIONS,
    );
  }, [enabled, supported, position, failure]);

  const unavailable = !supported || failure !== undefined;

  return {
    position: enabled ? position : undefined,
    denied: enabled && unavailable,
    pending: enabled && !position && !unavailable,
  };
}
