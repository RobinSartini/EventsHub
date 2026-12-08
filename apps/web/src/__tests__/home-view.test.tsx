import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import Home from "@/routes/_index";

import { lastEventsUrl, stubApi } from "./stub-api";

vi.mock("@/components/map/map-view", () => ({
  MapView: () => <section aria-label="Carte des événements" />,
}));

const events = [
  { id: "1", name: "Concert Jazz", organizerId: "o1", startDate: "2026-12-05T20:00:00Z" },
];

function renderHome(url = "/") {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    user: userEvent.setup(),
    ...render(
      <MemoryRouter initialEntries={[url]}>
        <QueryClientProvider client={queryClient}>
          <Home />
        </QueryClientProvider>
      </MemoryRouter>,
    ),
  };
}

describe("US-09 - Voir les événements sur une carte", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should show the map when asked", async () => {
    stubApi({ events });
    const { user } = renderHome();

    await user.click(screen.getByRole("button", { name: "Afficher la carte" }));

    expect(screen.getByRole("region", { name: "Carte des événements" })).toBeInTheDocument();
  });

  it("should go back to the list from the map", async () => {
    stubApi({ events });
    const { user } = renderHome("/?vue=carte");

    await user.click(screen.getByRole("button", { name: "Afficher la liste" }));

    expect(await screen.findByRole("link", { name: "Concert Jazz" })).toBeInTheDocument();
  });

  it("should not load the list behind the map", async () => {
    const fetchMock = stubApi({ events });

    renderHome("/?vue=carte");
    await screen.findByRole("radio", { name: "Musique" });

    expect(lastEventsUrl(fetchMock)).toBeUndefined();
  });

  it("should stay on the map when a category is picked", async () => {
    stubApi({ events });
    const { user } = renderHome("/?vue=carte");

    await user.click(await screen.findByRole("radio", { name: "Musique" }));

    expect(screen.getByRole("region", { name: "Carte des événements" })).toBeInTheDocument();
  });
});
