import { describe, expect, it } from "vitest";

import {
  formatDateBadge,
  formatDayLabel,
  formatEventDate,
  formatEventDay,
  formatTime,
  formatTimeRange,
  fromIsoDay,
  toIsoDay,
} from "./format-date";

describe("formatDateBadge", () => {
  it("affiche le jour, la date et le mois en capitales", () => {
    expect(formatDateBadge("2026-11-14T21:00:00Z")).toBe("SAM 14 NOV");
  });

  it("utilise l'heure de Paris : 23h30 UTC tombe le lendemain", () => {
    expect(formatDateBadge("2026-11-14T23:30:00Z")).toBe("DIM 15 NOV");
  });

  it("garde les accents des mois", () => {
    expect(formatDateBadge("2026-12-05T10:00:00Z")).toBe("SAM 5 DÉC");
  });
});

describe("formatEventDate", () => {
  it("affiche le jour, la date et l'heure de Paris, comme sur la carte", () => {
    expect(formatEventDate("2026-11-28T20:00:00Z")).toBe("Sam. 28 nov - 21:00");
  });

  it("passe au lendemain à Paris quand l'heure UTC est tardive", () => {
    expect(formatEventDate("2026-12-05T23:30:00Z")).toBe("Dim. 6 déc - 00:30");
  });
});

describe("formatEventDay", () => {
  it("affiche le jour comme la maquette de la fiche", () => {
    expect(formatEventDay("2026-11-28T20:00:00Z")).toBe("Sam. 28 nov");
  });
});

describe("formatTimeRange", () => {
  it("affiche seulement les heures pour une soirée qui finit le lendemain", () => {
    expect(formatTimeRange("2026-11-28T20:00:00Z", "2026-11-29T02:00:00Z")).toBe("21:00 – 03:00");
  });

  it("ajoute le jour de fin quand un long événement passe minuit", () => {
    expect(formatTimeRange("2026-11-28T09:00:00Z", "2026-11-29T08:00:00Z")).toBe(
      "10:00 – Dim. 29 nov · 09:00",
    );
  });

  it("garde les heures seules pour une longue journée sans passer minuit", () => {
    expect(formatTimeRange("2026-11-28T07:00:00Z", "2026-11-28T21:00:00Z")).toBe("08:00 – 22:00");
  });

  it("ajoute le jour de fin pour un événement de plusieurs jours", () => {
    expect(formatTimeRange("2026-11-28T08:00:00Z", "2026-11-30T16:00:00Z")).toBe(
      "09:00 – Lun. 30 nov · 17:00",
    );
  });

  it("ignore une fin absente ou incohérente", () => {
    expect(formatTimeRange("2026-11-28T20:00:00Z")).toBe("21:00");
    expect(formatTimeRange("2026-11-28T20:00:00Z", "2026-11-28T19:00:00Z")).toBe("21:00");
  });
});

describe("toIsoDay", () => {
  it("donne le jour au format du contrat, sans décalage de fuseau", () => {
    expect(toIsoDay(new Date(2026, 11, 5))).toBe("2026-12-05");
  });
});

describe("fromIsoDay", () => {
  it("relit le jour du contrat comme une date locale", () => {
    expect(fromIsoDay("2026-12-05")).toEqual(new Date(2026, 11, 5));
  });

  it("ignore une valeur absente ou invalide", () => {
    expect(fromIsoDay(undefined)).toBeUndefined();
    expect(fromIsoDay("pas une date")).toBeUndefined();
  });

  it("refuse un jour qui n'existe pas au lieu de le reporter au mois suivant", () => {
    expect(fromIsoDay("2026-02-31")).toBeUndefined();
    expect(fromIsoDay("2026-13-01")).toBeUndefined();
  });
});

describe("formatDayLabel", () => {
  it("affiche le jour choisi en court", () => {
    expect(formatDayLabel(new Date(2026, 11, 5))).toBe("sam. 5 déc.");
  });
});

describe("formatTime", () => {
  it("affiche l'heure de Paris pour une date UTC du contrat", () => {
    expect(formatTime("2026-11-14T20:00:00Z")).toBe("21:00");
  });

  it("suit l'heure d'été", () => {
    expect(formatTime("2026-07-14T19:30:00Z")).toBe("21:30");
  });
});
