import { env } from "@EventsHub/env/web";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  BikeIcon,
  DramaIcon,
  LayoutGridIcon,
  ListIcon,
  type LucideIcon,
  MapIcon,
  MoonStarIcon,
  MusicIcon,
  PaletteIcon,
  SparklesIcon,
} from "lucide-react";
import { useSearchParams } from "react-router";

import { EventCard } from "@/components/event/event-card";
import { FiltersDialog } from "@/components/form/filters-dialog";
import { MapView } from "@/components/map/map-view";
import { CategoryTabs } from "@/components/navigation/category-tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toCardEvent } from "@/lib/card-event";
import { type ApiEvent, fetchCategories, fetchEvents } from "@/lib/events-api";
import {
  eventsQuery,
  type HomeFilters,
  type HomeView,
  nextPage,
  type Position,
  type Sort,
  PAGE_SIZE,
  readHomeSearch,
  readHomeView,
  TONIGHT,
  writeHomeSearch,
} from "@/lib/home-search";
import { plural } from "@/lib/plural";
import { pageWidth } from "@/lib/styles";
import { usePosition } from "@/lib/use-position";
import { cn } from "@/lib/utils";

const ALL = "all";
const grid = "grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  atelier: PaletteIcon,
  musique: MusicIcon,
  sport: BikeIcon,
  theatre: DramaIcon,
};

const FIXED_TABS = [
  { value: ALL, label: "Tout", icon: LayoutGridIcon },
  { value: TONIGHT, label: "Ce soir", icon: MoonStarIcon },
];

export function meta() {
  return [
    { title: "Événements - EventsHub" },
    { name: "description", content: "Tous les événements près de chez toi" },
  ];
}

function useHomeEvents(search: HomeFilters, position: Position | undefined) {
  const now = new Date();

  return useInfiniteQuery({
    queryKey: ["events", eventsQuery(search, now, 1, position)],
    queryFn: ({ pageParam, signal }) =>
      fetchEvents(eventsQuery(search, now, pageParam, position), signal),
    initialPageParam: 1,
    getNextPageParam: (_last, pages) => nextPage(pages),
    placeholderData: keepPreviousData,
    meta: { silent: true },
  });
}

function useCategoryTabs() {
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: ({ signal }) => fetchCategories(signal),
    staleTime: Number.POSITIVE_INFINITY,
    meta: { silent: true },
  });

  return [
    ...FIXED_TABS,
    ...(categories.data ?? []).map(({ slug, name }) => ({
      value: slug,
      label: name,
      icon: CATEGORY_ICONS[slug] ?? SparklesIcon,
    })),
  ];
}

function sortLabel({ pending, position }: ReturnType<typeof usePosition>) {
  if (pending) return "Recherche de ta position";
  return position ? "Triés par distance" : "Triés par date";
}

function CardSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="rounded-card rounded-bl-anchor aspect-[20/19]" />
      <Skeleton className="h-4 w-2/3 rounded-full" />
      <Skeleton className="h-3 w-1/2 rounded-full" />
    </div>
  );
}

function EventGrid({ events, busy }: Readonly<{ events: ApiEvent[]; busy: boolean }>) {
  return (
    <ul aria-busy={busy} className={cn(grid, "transition-opacity aria-busy:opacity-60")}>
      {events.map((event, index) => (
        <li
          key={event.id}
          className="animate-rise"
          style={{ animationDelay: `${(index % PAGE_SIZE) * 40}ms` }}
        >
          <EventCard event={toCardEvent(event)} />
        </li>
      ))}
    </ul>
  );
}

type LoadMoreProps = { remaining: number; loading: boolean; failed: boolean; onLoad: () => void };

function LoadMore({ remaining, loading, failed, onLoad }: Readonly<LoadMoreProps>) {
  return (
    <div className="flex flex-col items-center gap-3 pt-4">
      <p className="text-muted-foreground text-sm font-bold">
        Encore {remaining} {plural(remaining, "événement")} à découvrir
      </p>
      <Button variant="outline" disabled={loading} onClick={onLoad}>
        {loading ? "Chargement" : "Afficher plus"}
      </Button>
      {failed ? (
        <p role="alert" className="text-signal-text text-sm font-bold">
          Une erreur est survenue, réessaie.
        </p>
      ) : null}
    </div>
  );
}

