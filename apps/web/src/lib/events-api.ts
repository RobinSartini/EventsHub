import { env } from "@EventsHub/env/web";
import { z } from "zod";

const eventSchema = z.object({
  id: z.string(),
  name: z.string(),
  startDate: z.string(),
  location: z.string().optional(),
  city: z.string().optional(),
  priceCents: z.number().int().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  status: z.enum(["published", "cancelled"]).optional(),
  distanceKm: z.number().nullable().optional(),
});

const categorySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
});

export type ApiEvent = z.infer<typeof eventSchema>;
type Category = z.infer<typeof categorySchema>;

async function get(path: string, signal?: AbortSignal): Promise<Response> {
  const response = await fetch(`${env.VITE_SERVER_URL}${path}`, { signal });
  if (!response.ok) throw new Error(`GET ${path} a répondu ${response.status}`);
  return response;
}

export async function fetchEvents(query: string, signal?: AbortSignal) {
  const response = await get(`/events?${query}`, signal);
  const events = z.array(eventSchema).parse(await response.json());
  const total = Number.parseInt(response.headers.get("X-Total-Count") ?? "", 10);

  return { events, total: Number.isNaN(total) ? events.length : total };
}

export async function fetchMapEvents(bbox: string, signal?: AbortSignal): Promise<ApiEvent[]> {
  const response = await get(`/events/map?bbox=${bbox}`, signal);
  return z.array(eventSchema).parse(await response.json());
}

export async function fetchCategories(signal?: AbortSignal): Promise<Category[]> {
  const response = await get("/categories", signal);
  return z.array(categorySchema).parse(await response.json());
}
