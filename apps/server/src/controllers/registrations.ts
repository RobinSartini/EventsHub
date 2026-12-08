import { sessionFactory } from "@/lib/factory";
import { parseParams } from "@/lib/request";
import * as registrationService from "@/services/registrations";
import { idParams } from "@/types/http";

export const register = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  return c.json(await registrationService.register(id, c.get("userId")), 201);
});

export const unregister = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  await registrationService.unregister(id, c.get("userId"));
  return c.body(null, 204);
});

export const listMine = sessionFactory.createHandlers(async (c) => {
  return c.json(await registrationService.listMine(c.get("userId")));
});

export const listAttendees = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  return c.json(await registrationService.listAttendees(id, c.get("userId")));
});

export const exportAttendees = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  return c.body(await registrationService.exportAttendees(id, c.get("userId")), 200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="inscrits.csv"',
  });
});