function ViewToggle({ view, onToggle }: Readonly<{ view: HomeView; onToggle: () => void }>) {
  const [label, Icon] =
    view === "map" ? ["Afficher la liste", ListIcon] : ["Afficher la carte", MapIcon];
  return (
    <Button
      variant="inverse"
      onClick={onToggle}
      className={cn(
        "bottom-6 left-1/2 z-20 -translate-x-1/2",
        view === "map"
          ? "absolute transition-[opacity,visibility] duration-200 motion-reduce:transition-none group-has-[[data-map-busy]]/map:invisible group-has-[[data-map-busy]]/map:opacity-0"
          : "fixed",
      )}
    >
      {label}
      <Icon data-icon="inline-end" />
    </Button>
  );
}

function ListView({ search, onClear }: Readonly<{ search: HomeFilters; onClear: () => void }>) {
  const nearby = usePosition(search.sort === "distance");
  const events = useHomeEvents(search, nearby.position);
  const hasFilters = Object.values(search).some(Boolean);
  const list = events.data?.pages.flatMap((page) => page.events) ?? [];
  const total = events.data?.pages[0]?.total ?? 0;

  return (
    <main className={cn(pageWidth, "flex flex-col gap-6 py-8 pb-28")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h1
          aria-live="polite"
          className="font-display text-3xl font-extrabold text-balance md:text-4xl"
        >
          {events.data ? `${total} ${plural(total, "événement")}` : "Événements"}
          {search.city ? (
            <>
              {" à "}
              <span className="text-primary">{search.city}</span>
            </>
          ) : (
            " à venir"
          )}
        </h1>
        <div className="flex items-baseline gap-4">
          {nearby.denied ? (
            <p role="alert" className="text-signal-text text-sm font-bold">
              Position indisponible, triés par date
            </p>
          ) : (
            <p className="text-muted-foreground text-sm font-bold">{sortLabel(nearby)}</p>
          )}
          {hasFilters ? (
            <Button variant="link" size="sm" onClick={onClear}>
              Tout effacer
            </Button>
          ) : null}
        </div>
      </div>

      {events.isError && !events.data ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p>Une erreur est survenue pendant le chargement des événements.</p>
          <Button variant="outline" onClick={() => events.refetch()}>
            Réessayer
          </Button>
        </div>
      ) : null}

      {events.isPending ? (
        <div aria-hidden="true" className={grid}>
          {Array.from({ length: PAGE_SIZE }, (_, index) => (
            <CardSkeleton key={index} />
          ))}
        </div>
      ) : null}

      {events.data && list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-16 text-center">
          <p className="text-lg font-bold">Aucun événement ne correspond à ta recherche.</p>
          <p className="text-muted-foreground text-sm">
            Essaie une autre ville, une autre date ou une autre catégorie.
          </p>
        </div>
      ) : null}

      {list.length > 0 ? <EventGrid events={list} busy={events.isPlaceholderData} /> : null}

      {events.hasNextPage ? (
        <LoadMore
          remaining={total - list.length}
          loading={events.isFetchingNextPage}
          failed={events.isFetchNextPageError}
          onLoad={() => events.fetchNextPage()}
        />
      ) : null}
    </main>
  );
}

export default function Home() {
  const [params, setParams] = useSearchParams();
  const search = readHomeSearch(params);
  const view = readHomeView(params);
  const tabs = useCategoryTabs();

  const onCategory = (category: string) =>
    setParams(
      writeHomeSearch({ ...search, category: category === ALL ? undefined : category }, view),
    );
  const onSort = (sort: Sort) =>
    setParams(writeHomeSearch({ ...search, sort: sort === "distance" ? sort : undefined }, view));
  const clearAll = () => setParams(writeHomeSearch({}, view));
  const toggleView = () => setParams(writeHomeSearch(search, view === "map" ? "list" : "map"));

  return (
    <div className="flex min-h-0 flex-col">
      <div className="bg-card border-b">
        <div className={cn(pageWidth, "flex items-center gap-4")}>
          <CategoryTabs
            categories={tabs}
            value={search.category ?? ALL}
            onValueChange={onCategory}
            className="min-w-0 flex-1"
          />
          <FiltersDialog sort={search.sort ?? "date"} onApply={onSort} />
        </div>
      </div>

      {view === "map" ? (
        <main className="group/map relative min-h-0 flex-1">
          <h1 className="sr-only">Carte des événements</h1>
          <ViewToggle view={view} onToggle={toggleView} />
          <MapView token={env.VITE_MAPBOX_TOKEN} search={search} />
        </main>
      ) : (
        <>
          <ViewToggle view={view} onToggle={toggleView} />
          <ListView search={search} onClear={clearAll} />
        </>
      )}
    </div>
  );
}
