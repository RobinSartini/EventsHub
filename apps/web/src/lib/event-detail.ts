import { EVENT_DETAIL_MOCK } from "./event-detail-mock";
import type { EventDetail } from "./events-api";
import { formatPrice } from "./format-price";
import { plural } from "./plural";

export type Organizer = {
  name: string;
  isVerified: boolean;
  eventCount: number;
  rating: number;
  reviewCount: number;
};

export type Highlight = { kind: "music" | "visual" | "transport"; title: string; text: string };

export type ProgrammeSlot = { time: string; title: string; text: string; isFeatured?: boolean };

export type Review = {
  author: string;
  fullName: string;
  tone: "signal" | "primary";
  event: string;
  date: string;
  text: string;
};

export type GoodToKnowItem = { title: string; text: string };

export type TicketType = { id: string; name: string };

export type Amenity =
  | "bar"
  | "cloakroom"
  | "shuttle"
  | "quiet"
  | "contactless"
  | "accessible"
  | "kids";

export function remainingSeatsLabel(remainingSeats?: number | null): string | null {
  if (remainingSeats === null || remainingSeats === undefined) return null;
  if (remainingSeats <= 0) return "Complet";
  return `${remainingSeats} ${plural(remainingSeats, "place")} ${plural(remainingSeats, "restante")}`;
}

export type Availability = "open" | "full" | "cancelled";

export function availabilityOf({ status, remainingSeats }: EventDetail): Availability {
  if (status === "cancelled") return "cancelled";
  return remainingSeats === 0 ? "full" : "open";
}

export function seatsStatusOf(event: EventDetail): string | null {
  return availabilityOf(event) === "cancelled"
    ? "Événement annulé"
    : remainingSeatsLabel(event.remainingSeats);
}

export type BottomBar = { price: string | null; status: string | null };

export function bottomBarOf(event: EventDetail): BottomBar | null {
  const price = event.priceCents === undefined ? null : formatPrice(event.priceCents / 100);
  const status = seatsStatusOf(event);
  return price === null && status === null ? null : { price, status };
}

export function maxTicketsOf({ remainingSeats }: EventDetail): number {
  const max = EVENT_DETAIL_MOCK.maxTickets;
  return typeof remainingSeats === "number" ? Math.max(0, Math.min(max, remainingSeats)) : max;
}

export function ticketCountOf(requested: number, maxTickets: number): number {
  return Math.max(1, Math.min(requested, maxTickets));
}

export type Order = { ticketsCents: number; feesCents: number; totalCents: number };

export function orderOf(priceCents: number, quantity: number): Order {
  const ticketsCents = priceCents * quantity;
  const feesCents = priceCents > 0 ? EVENT_DETAIL_MOCK.serviceFeeCents * quantity : 0;
  return { ticketsCents, feesCents, totalCents: ticketsCents + feesCents };
}

export function amenitiesOf(event: EventDetail): Amenity[] {
  const [bar, cloakroom, ...others] = EVENT_DETAIL_MOCK.amenities;
  return [
    bar,
    cloakroom,
    ...(event.isAccessible ? (["accessible"] as const) : []),
    ...others,
    ...(event.isKidFriendly ? (["kids"] as const) : []),
  ];
}

export function coordinateOf({
  latitude,
  longitude,
}: Pick<EventDetail, "latitude" | "longitude">): { latitude: number; longitude: number } | null {
  if (typeof latitude !== "number" || typeof longitude !== "number") return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  if (latitude === 0 && longitude === 0) return null;
  return { latitude, longitude };
}

export function directionsUrl(
  coordinate: { latitude: number; longitude: number } | null,
  place: string | undefined,
): string | null {
  const destination = coordinate ? `${coordinate.latitude},${coordinate.longitude}` : place;
  if (!destination) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

export function accessibilityTextOf({ isAccessible }: EventDetail): string {
  return isAccessible
    ? EVENT_DETAIL_MOCK.accessibility
    : "Pas d'aménagement signalé · contacte l'organisateur pour tes besoins";
}

export function sameOrganizerEvents<T extends { id: string; organizerId?: string }>(
  events: readonly T[],
  current: { id: string; organizerId?: string },
  limit = 4,
): T[] {
  if (!current.organizerId) return [];
  return events
    .filter((event) => event.organizerId === current.organizerId && event.id !== current.id)
    .slice(0, limit);
}
