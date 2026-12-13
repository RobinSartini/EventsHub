import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useMemo, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { toCardEvent } from "@/lib/card-event";
import { fetchCityBounds } from "@/lib/city-bounds";
import { type ApiEvent, fetchMapEvents } from "@/lib/events-api";
import { type HomeFilters, mapQuery } from "@/lib/home-search";
import { toBbox } from "@/lib/map-bounds";
import { cn } from "@/lib/utils";

import type { MapEventPin } from "./event-map";

const EventMap = lazy(() => import("./event-map"));

const ZONE_FRESHNESS = 60_000;
const ZONE_LIMIT = 500;

const notice =
  "bg-card shadow-float absolute top-4 left-1/2 z-10 -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-bold whitespace-nowrap";

function toPins(events: readonly ApiEvent[] = []): MapEventPin[] {
  return events.flatMap((event) =>
    event.latitude == null || event.longitude == null
      ? []
      : [{ ...toCardEvent(event), latitude: event.latitude, longitude: event.longitude }],
  );
}

function zoneStatus(events: readonly ApiEvent[] | undefined, pins: readonly MapEventPin[]) {
  if (events === undefined) return undefined;
  if (events.length >= ZONE_LIMIT) return "Trop d'événements ici : zoomez pour tous les voir";
  if (pins.length === 0) return "Aucun événement dans cette zone";
  return undefined;
}

function cityStatus(name: string | undefined, city: { data?: unknown; isError: boolean }) {
  if (city.isError) return `Impossible de placer la carte sur ${name}`;
  if (city.data === null) return `Ville introuvable sur la carte : ${name}`;
  return undefined;
}

type MapViewProps = { token?: string; search: HomeFilters };

function MapView({ token, search }: Readonly<MapViewProps>) {
  const [bbox, setBbox] = useState<string>();
  const query = bbox === undefined ? undefined : mapQuery(search, new Date(), bbox);
  const events = useQuery({
    queryKey: ["events", "map", query],
    queryFn: ({ signal }) => fetchMapEvents(query ?? "", signal),
    enabled: query !== undefined,
    staleTime: ZONE_FRESHNESS,
    placeholderData: keepPreviousData,
    meta: { silent: true },
  });
  const pins = useMemo(() => toPins(events.data), [events.data]);
  const city = useQuery({
    queryKey: ["city", search.city],
    queryFn: ({ signal }) => fetchCityBounds(search.city ?? "", token ?? "", signal),
    enabled: Boolean(search.city && token),
    staleTime: Infinity,
    meta: { silent: true },
  });
  const status = cityStatus(search.city, city) ?? zoneStatus(events.data, pins);

  if (!token) {
    return <p role="alert">La carte n'est pas disponible pour le moment.</p>;
  }

  return (
    <section aria-label="Carte des événements" className="group/zone relative size-full">
      <Suspense fallback={<Skeleton className="size-full rounded-none" />}>
        <EventMap
          token={token}
          events={pins}
          focus={city.data ?? undefined}
          onAreaChange={(box) => setBbox(toBbox(box))}
        />
      </Suspense>
      {events.isError ? (
        <p role="alert" className={notice}>
          Les événements de cette zone n'ont pas pu être chargés.
        </p>
      ) : (
        <p
          role="status"
          className={status ? cn(notice, "group-has-[[data-map-busy]]/zone:invisible") : "sr-only"}
        >
          {status}
        </p>
      )}
    </section>
  );
}

export { MapView };
