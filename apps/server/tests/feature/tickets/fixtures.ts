export function ticketOf(userId: string, scannedAt: Date | null = null) {
  return {
    id: "tkt_1",
    eventId: "evt_1",
    userId,
    createdAt: new Date("2026-12-01T10:00:00Z"),
    scannedAt,
    user: { name: "Ada Lovelace" },
    event: {
      id: "evt_1",
      name: "Nuit Fluo à Valence",
      organizerId: "organizer_1",
      startDate: new Date("2027-01-15T20:00:00Z"),
      location: "Le Cargo",
      city: "Valence",
    },
  };
}
