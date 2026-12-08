import { ApiError } from "@/errors";
import { nominatimPlaces } from "@/types/geocode";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

const unavailable = () => new ApiError(502, "Geocoding service unavailable");

export async function search(q: string) {
  const params = new URLSearchParams({
    q,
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

  return places.data.map((place) => ({
    label: place.display_name,
    latitude: place.lat,
    longitude: place.lon,
    city:
      place.address?.city ??
      place.address?.town ??
      place.address?.village ??
      place.address?.municipality ??
      null,
  }));
}
