import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { lastEventsUrl, stubApi } from "@/__tests__/stub-api";
import type { HomeFilters } from "@/lib/home-search";
import type { BoundingBox } from "@/lib/map-bounds";

import type { MapEventPin } from "./event-map";
import { MapView } from "./map-view";

const VALENCE: BoundingBox = [4.8, 44.9, 5, 45];

vi.mock("./event-map", () => ({
  default: function FakeMap({
    events,
    focus,
    onAreaChange,
  }: {
    events: MapEventPin[];
    focus?: BoundingBox;
    onAreaChange: (box: BoundingBox) => void;
  }) {
    useEffect(() => onAreaChange(VALENCE), [onAreaChange]);
    return (
      <ul aria-label={focus ? `Cadrée sur ${focus.join(",")}` : "Carte"}>
        {events.map((event) => (
          <li key={event.id}>{event.name}</li>
        ))}
      </ul>
    );
  },
}));

function stubGeocoder(features: unknown[], status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) =>
      Promise.resolve(
        url.includes("mapbox")
          ? new Response(JSON.stringify({ features }), { status })
          : new Response("[]"),
      ),
    ),
  );
}

function renderMap(search: HomeFilters = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MapView token="pk.test" search={search} />
    </QueryClientProvider>,
  );
}

describe("MapView", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("demande les événements de la zone visible avec les filtres de la recherche", async () => {
    const fetchMock = stubApi();

    renderMap({ category: "musique" });

    await waitFor(() => {
      expect(decodeURIComponent(lastEventsUrl(fetchMock) ?? "")).toContain(
        "/events/map?bbox=4.8,44.9,5,45&category=musique",
      );
    });
  });

  it("prévient quand la zone contient trop d'événements pour tous les afficher", async () => {
    stubApi({
      events: Array.from({ length: 500 }, (_, index) => ({
        id: String(index),
        name: `Concert ${index}`,
        startDate: "2026-12-05T20:00:00Z",
        latitude: 44.93,
        longitude: 4.89,
      })),
    });

    renderMap();

    expect(
      await screen.findByText("Trop d'événements ici : zoomez pour tous les voir"),
    ).toBeInTheDocument();
  });

  it("se place sur la ville cherchée", async () => {
    stubGeocoder([
      { geometry: { coordinates: [4.83, 45.77] }, properties: { bbox: [4.77, 45.7, 4.9, 45.81] } },
    ]);

    renderMap({ city: "Lyon" });

    expect(
      await screen.findByRole("list", { name: "Cadrée sur 4.77,45.7,4.9,45.81" }),
    ).toBeInTheDocument();
  });

  it("prévient quand la ville est introuvable", async () => {
    stubGeocoder([]);

    renderMap({ city: "Zzzz" });

    expect(await screen.findByText("Ville introuvable sur la carte : Zzzz")).toBeInTheDocument();
  });

  it("prévient quand la ville n'a pas pu être placée", async () => {
    stubGeocoder([], 403);

    renderMap({ city: "Lyon" });

    expect(await screen.findByText("Impossible de placer la carte sur Lyon")).toBeInTheDocument();
  });

  it("écarte les événements sans coordonnées", async () => {
    stubApi({
      events: [
        {
          id: "1",
          name: "Concert au Cargo",
          startDate: "2026-12-05T20:00:00Z",
          latitude: 44.93,
          longitude: 4.89,
        },
        {
          id: "2",
          name: "Atelier sans adresse",
          startDate: "2026-12-06T20:00:00Z",
          latitude: null,
          longitude: null,
        },
      ],
    });

    renderMap();

    expect(await screen.findByText("Concert au Cargo")).toBeInTheDocument();
    expect(screen.queryByText("Atelier sans adresse")).not.toBeInTheDocument();
  });

  it("prévient quand la zone n'a pas pu être chargée", async () => {
    stubApi({ status: 500 });

    renderMap();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Les événements de cette zone n'ont pas pu être chargés.",
    );
  });
});
