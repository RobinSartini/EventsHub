import prisma from "@EventsHub/db";

import type {
  CreateEventBody,
  EventDates,
  EventFilters,
  EventWhere,
  ListEventsQuery,
  MapEventsQuery,
  OrganizerEventBody,
  Position,
  UpdateEventBody,
} from "@/types/events";

import { badRequest, forbidden, notFound } from "@/errors";
import { remainingSeats } from "@/lib/seats";
import * as categoryService from "@/services/categories";
import { eventSelect } from "@/services/selects";

function keywordFilter(term: string): EventWhere {
  const match = { contains: term, mode: "insensitive" } as const;
  return {
    OR: [
      { name: match },
      { description: match },
      { location: match },
      { city: match },
      { category: { is: { name: match } } },
    ],
  };
}

function eventFilters({
  q,
  category,
  from,
  to,
  city,
  accessible,
  kidFriendly,
  maxPriceCents,
}: EventFilters): EventWhere {
  return {
    status: "published",
    ...(q && { AND: q.split(/\s+/).map(keywordFilter) }),
    ...(category && { category: { is: { OR: [{ slug: category }, { id: category }] } } }),
    ...(city && { city: { equals: city, mode: "insensitive" } }),
    ...(accessible && { isAccessible: true }),
    ...(kidFriendly && { isKidFriendly: true }),
    ...(maxPriceCents !== undefined && { priceCents: { lte: maxPriceCents } }),
    ...((from || to) && {
      startDate: {
        ...(from && { gte: from }),
        ...(to && { lte: to }),
      },
    }),
  };
}

const EARTH_RADIUS_KM = 6371;

function distanceKm(from: Position, latitude: number | null, longitude: number | null) {
  if (latitude === null || longitude === null) {
    return null;
  }
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const a =
    Math.sin(rad(latitude - from.lat) / 2) ** 2 +
    Math.cos(rad(from.lat)) *
      Math.cos(rad(latitude)) *
      Math.sin(rad(longitude - from.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

// shortcut: sorts every matching event in memory, move the ORDER BY to SQL (PostGIS) past ~10k events
async function pageAround(
  where: EventWhere,
  from: Position,
  { sort, radius, page, pageSize }: ListEventsQuery,
) {
  const candidates = await prisma.event.findMany({
    where,
    select: { id: true, latitude: true, longitude: true, startDate: true },
  });
  const matches = candidates
    .map((event) => ({ ...event, distance: distanceKm(from, event.latitude, event.longitude) }))
    .filter(
      (event) => radius === undefined || (event.distance !== null && event.distance <= radius),
    )
    .sort(
      (a, b) =>
        (sort === "distance" ? (a.distance ?? Infinity) - (b.distance ?? Infinity) : 0) ||
        a.startDate.getTime() - b.startDate.getTime() ||
        a.id.localeCompare(b.id),
    );
  const ids = matches.slice((page - 1) * pageSize, page * pageSize).map((event) => event.id);

  const events = await prisma.event.findMany({ where: { id: { in: ids } }, select: eventSelect });
  const byId = new Map(events.map((event) => [event.id, event]));
  return { events: ids.flatMap((id) => byId.get(id) ?? []), total: matches.length };
}

async function pageByDate(where: EventWhere, page: number, pageSize: number) {
  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy: [{ startDate: "asc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: eventSelect,
    }),
    prisma.event.count({ where }),
  ]);
  return { events, total };
}

export async function list(query: ListEventsQuery) {
  const { page, pageSize, sort, lat, lng, radius } = query;
  const where = eventFilters(query);
  const from = lat !== undefined && lng !== undefined ? { lat, lng } : undefined;

  const { events, total } =
    from && (sort === "distance" || radius !== undefined)
      ? await pageAround(where, from, query)
      : await pageByDate(where, page, pageSize);

  const items = from
    ? events.map((event) => ({
        ...event,
        distanceKm: distanceKm(from, event.latitude, event.longitude),
      }))
    : events;
  return { items, total };
}

export async function listInArea(query: MapEventsQuery) {
  const [minLng, minLat, maxLng, maxLat] = query.bbox;
  return prisma.event.findMany({
    where: {
      ...eventFilters(query),
      latitude: { gte: minLat, lte: maxLat },
      longitude: { gte: minLng, lte: maxLng },
    },
    orderBy: [{ startDate: "asc" }, { id: "asc" }],
    take: 500,
    select: eventSelect,
  });
}

export async function show(id: string) {
  const [event, taken] = await Promise.all([
    prisma.event.findUnique({ where: { id }, select: eventSelect }),
    prisma.ticket.count({ where: { eventId: id } }),
  ]);
  if (!event) {
    throw notFound("Event");
  }
  return { ...event, remainingSeats: remainingSeats(event.capacity, taken) };
}

export async function findOwn(id: string, userId: string) {
  const event = await prisma.event.findUnique({
    where: { id },
    select: { organizerId: true, startDate: true, endDate: true },
  });
  if (!event) {
    throw notFound("Event");
  }
  if (event.organizerId !== userId) {
    throw forbidden();
  }
  return event;
}

export async function checkUpdate(data: UpdateEventBody, existing: EventDates) {
  const start = new Date(data.startDate ?? existing.startDate);
  const end = data.endDate === undefined ? existing.endDate : data.endDate;
  if (end && new Date(end) < start) {
    throw badRequest("endDate must be after startDate");
  }
  if (data.categoryId) {
    await categoryService.assertExists(data.categoryId);
  }
}

export async function update(id: string, organizerId: string, data: OrganizerEventBody) {
  await checkUpdate(data, await findOwn(id, organizerId));
  return prisma.event.update({ where: { id }, data, select: eventSelect });
}

export async function cancel(id: string, organizerId: string) {
  await findOwn(id, organizerId);
  return prisma.event.update({
    where: { id },
    data: { status: "cancelled" },
    select: eventSelect,
  });
}

export async function create(organizerId: string, data: CreateEventBody) {
  if (data.categoryId) {
    await categoryService.assertExists(data.categoryId);
  }

  return prisma.event.create({
    data: { ...data, organizerId },
    select: eventSelect,
  });
}
