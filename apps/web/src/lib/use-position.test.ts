import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { usePosition } from "./use-position";

const TIMEOUT = 3;
const PERMISSION_DENIED = 1;

function stubGeolocation(...answers: ("ok" | number)[]) {
  const getCurrentPosition = vi.fn(
    (onSuccess: PositionCallback, onError?: PositionErrorCallback | null) => {
      const answer = answers.shift();
      if (answer === "ok") {
        onSuccess({ coords: { latitude: 44.9334, longitude: 4.8924 } } as GeolocationPosition);
      } else {
        onError?.({ code: answer } as GeolocationPositionError);
      }
    },
  );
  Object.defineProperty(navigator, "geolocation", {
    value: { getCurrentPosition },
    configurable: true,
  });
  return getCurrentPosition;
}

function reenable(rerender: (enabled: boolean) => void) {
  rerender(false);
  rerender(true);
}

describe("usePosition", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "geolocation");
  });

  it("signale la position indisponible quand le navigateur n'a pas de géolocalisation", () => {
    const { result } = renderHook(() => usePosition(true));

    expect(result.current).toEqual({ position: undefined, denied: true, pending: false });
  });

  it("redemande la position après un délai dépassé, une fois le tri relancé", () => {
    stubGeolocation(TIMEOUT, "ok");
    const { result, rerender } = renderHook((enabled: boolean) => usePosition(enabled), {
      initialProps: true,
    });

    expect(result.current.denied).toBe(true);
    reenable(rerender);

    expect(result.current.position).toEqual({ lat: 44.933, lng: 4.892 });
  });

  it("ne redemande pas la position après un refus", () => {
    const getCurrentPosition = stubGeolocation(PERMISSION_DENIED);
    const { result, rerender } = renderHook((enabled: boolean) => usePosition(enabled), {
      initialProps: true,
    });

    reenable(rerender);

    expect(getCurrentPosition).toHaveBeenCalledOnce();
    expect(result.current.denied).toBe(true);
  });
});
