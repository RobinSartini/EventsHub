import type { ApiEvent } from "./events-api";
import { formatPlace } from "./format-place";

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
  return { ...event, location: formatPlace(location, city), distanceKm: distanceKm ?? undefined };
}
