import { describe, expect, it } from "vitest";

import {
  accessibilityTextOf,
  amenitiesOf,
  availabilityOf,
  bottomBarOf,
  coordinateOf,
  directionsUrl,
  maxTicketsOf,
  orderOf,
  ticketCountOf,
  remainingSeatsLabel,
  sameOrganizerEvents,
  seatsStatusOf,
} from "./event-detail";
import { formatPrice } from "./format-price";

const EVENT = { id: "e1", name: "Nuit Fluo", organizerId: "o1", startDate: "2026-11-28T20:00:00Z" };

describe("places restantes", () => {
  it("affiche les places restantes comme la maquette", () => {
    expect(remainingSeatsLabel(18)).toBe("18 places restantes");
    expect(remainingSeatsLabel(1)).toBe("1 place restante");
    expect(remainingSeatsLabel(0)).toBe("Complet");
    expect(remainingSeatsLabel(null)).toBeNull();
  });

  it("signale l'annulation avant les places", () => {
    expect(seatsStatusOf({ ...EVENT, status: "cancelled", remainingSeats: 3 })).toBe(
      "Événement annulé",
    );
    expect(availabilityOf({ ...EVENT, status: "cancelled" })).toBe("cancelled");
    expect(availabilityOf({ ...EVENT, remainingSeats: 0 })).toBe("full");
    expect(availabilityOf({ ...EVENT, remainingSeats: null })).toBe("open");
  });
});

describe("bottomBarOf", () => {
  it("affiche le prix et les places restantes", () => {
    expect(bottomBarOf({ ...EVENT, priceCents: 1200, remainingSeats: 18 })).toEqual({
      price: formatPrice(12),
      status: "18 places restantes",
    });
  });

  it("disparaît sans prix ni places", () => {
    expect(bottomBarOf(EVENT)).toBeNull();
  });
});

describe("commande", () => {
  it("borne le nombre de billets aux places restantes", () => {
    expect(maxTicketsOf({ ...EVENT, remainingSeats: 3 })).toBe(3);
    expect(maxTicketsOf({ ...EVENT, remainingSeats: null })).toBe(10);
    expect(maxTicketsOf({ ...EVENT, remainingSeats: 0 })).toBe(0);
  });

  it("ramène les billets choisis dans la limite quand les places baissent", () => {
    expect(ticketCountOf(5, 2)).toBe(2);
    expect(ticketCountOf(3, 10)).toBe(3);
    expect(ticketCountOf(1, 0)).toBe(1);
  });

  it("ajoute les frais de service aux billets payants seulement", () => {
    expect(orderOf(1200, 2)).toEqual({ ticketsCents: 2400, feesCents: 90, totalCents: 2490 });
    expect(orderOf(0, 2)).toEqual({ ticketsCents: 0, feesCents: 0, totalCents: 0 });
  });
});

describe("amenitiesOf", () => {
  it("insère PMR et enfants selon l'API, dans l'ordre de la maquette", () => {
    expect(amenitiesOf({ ...EVENT, isAccessible: true, isKidFriendly: true })).toEqual([
      "bar",
      "cloakroom",
      "accessible",
      "shuttle",
      "quiet",
      "contactless",
      "kids",
    ]);
    expect(amenitiesOf(EVENT)).not.toContain("accessible");
  });
});

describe("lieu", () => {
  it("écarte une position incomplète, hors bornes ou (0, 0)", () => {
    expect(coordinateOf({ latitude: 44.93, longitude: 4.89 })).toEqual({
      latitude: 44.93,
      longitude: 4.89,
    });
    expect(coordinateOf({ latitude: 44.93, longitude: null })).toBeNull();
    expect(coordinateOf({ latitude: 0, longitude: 0 })).toBeNull();
    expect(coordinateOf({ latitude: 120, longitude: 4 })).toBeNull();
  });

  it("construit l'itinéraire depuis les coordonnées ou le lieu", () => {
    expect(directionsUrl({ latitude: 44.93, longitude: 4.89 }, "Les Docks")).toContain(
      "destination=44.93%2C4.89",
    );
    expect(directionsUrl(null, "Les Docks, Valence")).toContain(
      "destination=Les%20Docks%2C%20Valence",
    );
    expect(directionsUrl(null, undefined)).toBeNull();
  });
});

describe("bon à savoir", () => {
  it("détaille l'accessibilité seulement si l'API indique un accès PMR", () => {
    expect(accessibilityTextOf({ ...EVENT, isAccessible: true })).toContain("plain-pied");
    expect(accessibilityTextOf(EVENT)).toContain("contacte l'organisateur");
  });
});

describe("sameOrganizerEvents", () => {
  const current = { id: "e1", organizerId: "o1" };
  const events = [
    { id: "e1", organizerId: "o1" },
    { id: "e2", organizerId: "o1" },
    { id: "e3", organizerId: "o2" },
    { id: "e4", organizerId: "o1" },
  ];

  it("garde l'organisateur, sans l'événement affiché, dans la limite", () => {
    expect(sameOrganizerEvents(events, current).map(({ id }) => id)).toEqual(["e2", "e4"]);
    expect(sameOrganizerEvents(events, current, 1).map(({ id }) => id)).toEqual(["e2"]);
  });
});
