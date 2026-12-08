import type { Handler } from "hono";

import { geocodeQuery, nominatimPlaces } from "@/types/geocode";
import { ApiError, validationError } from "@/errors";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

const unavailable = () => new ApiError(502, "Geocoding service unavailable");

export const searchAddress: Handler = async (c) => {
  const parsed = geocodeQuery.safeParse(c.req.query());
  if (!parsed.success) {
    throw validationError("Invalid query", parsed.error);
  }

  const params = new URLSearchParams({
    q: parsed.data.q,
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
  });
  const res = await fetch(`${NOMINATIM_URL}?${params}`, {
    headers: { "User-Agent": "EventsHub", "Accept-Language": "fr" },
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined);
  if (!res?.ok) {
    throw unavailable();
  }
  const places = nominatimPlaces.safeParse(await res.json().catch(() => undefined));
  if (!places.success) {
    throw unavailable();
  }

  return c.json(
    places.data.map((place) => ({
      label: place.display_name,
      latitude: place.lat,
      longitude: place.lon,
      city:
        place.address?.city ??
        place.address?.town ??
        place.address?.village ??
        place.address?.municipality ??
        null,
    })),
  );
};
