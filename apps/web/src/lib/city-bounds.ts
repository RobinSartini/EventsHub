import { z } from "zod";

import type { BoundingBox } from "./map-bounds";

const GEOCODER = "https://api.mapbox.com/search/geocode/v6/forward";
const AROUND_POINT = 0.05;

const answerSchema = z.object({
  features: z.array(
    z.object({
      geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
      properties: z.object({
        bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
      }),
    }),
  ),
});

export async function fetchCityBounds(
  city: string,
  token: string,
  signal?: AbortSignal,
): Promise<BoundingBox | null> {
  const params = new URLSearchParams({
    q: city,
    country: "fr",
    types: "place,locality",
    limit: "1",
    language: "fr",
    access_token: token,
  });
  const response = await fetch(`${GEOCODER}?${params}`, { signal });
  if (!response.ok) throw new Error(`Géocodage de ${city} : ${response.status}`);
  const [place] = answerSchema.parse(await response.json()).features;
  if (!place) return null;
  const [longitude, latitude] = place.geometry.coordinates;
  return (
    place.properties.bbox ?? [
      longitude - AROUND_POINT,
      latitude - AROUND_POINT,
      longitude + AROUND_POINT,
      latitude + AROUND_POINT,
    ]
  );
}
