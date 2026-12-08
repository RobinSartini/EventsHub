import type prisma from "@EventsHub/db";
import { z } from "zod";

const MAX_CAPACITY = 100_000;
const MAX_PRICE_CENTS = 1_000_000;

const dateOrDateTime = z.iso.date().or(z.iso.datetime({ offset: true }));
const isDateOnly = (value: string) => value.length === 10;
const booleanFlag = z
  .enum(["true", "false"])
  .transform((value) => value === "true")
  .optional();

const searchFilters = {
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => value || undefined),
  category: z.string().trim().min(1).max(100).optional(),
  from: dateOrDateTime
    .transform((value) => new Date(isDateOnly(value) ? `${value}T00:00:00.000Z` : value))
    .optional(),
  to: dateOrDateTime
    .transform((value) => new Date(isDateOnly(value) ? `${value}T23:59:59.999Z` : value))
    .optional(),
};

const fromNotAfterTo = (query: { from?: Date; to?: Date }) =>
  !query.from || !query.to || query.from <= query.to;
const fromAfterTo = { message: "from must be before or equal to to", path: ["to"] };

export const listEventsQuery = z
  .object({
    ...searchFilters,
    city: z.string().trim().min(1).max(100).optional(),
    sort: z.enum(["date", "distance"]).default("date"),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radius: z.coerce.number().min(1).max(100).optional(),
    accessible: booleanFlag,
    kidFriendly: booleanFlag,
    maxPriceCents: z.coerce.number().int().min(0).max(MAX_PRICE_CENTS).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(12),
  })
  .refine(fromNotAfterTo, fromAfterTo)
  .refine((query) => (query.lat === undefined) === (query.lng === undefined), {
    message: "lat and lng go together",
    path: ["lng"],
  })
  .refine((query) => query.sort !== "distance" || query.lat !== undefined, {
    message: "sort=distance requires lat and lng",
    path: ["sort"],
  })
  .refine((query) => query.radius === undefined || query.lat !== undefined, {
    message: "radius requires lat and lng",
    path: ["radius"],
  });

export type ListEventsQuery = z.infer<typeof listEventsQuery>;

const longitude = z.number().min(-180).max(180);
const latitude = z.number().min(-90).max(90);

export const mapEventsQuery = z
  .object({
    bbox: z
      .string()
      .transform((value) =>
        value.split(",").map((part) => (part.trim() ? Number(part) : Number.NaN)),
      )
      .pipe(z.tuple([longitude, latitude, longitude, latitude]))
      .refine(([minLng, minLat, maxLng, maxLat]) => minLng <= maxLng && minLat <= maxLat, {
        message: "bbox minimums must not exceed maximums",
      }),
    ...searchFilters,
  })
  .refine(fromNotAfterTo, fromAfterTo);

export type Event = {
  id: string;
  name: string;
  description: string | null;
  categoryId: string | null;
  organizerId: string;
  startDate: string;
  endDate: string | null;
  location: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  capacity: number | null;
  status: "published" | "cancelled";
  priceCents: number;
  isAccessible: boolean;
  isKidFriendly: boolean;
  createdAt: string;
  updatedAt: string;
  distanceKm?: number | null;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
};

export const eventStatuses = ["published", "cancelled"] as const;

export const createEventBody = z
  .object({
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(5000).nullable().optional(),
    categoryId: z.string().min(1).nullable().optional(),
    startDate: z.iso.datetime({ offset: true }),
    endDate: z.iso.datetime({ offset: true }).nullable().optional(),
    location: z.string().trim().min(1).max(200),
    city: z.string().trim().min(1).max(100),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    capacity: z.number().int().min(1).max(MAX_CAPACITY).nullable().optional(),
    priceCents: z.number().int().min(0).max(MAX_PRICE_CENTS).optional(),
    isAccessible: z.boolean().optional(),
    isKidFriendly: z.boolean().optional(),
  })
  .strict()
  .refine((body) => !body.endDate || new Date(body.endDate) >= new Date(body.startDate), {
    message: "endDate must be after startDate",
    path: ["endDate"],
  })
  .refine((body) => (body.latitude == null) === (body.longitude == null), {
    message: "latitude and longitude go together",
    path: ["longitude"],
  });

export const listAdminEventsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const editableEventFields = z
  .object({
    name: z.string().trim().min(1).optional(),
    description: z.string().trim().nullable().optional(),
    categoryId: z.string().min(1).nullable().optional(),
    startDate: z.iso.datetime({ offset: true }).optional(),
    endDate: z.iso.datetime({ offset: true }).nullable().optional(),
    location: z.string().trim().min(1).optional(),
    city: z.string().trim().min(1).optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    capacity: z.number().int().min(1).max(MAX_CAPACITY).nullable().optional(),
    priceCents: z.number().int().min(0).max(MAX_PRICE_CENTS).optional(),
    isAccessible: z.boolean().optional(),
    isKidFriendly: z.boolean().optional(),
  })
  .strict();

const hasAField = (body: object) => Object.keys(body).length > 0;

export const updateEventBody = editableEventFields
  .extend({ status: z.enum(eventStatuses).optional() })
  .refine(hasAField, { message: "Provide at least one field" });

export const organizerEventBody = editableEventFields.refine(hasAField, {
  message: "Provide at least one field",
});

export type ListAdminEventsQuery = z.infer<typeof listAdminEventsQuery>;
export type UpdateEventBody = z.infer<typeof updateEventBody>;

export type AdminEvent = {
  id: string;
  name: string;
  description: string | null;
  categoryId: string | null;
  organizerId: string;
  startDate: string;
  endDate: string | null;
  location: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  capacity: number | null;
  status: (typeof eventStatuses)[number];
  priceCents: number;
  isAccessible: boolean;
  isKidFriendly: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MapEventsQuery = z.infer<typeof mapEventsQuery>;
export type EventFilters = Partial<ListEventsQuery>;
export type CreateEventBody = z.infer<typeof createEventBody>;
export type EventWhere = NonNullable<
  NonNullable<Parameters<typeof prisma.event.findMany>[0]>["where"]
>;
export type Position = { lat: number; lng: number };
export type OrganizerEventBody = z.infer<typeof organizerEventBody>;
export type EventDates = { startDate: Date; endDate: Date | null };
