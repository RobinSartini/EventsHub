import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

import EventDetailPage from "@/routes/events.$id";

import { CATEGORIES } from "./stub-api";

vi.mock("sonner", () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

const CONCERT = {
  id: "evt_1",
  name: "Concert Jazz",
  organizerId: "o1",
  startDate: "2026-11-28T20:00:00Z",
  endDate: "2026-11-29T02:00:00Z",
  location: "Le Cargo",
  city: "Valence",
  priceCents: 1200,
  description: "Une soirée jazz.",
  categoryId: "c1",
  capacity: 100,
  remainingSeats: 18,
  isAccessible: true,
  isKidFriendly: false,
  status: "published",
};

const plain = (text: string | null) => (text ?? "").replaceAll(/\s/g, " ");

const OTHERS = [
  CONCERT,
  { ...CONCERT, id: "evt_2", name: "Bal Néon" },
  { ...CONCERT, id: "evt_3", name: "Autre orga", organizerId: "o2" },
];

function stubEvent(body: unknown, status = 200) {
  const fetchMock = vi.fn((url: string) => {
    if (url.endsWith("/categories"))
      return Promise.resolve(new Response(JSON.stringify(CATEGORIES)));
    if (url.includes("/events?")) return Promise.resolve(new Response(JSON.stringify(OTHERS)));
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderPage(id = "evt_1") {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter initialEntries={[`/events/${id}`]}>
      <QueryClientProvider client={queryClient}>
        <Routes>
          <Route path="/events/:id" element={<EventDetailPage />} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return queryClient;
}

function stubClipboard(clipboard: Partial<Clipboard> | undefined) {
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
}

const booking = () => screen.getByRole("region", { name: "Réservation" });

describe("US-07 – Voir la fiche d'un événement", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("appelle GET /events/{id} et affiche l'en-tête de la maquette", async () => {
    const fetchMock = stubEvent(CONCERT);

    renderPage();

    const title = await screen.findByRole("heading", { level: 1, name: "Concert Jazz" });
    expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/events\/evt_1$/);
    const subtitle = title.nextElementSibling as HTMLElement;
    expect(await within(subtitle).findByText(/^Musique/)).toBeInTheDocument();
    expect(subtitle).toHaveTextContent("Musique · Le Cargo, Valence · Sam. 28 nov · 21:00");
    expect(within(subtitle).getByRole("link", { name: "Le Cargo, Valence" })).toHaveAttribute(
      "href",
      "#lieu",
    );
    expect(screen.getByRole("button", { name: "Partager" })).toBeInTheDocument();
  });

  it("affiche les sections de la fiche, PMR venant de l'API", async () => {
    stubEvent(CONCERT);

    renderPage();

    await screen.findByRole("heading", { level: 1, name: "Concert Jazz" });
    for (const name of ["À propos", "Programme", "Sur place", "Le lieu"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getByText("Une soirée jazz.")).toBeInTheDocument();
    expect(screen.getByText("Accès PMR")).toBeInTheDocument();
    expect(screen.queryByText("Adapté aux enfants")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Itinéraire" })).toHaveAttribute(
      "href",
      expect.stringContaining("destination=Le%20Cargo%2C%20Valence"),
    );
  });

  it("affiche les avis, « Bon à savoir » et les autres événements de l'organisateur", async () => {
    stubEvent(CONCERT);

    renderPage();

    await screen.findByRole("heading", { level: 1, name: "Concert Jazz" });
    expect(
      screen.getByRole("heading", { level: 2, name: "★ 4,8 · 126 avis sur l'organisateur" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Voir les 126 avis" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Bon à savoir" })).toBeInTheDocument();
    expect(screen.getByText("Accessibilité")).toBeInTheDocument();

    const same = await screen.findByRole("region", { name: "Du même organisateur" });
    expect(within(same).getByRole("link", { name: "Bal Néon" })).toHaveAttribute(
      "href",
      "/events/evt_2",
    );
    expect(within(same).queryByText("Concert Jazz")).not.toBeInTheDocument();
    expect(within(same).queryByText("Autre orga")).not.toBeInTheDocument();
  });

  it("affiche la carte de réservation avec le prix, les places et le total", async () => {
    stubEvent(CONCERT);

    renderPage();

    await screen.findByRole("heading", { level: 1, name: "Concert Jazz" });
    const card = booking();
    expect(plain(card.textContent)).toContain("12 € par personne");
    expect(within(card).getByText("18 places restantes")).toBeInTheDocument();
    expect(within(card).getByText("Sam. 28 nov")).toBeInTheDocument();
    expect(within(card).getByText("21:00 – 03:00")).toBeInTheDocument();
    expect(plain(within(card).getByText("Total").nextElementSibling?.textContent ?? "")).toBe(
      "12,45 €",
    );
  });

  it("Réserver n'est pas encore branché : un message le signale", async () => {
    stubEvent(CONCERT);
    renderPage();

    await screen.findByRole("heading", { level: 1, name: "Concert Jazz" });
    await userEvent.click(within(booking()).getByRole("button", { name: "Réserver" }));

    expect(toast.info).toHaveBeenCalledWith("La réservation arrive bientôt.");
  });

  it("affiche un événement annulé avec un bandeau et sans réservation possible", async () => {
    stubEvent({ ...CONCERT, status: "cancelled" });

    renderPage();

    expect(await screen.findByRole("status")).toHaveTextContent("Événement annulé");
    expect(within(booking()).getByRole("button", { name: "Événement annulé" })).toBeDisabled();
    expect(screen.queryByText("18 places restantes")).not.toBeInTheDocument();
  });

  it("désactive la réservation quand l'événement est complet", async () => {
    stubEvent({ ...CONCERT, remainingSeats: 0 });

    renderPage();

    await screen.findByRole("heading", { level: 1, name: "Concert Jazz" });
    expect(within(booking()).getByRole("button", { name: "Complet" })).toBeDisabled();
    expect(within(booking()).getByRole("combobox", { name: "Billets" })).toHaveAttribute(
      "data-disabled",
    );
  });

  it("garde la fiche affichée quand un rechargement en arrière-plan échoue", async () => {
    stubEvent(CONCERT);
    const queryClient = renderPage();
    await screen.findByRole("heading", { level: 1, name: "Concert Jazz" });

    stubEvent({ success: false, status: 500, error: "Internal Server Error" }, 500);
    await queryClient.refetchQueries({ queryKey: ["events", "detail"] });

    await waitFor(() =>
      expect(queryClient.getQueryState(["events", "detail", "evt_1"])?.status).toBe("error"),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Concert Jazz" })).toBeVisible();
  });

  it("n'affiche pas « Gratuit » quand le prix n'est pas renseigné", async () => {
    const { priceCents: _, ...withoutPrice } = CONCERT;
    stubEvent(withoutPrice);

    renderPage();

    await screen.findByRole("heading", { level: 1, name: "Concert Jazz" });
    expect(within(booking()).queryByText("Gratuit")).not.toBeInTheDocument();
    expect(within(booking()).queryByText("Total")).not.toBeInTheDocument();
  });

  it("copie le lien quand le partage natif n'existe pas", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    stubClipboard({ writeText });
    stubEvent(CONCERT);
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Partager" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Lien copié"));
    expect(writeText).toHaveBeenCalledWith(globalThis.location.href);
  });

  it("prévient quand le lien ne peut pas être copié", async () => {
    stubClipboard(undefined);
    stubEvent(CONCERT);
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Partager" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Impossible de partager le lien."),
    );
  });

  it("404 – affiche « Événement introuvable »", async () => {
    stubEvent({ success: false, status: 404, error: "Event not found" }, 404);

    renderPage("inconnu");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Événement introuvable" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Voir tous les événements" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("500 – affiche une erreur avec un bouton pour réessayer", async () => {
    stubEvent({ success: false, status: 500, error: "Internal Server Error" }, 500);

    renderPage();

    expect((await screen.findByRole("alert")).textContent).toMatch(/erreur/i);
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });

  it("refuse une réponse qui ne suit pas le contrat", async () => {
    stubEvent({ id: "evt_1" });

    renderPage();

    expect((await screen.findByRole("alert")).textContent).toMatch(/erreur/i);
  });
});
