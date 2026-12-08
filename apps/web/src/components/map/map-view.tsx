import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useMemo, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { toCardEvent } from "@/lib/card-event";
import { type ApiEvent, fetchMapEvents } from "@/lib/events-api";
import { toBbox } from "@/lib/map-bounds";
import { cn } from "@/lib/utils";

import type { MapEventPin } from "./event-map";

const EventMap = lazy(() => import("./event-map"));

const ZONE_FRESHNESS = 60_000;

const notice =
  "bg-card shadow-float absolute top-4 left-1/2 z-10 -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-bold whitespace-nowrap";

function toPins(events: readonly ApiEvent[] = []): MapEventPin[] {
  return events.flatMap((event) =>
    event.latitude == null || event.longitude == null
      ? []
      : [{ ...toCardEvent(event), latitude: event.latitude, longitude: event.longitude }],
  );
}

function MapView({ token }: Readonly<{ token?: string }>) {
  const [bbox, setBbox] = useState<string>();
  const events = useQuery({
    queryKey: ["events", "map", bbox],
    queryFn: ({ signal }) => fetchMapEvents(bbox ?? "", signal),
    enabled: bbox !== undefined,
    staleTime: ZONE_FRESHNESS,
    placeholderData: keepPreviousData,
    meta: { silent: true },
  });
  const pins = useMemo(() => toPins(events.data), [events.data]);
  const empty = events.isSuccess && pins.length === 0;

  if (!token) {
    return <p role="alert">La carte n'est pas disponible pour le moment.</p>;
  }

  return (
    <section aria-label="Carte des événements" className="group/zone relative size-full">
      <Suspense fallback={<Skeleton className="size-full rounded-none" />}>
        <EventMap token={token} events={pins} onAreaChange={(box) => setBbox(toBbox(box))} />
      </Suspense>
      {events.isError ? (
        <p role="alert" className={notice}>
          Les événements de cette zone n'ont pas pu être chargés.
        </p>
      ) : (
        <p
          role="status"
          className={empty ? cn(notice, "group-has-[[data-map-busy]]/zone:invisible") : "sr-only"}
        >
          {empty ? "Aucun événement dans cette zone" : null}
        </p>
      )}
    </section>
  );
}

export { MapView };
