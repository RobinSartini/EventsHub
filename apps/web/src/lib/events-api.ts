import { env } from "@EventsHub/env/web";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

const eventSchema = z.object({
  id: z.string(),
  name: z.string(),
  organizerId: z.string(),
  startDate: z.string(),
  location: z.string().optional(),
  city: z.string().optional(),
  priceCents: z.number().int().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  status: z.enum(["published", "cancelled"]).optional(),
  distanceKm: z.number().nullable().optional(),
});

const eventDetailSchema = eventSchema.extend({
  description: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  capacity: z.number().int().nullable().optional(),
  remainingSeats: z.number().int().nullable().optional(),
  isAccessible: z.boolean().optional(),
  isKidFriendly: z.boolean().optional(),
});

const categorySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
});

export type ApiEvent = z.infer<typeof eventSchema>;
export type EventDetail = z.infer<typeof eventDetailSchema>;
type Category = z.infer<typeof categorySchema>;

async function get(
  path: string,
  signal?: AbortSignal,
  acceptedStatuses: readonly number[] = [],
): Promise<Response> {
  const response = await fetch(`${env.VITE_SERVER_URL}${path}`, { signal });
  if (!response.ok && !acceptedStatuses.includes(response.status)) {
    throw new Error(`GET ${path} a répondu ${response.status}`);
  }
  return response;
}

export async function fetchEvents(query: string, signal?: AbortSignal) {
  const response = await get(`/events?${query}`, signal);
  const events = z.array(eventSchema).parse(await response.json());
  const total = Number.parseInt(response.headers.get("X-Total-Count") ?? "", 10);

  return { events, total: Number.isNaN(total) ? events.length : total };
}

export async function fetchMapEvents(query: string, signal?: AbortSignal): Promise<ApiEvent[]> {
  const response = await get(`/events/map?${query}`, signal);
  return z.array(eventSchema).parse(await response.json());
}

export async function fetchEvent(id: string, signal?: AbortSignal): Promise<EventDetail | null> {
  const response = await get(`/events/${encodeURIComponent(id)}`, signal, [404]);
  if (response.status === 404) return null;
  return eventDetailSchema.parse(await response.json());
}

export async function fetchCategories(signal?: AbortSignal): Promise<Category[]> {
  const response = await get("/categories", signal);
  return z.array(categorySchema).parse(await response.json());
}

export const categoriesQueryOptions = queryOptions({
  queryKey: ["categories"],
  queryFn: ({ signal }) => fetchCategories(signal),
  staleTime: Number.POSITIVE_INFINITY,
  meta: { silent: true },
});
