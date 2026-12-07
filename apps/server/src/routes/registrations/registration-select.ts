import { eventSelect } from "@/routes/events/event-select";

export const registrationSelect = {
  id: true,
  eventId: true,
  userId: true,
  createdAt: true,
  event: { select: eventSelect },
} as const;
