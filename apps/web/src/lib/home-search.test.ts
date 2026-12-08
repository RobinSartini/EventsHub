import { describe, expect, it } from "vitest";

import {
  eventsQuery,
  mapQuery,
  nextPage,
  readHomeSearch,
  readHomeView,
  TONIGHT,
  writeHomeSearch,
} from "./home-search";

const read = (search: string) => readHomeSearch(new URLSearchParams(search));
const today = new Date(2026, 10, 17);

describe("readHomeSearch", () => {
  it("lit la recherche, la ville, la période et la catégorie", () => {
    expect(read("q=jazz&city=Lyon&from=2026-12-05&to=2026-12-12&category=musique")).toEqual({
      q: "jazz",
      city: "Lyon",
      from: "2026-12-05",
      to: "2026-12-12",
      category: "musique",
    });
  });

  it("ignore une fin de période qui n'est pas après le début", () => {
    expect(read("from=2026-12-12&to=2026-12-05").to).toBeUndefined();
    expect(read("to=2026-12-05").to).toBeUndefined();
  });

  it("ignore les champs vides et coupe à 100 caractères comme le contrat", () => {
    const search = read(`q=%20%20&city=${"a".repeat(150)}`);

    expect(search.q).toBeUndefined();
    expect(search.city).toHaveLength(100);
  });

  it("ignore une date mal formée", () => {
    expect(read("from=2026-02-31").from).toBeUndefined();
  });

  it("ne garde que le tri par distance, le tri par date étant celui par défaut", () => {
    expect(read("sort=distance").sort).toBe("distance");
    expect(read("sort=prix").sort).toBeUndefined();
  });
});

describe("readHomeView", () => {
  it("revient à la liste pour une vue inconnue", () => {
    expect(readHomeView(new URLSearchParams("vue=satellite"))).toBe("list");
  });
});

describe("writeHomeSearch", () => {
  it("n'écrit que les champs remplis", () => {
    expect(writeHomeSearch({ q: "jazz", city: undefined }, "list").toString()).toBe("q=jazz");
  });

  it("garde la vue carte dans l'URL", () => {
    expect(writeHomeSearch({ q: "jazz" }, "map").toString()).toBe("q=jazz&vue=carte");
  });
});

describe("eventsQuery", () => {
  const query = (search: string, now: Date, page = 1) =>
    new URLSearchParams(eventsQuery(read(search), now, page));

  it("transmet les filtres et demande 12 événements par page", () => {
    const params = query("q=jazz&city=Lyon&category=musique", today, 2);

    expect(params.toString()).toBe("q=jazz&city=Lyon&category=musique&page=2&pageSize=12");
  });

  it("envoie la période du début du premier jour local à la fin du dernier", () => {
    const params = query("from=2026-12-05&to=2026-12-12", today);

    expect(params.get("from")).toBe(new Date(2026, 11, 5).toISOString());
    expect(params.get("to")).toBe(new Date(2026, 11, 12, 23, 59, 59, 999).toISOString());
  });

  it("traduit « Ce soir » en soirée locale, de 18h à minuit, à la place de la date choisie", () => {
    const params = query(`from=2026-12-05&category=${TONIGHT}`, new Date(2026, 10, 17, 10, 30));

    expect(params.get("from")).toBe(new Date(2026, 10, 17, 18).toISOString());
    expect(params.get("to")).toBe(new Date(2026, 10, 17, 23, 59, 59, 999).toISOString());
    expect(params.has("category")).toBe(false);
  });

  it("fait partir « Ce soir » de l'heure en cours une fois 18h passées", () => {
    const params = query(`category=${TONIGHT}`, new Date(2026, 10, 17, 20, 35));

    expect(params.get("from")).toBe(new Date(2026, 10, 17, 20).toISOString());
  });
});

describe("mapQuery", () => {
  it("demande la zone visible avec les filtres de la recherche", () => {
    const query = new URLSearchParams(
      mapQuery(read("q=jazz&category=musique"), today, "4.8,44.9,5,45"),
    );

    expect([query.get("bbox"), query.get("q"), query.get("category")]).toEqual([
      "4.8,44.9,5,45",
      "jazz",
      "musique",
    ]);
  });

  it("écarte les événements passés quand aucune date n'est choisie", () => {
    const query = new URLSearchParams(mapQuery(read(""), today, "4.8,44.9,5,45"));

    expect(query.get("from")).toBe(today.toISOString());
  });

  it("garde la date choisie", () => {
    const query = new URLSearchParams(mapQuery(read("from=2026-12-24"), today, "4.8,44.9,5,45"));

    expect(query.get("from")).toBe(new Date(2026, 11, 24).toISOString());
  });

  it("laisse la ville de côté, la zone visible faisant foi", () => {
    const query = mapQuery(read("city=Lyon"), today, "4.8,44.9,5,45");

    expect(new URLSearchParams(query).has("city")).toBe(false);
  });
});

describe("nextPage", () => {
  const page = (count: number, total: number) => ({ events: Array.from({ length: count }), total });

  it("demande la page suivante tant qu'il reste des événements", () => {
    expect(nextPage([page(12, 30), page(12, 30)])).toBe(3);
  });

  it("s'arrête quand tout est chargé", () => {
    expect(nextPage([page(12, 30), page(12, 30), page(6, 30)])).toBeUndefined();
  });

  it("s'arrête sur une page vide, même si le total annonce plus", () => {
    expect(nextPage([page(12, 30), page(0, 30)])).toBeUndefined();
  });
});
