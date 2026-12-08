import type { ApiEvent } from "./events-api";

export type EventCardEvent = {
  id: string;
  name: string;
  startDate: string;
  location?: string;
  status?: "published" | "cancelled";
  priceCents?: number;
  distanceKm?: number;
};

export function toCardEvent({ location, city, distanceKm, ...event }: ApiEvent): EventCardEvent {
  const place = location === city ? location : [location, city].filter(Boolean).join(", ");
  return { ...event, location: place || undefined, distanceKm: distanceKm ?? undefined };
}
