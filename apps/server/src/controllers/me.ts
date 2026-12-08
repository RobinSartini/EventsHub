import { sessionFactory } from "@/lib/factory";
import { parseBody } from "@/lib/request";
import * as meService from "@/services/me";
import { notificationPreferencesBody, profileUpdateBody } from "@/types/me";

export const show = sessionFactory.createHandlers(async (c) => {
  return c.json(await meService.show(c.get("userId")));
});

export const update = sessionFactory.createHandlers(async (c) => {
  const data = await parseBody(c, profileUpdateBody);
  return c.json(await meService.update(c.get("userId"), data));
});

export const notificationPreferences = sessionFactory.createHandlers(async (c) => {
  return c.json(await meService.notificationPreferences(c.get("userId")));
});

export const updateNotificationPreferences = sessionFactory.createHandlers(async (c) => {
  const data = await parseBody(c, notificationPreferencesBody);
  return c.json(await meService.updateNotificationPreferences(c.get("userId"), data));
});
